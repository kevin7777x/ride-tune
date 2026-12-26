// 登入後把這支手機的紀錄和雲端雙向同步。
// 本機仍是主要的資料來源（沒網路也能用）；雲端讓換手機、之後的設定牆用得到。
//
// 對應方式：本機每個「檔案」（一台車的一支避震）＝雲端一筆 vehicles＋一筆 suspensions，
// suspensions.legacy_id 記本機檔案 id（預設車輛記 "default"）；
// 每筆紀錄的 records.legacy_id 記本機紀錄 id。
import { supabase } from "./auth.js";
import { PRODUCTS } from "./data.js";
import { loadFleet, saveFleet, loadRecords, saveRecords, loadDeleted, saveDeleted, loadDeletedFiles, saveDeletedFiles } from "./store.js";

const DEFAULT = "default";
const toLegacy = (fileId) => fileId || DEFAULT;
const toFileId = (legacy) => (legacy === DEFAULT ? "" : legacy);

const STATUS_UP = { 已試騎: "tested", 待測試: "pending" };
const STATUS_DOWN = { tested: "已試騎", pending: "待測試", baseline: "已試騎" };
const DIR_UP = { 從全軟往上計算: "from_soft", 從全硬往回計算: "from_hard" };
const DIR_DOWN = { from_soft: "從全軟往上計算", from_hard: "從全硬往回計算", unknown: "待確認" };

const int = (v, min, max) => {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
// 雲端有長度上限；舊資料或匯入的備份太長時截斷，同步才不會卡住
const text = (v, max = 100) => (v == null || String(v).trim() === "" ? null : String(v).slice(0, max));
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "");

// 從車輛名稱拆出車款、年式、品牌、型號、前後
export function parseName(name) {
  const parts = String(name || "").split(" · ").map((p) => p.trim()).filter(Boolean);
  const position = parts.some((p) => p.includes("前叉")) ? "front" : "rear";
  const yearPart = parts.find((p) => /^\d{4} 年式$/.test(p));
  const bi = parts.findIndex((p) => p in PRODUCTS);
  return {
    model: (parts[0] || "未命名車輛").slice(0, 100),
    year: yearPart ? Number(yearPart.slice(0, 4)) : null,
    brand: bi > 0 ? parts[bi] : null,
    product: bi > 0 && parts[bi + 1] && !/前叉|後避震/.test(parts[bi + 1]) ? parts[bi + 1].slice(0, 100) : null,
    position,
  };
}

function toCloud(r, suspensionId, weight) {
  const kg = Number(weight);
  return {
    suspension_id: suspensionId,
    legacy_id: r.id,
    ride_date: isDate(r.date) ? r.date : new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" }),
    title: text(r.title) || "未命名紀錄",
    rebound: int(r.rebound, 0, 200),
    compression: int(r.compression, 0, 200),
    rebound_low: text(r.rl, 50),
    rebound_high: text(r.rh, 50),
    compression_low: text(r.cl, 50),
    compression_high: text(r.ch, 50),
    route: text(r.route),
    conditions: text(r.conditions, 500),
    comfort: int(r.comfort, 1, 10),
    stability: int(r.stability, 1, 10),
    tags: Array.isArray(r.issues) ? r.issues.map(String).slice(0, 20) : [],
    notes: text(r.notes, 2000),
    status: STATUS_UP[r.status] || "pending",
    verdict: text(r.verdict),
    // 公開到設定牆：要勾選公開，而且是試騎過的紀錄
    is_public: !!r.isPublic && r.status === "已試騎",
    route_public: !!r.routePublic,
    weight_kg_at_time: kg > 20 && kg < 250 ? kg : null,
  };
}

