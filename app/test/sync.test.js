// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";

// 記憶體裡的假雲端，模擬 supabase-js 會用到的查詢
const db = { vehicles: [], suspensions: [], records: [], profiles: [] };
let clock = Date.parse("2026-12-26T00:00:00Z");
const tick = () => new Date((clock += 1000)).toISOString();
function table(name) {
  const rows = () => db[name];
  const q = { filter: null, op: "select", payload: null, single: false };
  const run = () => {
    if (q.op === "insert") {
      const row = { id: crypto.randomUUID(), parent_id: null, count_direction: "unknown", ...q.payload, updated_at: tick() };
      rows().push(row);
      return [row];
    }
    const hit = rows().filter((r) => !q.filter || r[q.filter[0]] === q.filter[1]);
    if (q.op === "update") hit.forEach((r) => Object.assign(r, q.payload, { updated_at: tick() }));
    if (q.op === "delete") hit.forEach((r) => {
      rows().splice(rows().indexOf(r), 1);
      // 資料庫的連帶刪除：車 → 避震 → 紀錄
      if (name === "suspensions") db.records = db.records.filter((x) => x.suspension_id !== r.id);
      if (name === "vehicles") db.suspensions.filter((x) => x.vehicle_id === r.id).forEach((x) => { db.suspensions.splice(db.suspensions.indexOf(x), 1); db.records = db.records.filter((y) => y.suspension_id !== x.id); });
    });
    return hit;
  };
  const api = {
    select: () => api,
    insert: (p) => ((q.op = "insert"), (q.payload = p), api),
    update: (p) => ((q.op = "update"), (q.payload = p), api),
    delete: () => ((q.op = "delete"), api),
    eq: (k, v) => ((q.filter = [k, v]), api),
    single: () => ((q.single = true), api),
    maybeSingle: () => ((q.single = true), api),
    then: (res, rej) => {
      try {
        const out = run().map((r) => ({ ...r }));
        res({ data: q.single ? out[0] : out, error: null });
      } catch (e) {
        rej(e);
      }
    },
  };
  return api;
}
vi.mock("../src/auth.js", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "u1" } } } }) }, from: (n) => table(n) },
}));

const { syncAll, parseName } = await import("../src/sync.js");
const store = await import("../src/store.js");

const rec = (id, extra = {}) => ({ id, issues: ["太跳"], title: "紀錄 " + id, date: "2026-12-01", parent: "base", direction: "從全軟往上計算", rebound: "8", compression: "4", rl: "", rh: "", cl: "", ch: "", route: "山路", conditions: "", comfort: "6", stability: "7", notes: "", status: "已試騎", verdict: "持續觀察", ...extra });

beforeEach(() => {
  localStorage.clear();
  db.vehicles = []; db.suspensions = []; db.records = []; db.profiles = [];
});