function fromCloud(c, sus, parentLegacy) {
  const t = Date.parse(c.updated_at);
  return {
    id: c.legacy_id || c.id,
    title: c.title,
    date: c.ride_date,
    parent: parentLegacy || "base",
    direction: DIR_DOWN[sus.count_direction] || "待確認",
    rebound: c.rebound == null ? "" : String(c.rebound),
    compression: c.compression == null ? "" : String(c.compression),
    rl: c.rebound_low || "", rh: c.rebound_high || "", cl: c.compression_low || "", ch: c.compression_high || "",
    route: c.route || "",
    conditions: c.conditions || "",
    comfort: c.comfort == null ? "5" : String(c.comfort),
    stability: c.stability == null ? "5" : String(c.stability),
    notes: c.notes || "",
    status: STATUS_DOWN[c.status] || "待測試",
    verdict: c.verdict || "持續觀察",
    issues: c.tags || [],
    isPublic: !!c.is_public,
    routePublic: !!c.route_public,
    updatedAt: t,
    syncedAt: t,
  };
}

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// 回傳 true 表示本機資料有被雲端的內容改到，畫面要重新讀。
export async function syncAll() {
  const { data: auth } = await supabase.auth.getSession();
  const uid = auth.session?.user?.id;
  if (!uid) return false;
  let localChanged = false;
  // 騎士體重以個人檔案為準，沒填才用車輛檔案上的
  const { data: me } = await supabase.from("profiles").select("weight_kg").maybeSingle();
  const profileKg = me?.weight_kg == null ? null : Number(me.weight_kg);

  // 1. 檔案 ↔ 車輛＋避震
  const suspensions = check(await supabase.from("suspensions").select("id, vehicle_id, position, legacy_id, count_direction, baseline"));
  const byLegacy = new Map(suspensions.filter((s) => s.legacy_id).map((s) => [s.legacy_id, s]));

  // 0. 在這支手機刪掉的車，雲端也刪（避震刪掉會連帶刪紀錄；車輛沒有別的避震就一起刪）
  const goneFiles = loadDeletedFiles();
  for (const fileId of goneFiles) {
    const s = byLegacy.get(toLegacy(fileId));
    if (s) {
      check(await supabase.from("suspensions").delete().eq("id", s.id));
      if (!suspensions.some((o) => o.vehicle_id === s.vehicle_id && o.id !== s.id)) check(await supabase.from("vehicles").delete().eq("id", s.vehicle_id));
      byLegacy.delete(toLegacy(fileId));
    }
  }
  if (goneFiles.length) saveDeletedFiles([]);

  let fleet = loadFleet();
  const files = fleet.map((f) => ({ id: f.id, name: f.name, weight: f.weight }));
  if (loadRecords("").length || byLegacy.has(DEFAULT)) files.unshift({ id: "", name: "預設車輛", weight: "—" });

  for (const f of files) {
    const legacy = toLegacy(f.id);
    const latest = loadRecords(f.id).at(-1);
    const dir = DIR_UP[latest?.direction] || "unknown";
    const baseline = { label: f.name, weight: f.weight };
    const s = byLegacy.get(legacy);
    if (!s) {
      const p = parseName(f.name);
      const v = check(await supabase.from("vehicles").insert({ custom_model: p.model, year: p.year }).select("id").single());
      const ns = check(await supabase.from("suspensions")
        .insert({ vehicle_id: v.id, position: p.position, brand: p.brand, model: p.product, legacy_id: legacy, count_direction: dir, baseline })
        .select("id, vehicle_id, position, legacy_id, count_direction, baseline").single());
      byLegacy.set(legacy, ns);
    } else if (s.baseline?.label !== f.name || String(s.baseline?.weight) !== String(f.weight) || (latest && s.count_direction !== dir)) {
      check(await supabase.from("suspensions").update({ baseline, count_direction: latest ? dir : s.count_direction }).eq("id", s.id));
    }
  }
  // 雲端有、這支手機沒有的車（例如換了新手機）
  for (const [legacy, s] of byLegacy) {
    const fileId = toFileId(legacy);
    if (fileId && !fleet.some((f) => f.id === fileId)) {
      fleet = [...fleet, { id: fileId, name: s.baseline?.label || "雲端的車輛", weight: s.baseline?.weight ?? "—" }];
      saveFleet(fleet);
      localChanged = true;
    }
  }

  // 2. 紀錄
  const cloud = check(await supabase.from("records").select("*"));
  const deleted = loadDeleted();
  const remainingDeleted = [];
  const idToLegacy = new Map(cloud.map((c) => [c.id, c.legacy_id || c.id]));
  const legacyToId = new Map(cloud.map((c) => [c.legacy_id || c.id, c.id]));

  // 在這支手機刪掉的，雲端也刪
  for (const d of deleted) {
    const id = legacyToId.get(d.id);
    const stillLocal = loadRecords(d.file).some((r) => r.id === d.id);
    if (id && !stillLocal) check(await supabase.from("records").delete().eq("id", id));
    else if (id) remainingDeleted.push(d);
  }
  const gone = new Set(deleted.map((d) => d.id));

  const weightOf = (fileId) => (fileId ? loadFleet().find((f) => f.id === fileId)?.weight : null);
  for (const [legacy, s] of byLegacy) {
    const fileId = toFileId(legacy);
    const weight = profileKg ?? weightOf(fileId);
    const local = loadRecords(fileId);
    const mine = cloud.filter((c) => c.suspension_id === s.id && !gone.has(c.legacy_id || c.id));
    const cloudBy = new Map(mine.map((c) => [c.legacy_id || c.id, c]));
    const next = [];
    let dirty = false;

    for (const r of local) {
      const c = cloudBy.get(r.id);
      if (!c) {
        if (r.syncedAt) { dirty = true; continue; } // 別的裝置刪掉了
        const row = check(await supabase.from("records").insert(toCloud(r, s.id, weight)).select("id, updated_at").single());
        legacyToId.set(r.id, row.id);
        const t = Date.parse(row.updated_at);
        next.push({ ...r, updatedAt: t, syncedAt: t });
        dirty = true;
        continue;
      }
      cloudBy.delete(r.id);
      const ct = Date.parse(c.updated_at);
      const lt = r.updatedAt || 0;
      if (r.syncedAt && ct > r.syncedAt && !(lt > r.syncedAt)) {
        next.push(fromCloud(c, s, idToLegacy.get(c.parent_id))); // 別的裝置改過
        dirty = true;
      } else if (!r.syncedAt || lt > r.syncedAt) {
        const row = check(await supabase.from("records").update(toCloud(r, s.id, weight)).eq("id", c.id).select("updated_at").single());
        const t = Date.parse(row.updated_at);
        next.push({ ...r, updatedAt: t, syncedAt: t });
        dirty = true;
      } else next.push(r);
    }
    for (const c of cloudBy.values()) {
      next.push(fromCloud(c, s, idToLegacy.get(c.parent_id)));
      dirty = true;
    }
    if (dirty) {
      next.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.updatedAt || 0) - (b.updatedAt || 0));
      // 只有雲端帶來新內容時才需要重畫畫面；同步標記不算
      if (next.length !== local.length || next.some((r, i) => r.id !== local[i]?.id || r.title !== local[i]?.title || r.rebound !== local[i]?.rebound || r.compression !== local[i]?.compression)) localChanged = true;
      saveRecords(fileId, next);
    }
  }
  saveDeleted(remainingDeleted);

  // 3. 「上一版」的關聯
  const fresh = check(await supabase.from("records").select("id, legacy_id, parent_id"));
  const lid = new Map(fresh.map((c) => [c.legacy_id || c.id, c.id]));
  for (const legacy of byLegacy.keys()) {
    for (const r of loadRecords(toFileId(legacy))) {
      const want = r.parent && r.parent !== "base" ? lid.get(r.parent) ?? null : null;
      const row = fresh.find((c) => c.id === lid.get(r.id));
      if (row && row.parent_id !== want) check(await supabase.from("records").update({ parent_id: want }).eq("id", row.id));
    }
  }
  return localChanged;
}