describe("雲端同步", () => {
  it("拆得出車輛名稱", () => {
    expect(parseName("Kymco KRV 180 · 2024 年式 · 通勤車 · GJMS · 粉紅蛇 · 前叉")).toMatchObject({ model: "Kymco KRV 180", year: 2024, brand: "GJMS", product: "粉紅蛇", position: "front" });
  });

  it("第一次同步把車和紀錄傳上雲端，上一版的關聯也接好", async () => {
    store.saveFleet([{ id: "car1", name: "JET SL 158 · GJMS · 後避震", weight: "72" }]);
    store.saveRecords("car1", [rec("a"), rec("b", { parent: "a", rebound: "9" })]);
    store.saveRecords("", [rec("z")]);
    await syncAll();
    expect(db.suspensions).toHaveLength(2);
    expect(db.records).toHaveLength(3);
    const a = db.records.find((r) => r.legacy_id === "a");
    const b = db.records.find((r) => r.legacy_id === "b");
    expect(b.parent_id).toBe(a.id);
    expect(b.rebound).toBe(9);
    expect(b.status).toBe("tested");
    expect(store.loadRecords("car1").every((r) => r.syncedAt)).toBe(true);
  });

  it("換新手機：雲端的車和紀錄會下載回來", async () => {
    store.saveFleet([{ id: "car1", name: "JET SL 158 · GJMS · 後避震", weight: "72" }]);
    store.saveRecords("car1", [rec("a"), rec("b", { parent: "a" })]);
    await syncAll();
    localStorage.clear(); // 新手機
    const changed = await syncAll();
    expect(changed).toBe(true);
    expect(store.loadFleet()[0]).toMatchObject({ id: "car1", name: "JET SL 158 · GJMS · 後避震", weight: "72" });
    const got = store.loadRecords("car1");
    expect(got.map((r) => r.id)).toEqual(["a", "b"]);
    expect(got[1].parent).toBe("a");
    expect(got[0].issues).toEqual(["太跳"]);
  });

  it("修改和刪除都會同步", async () => {
    store.saveFleet([{ id: "car1", name: "A · 後避震", weight: "70" }]);
    store.saveRecords("car1", [rec("a"), rec("b")]);
    await syncAll();
    const [a] = store.loadRecords("car1");
    store.upsertRecord("car1", { ...a, rebound: "12" });
    store.deleteRecord("car1", "b");
    await syncAll();
    expect(db.records).toHaveLength(1);
    expect(db.records[0].rebound).toBe(12);
    expect(store.loadDeleted()).toEqual([]);
  });

  it("另一支手機改過的紀錄會覆蓋這支沒改的", async () => {
    store.saveFleet([{ id: "car1", name: "A · 後避震", weight: "70" }]);
    store.saveRecords("car1", [rec("a")]);
    await syncAll();
    const row = db.records[0];
    row.compression = 7;
    row.updated_at = tick();
    expect(await syncAll()).toBe(true);
    expect(store.loadRecords("car1")[0].compression).toBe("7");
  });

  it("預設車輛的紀錄搬到新車後，雲端也跟著搬", async () => {
    store.saveRecords("", [rec("a")]);
    await syncAll();
    const file = store.addFile({ name: "新車 · 後避震", weight: "70" });
    store.moveRecords("", file.id);
    await syncAll();
    const sus = db.suspensions.find((s) => s.legacy_id === file.id);
    expect(db.records).toHaveLength(1);
    expect(db.records[0].suspension_id).toBe(sus.id);
  });

  it("公開設定：試騎過才公開，體重跟著車輛檔案", async () => {
    store.saveFleet([{ id: "car1", name: "A · 後避震", weight: "72" }]);
    store.saveRecords("car1", [rec("a", { isPublic: true }), rec("b", { isPublic: true, status: "待測試" })]);
    await syncAll();
    const a = db.records.find((r) => r.legacy_id === "a");
    const b = db.records.find((r) => r.legacy_id === "b");
    expect(a.is_public).toBe(true);
    expect(a.weight_kg_at_time).toBe(72);
    expect(a.route_public).toBe(false);
    expect(b.is_public).toBe(false);
  });

  it("個人檔案有填體重時，以個人檔案的體重為準", async () => {
    db.profiles.push({ id: "u1", weight_kg: "68.5" });
    store.saveFleet([{ id: "car1", name: "A · 後避震", weight: "72" }]);
    store.saveRecords("car1", [rec("a", { isPublic: true })]);
    await syncAll();
    expect(db.records[0].weight_kg_at_time).toBe(68.5);
  });

  it("刪掉一台車，雲端的車、避震和紀錄也刪掉，別台車不受影響", async () => {
    store.saveFleet([{ id: "car1", name: "JET SL 158 · GJMS · 後避震", weight: "72" }, { id: "car2", name: "勁戰四代 · 鯊魚工廠 · 後避震", weight: "72" }]);
    store.saveRecords("car1", [rec("a"), rec("b", { parent: "a" })]);
    store.saveRecords("car2", [rec("c")]);
    await syncAll();
    expect(db.vehicles).toHaveLength(2);
    store.deleteFile("car1");
    expect(store.loadFleet().map((f) => f.id)).toEqual(["car2"]);
    expect(store.loadRecords("car1")).toEqual([]);
    await syncAll();
    expect(db.vehicles).toHaveLength(1);
    expect(db.suspensions.map((x) => x.legacy_id)).toEqual(["car2"]);
    expect(db.records.map((x) => x.legacy_id)).toEqual(["c"]);
    expect(store.loadDeletedFiles()).toEqual([]);
    await syncAll(); // 再同步一次也不會把刪掉的車下載回來
    expect(store.loadFleet().map((f) => f.id)).toEqual(["car2"]);
  });

  it("登出後換帳號登入，這支手機的紀錄不會被刪掉", async () => {
    store.saveFleet([{ id: "car1", name: "A · 後避震", weight: "70" }]);
    store.saveRecords("car1", [rec("a")]);
    await syncAll();
    store.resetSyncMarks();
    db.vehicles.length = db.suspensions.length = db.records.length = 0; // 新帳號的雲端是空的
    await syncAll();
    expect(store.loadRecords("car1")).toHaveLength(1);
    expect(db.records).toHaveLength(1);
  });
});
