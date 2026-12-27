// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within, cleanup, waitFor } from "@testing-library/react";
import App from "../src/App.jsx";
import { importBackup, loadRecords, loadFleet } from "../src/store.js";

const WALL = vi.hoisted(() => [
      { id: "s1", model_name: "Yamaha 勁戰六代", vehicle_year: 2022, sus_position: "rear", sus_brand: "GJMS", sus_model: "GT-S", rebound: 8, compression: 6, rebound_low: "2 圈", rebound_high: null, compression_low: null, compression_high: null, conditions: "前 28 後 32", count_direction: "from_soft", tags: ["改善明顯"], verdict: "比前版更合適", notes: "過橋面接縫只彈一下", comfort: 7, stability: 8, route: null, weight_kg_at_time: 72, publisher: "騎士 #4821", ride_date: "2026-12-14" },
      { id: "s2", model_name: "SYM JET SL+ 158", vehicle_year: null, sus_position: "front", sus_brand: "GJMS", sus_model: "FS-X", rebound: 5, compression: 3, count_direction: "unknown", tags: [], verdict: null, notes: null, comfort: 5, stability: 5, route: "山路", weight_kg_at_time: 90, publisher: "騎士 #0001", ride_date: "2026-12-20" },
    ]);
vi.mock("../src/auth.js", () => ({
  supabase: {
    rpc: async (name, args = {}) => {
      if (name === "public_setup_facets") return { data: WALL.map((r) => ({ model_name: r.model_name, sus_position: r.sus_position, sus: [r.sus_brand, r.sus_model].join(" "), n: 1 })), error: null };
      const rows = WALL.filter((r) => (!args.p_id || r.id === args.p_id) && (!args.p_position || r.sus_position === args.p_position) && (!args.p_sus || [r.sus_brand, r.sus_model].join(" ") === args.p_sus) && (args.p_kg_min == null || r.weight_kg_at_time >= args.p_kg_min) && (args.p_kg_max == null || r.weight_kg_at_time <= args.p_kg_max));
      return { data: rows, error: null };
    },
    auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut() {} } },
  signInWithLine: async () => ({}),
}));
let signedIn = false;
vi.mock("../src/syncStatus.js", () => ({ startSync() {}, hasSession: () => signedIn, getSyncStatus: () => ({ state: "idle" }), syncNow() {} }));

const legacyRecord = { id: "r1", issues: ["太跳"], title: "舊版第一筆", date: "2026-12-01", parent: "base", direction: "從全軟往上計算", rebound: "8", compression: "4", rl: "", rh: "", cl: "", ch: "", route: "北宜", conditions: "", comfort: "6", stability: "7", notes: "", status: "已試騎", verdict: "持續觀察" };

beforeEach(() => {
  cleanup();
  localStorage.clear();
  window.scrollTo = () => {};
});

describe("Q彈日誌", () => {
  it("讀得到舊版存在手機上的紀錄", () => {
    localStorage.setItem("jet-fleet", JSON.stringify([{ id: "car1", name: "JET SL 158 · GJMS · 後避震", weight: "72" }]));
    localStorage.setItem("gjms-lab-v1car1", JSON.stringify([legacyRecord]));
    render(<App />);
    expect(screen.getByText("JET SL 158 · GJMS · 後避震")).toBeTruthy();
    fireEvent.click(screen.getByText("JET SL 158 · GJMS · 後避震"));
    expect(screen.getByText("舊版第一筆")).toBeTruthy();
  });

  it("新增車輛，紀錄移到新車，沿用後加段數並存檔", async () => {
    localStorage.setItem("gjms-lab-v1", JSON.stringify([legacyRecord]));
    render(<App />);
    fireEvent.click(screen.getByText("＋ 新增車輛"));
    fireEvent.change(screen.getByLabelText("年式"), { target: { value: "2024" } });
    fireEvent.click(screen.getByText("建立車輛"));
    fireEvent.click(await screen.findByText("移到新車"));
    await screen.findByText("＋ 沿用最新一版");
    const fleet = loadFleet();
    expect(fleet).toHaveLength(1);
    expect(fleet[0].name).toContain("2024 年式");
    expect(loadRecords("")).toHaveLength(0);
    expect(loadRecords(fleet[0].id)).toHaveLength(1);

    fireEvent.click(screen.getByText("＋ 沿用最新一版"));
    // 舊的自由文字路線要保留成選項
    expect(within(screen.getByLabelText("測試路線")).getByText("北宜")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("伸側加一段"));
    expect(screen.getByText("已改 +1 段")).toBeTruthy();
    fireEvent.click(screen.getByText("儲存（原版本保留）"));
    const recs = loadRecords(fleet[0].id);
    expect(recs).toHaveLength(2);
    expect(recs[1].rebound).toBe("9");
    expect(recs[1].parent).toBe("r1");
    expect(recs[0].rebound).toBe("8");

    fireEvent.click(screen.getByText("比較兩筆"));
    fireEvent.click(screen.getAllByText("選這筆")[0]);
    fireEvent.click(screen.getAllByText("選這筆")[0]);
    expect(screen.getByText("黃色是兩筆不一樣的地方")).toBeTruthy();

    // 刪除要先確認，按取消就不刪
    fireEvent.click(screen.getByText("結束比較"));
    // 往左滑露出的刪除鈕
    fireEvent.click(screen.getAllByText("刪除")[0]);
    fireEvent.click(await screen.findByText("取消"));
    expect(loadRecords(fleet[0].id)).toHaveLength(2);
    // 從編輯裡刪除（電腦用滑鼠時）
    fireEvent.click(screen.getAllByText("編輯")[0]);
    fireEvent.click(await screen.findByText("刪除這筆紀錄"));
    fireEvent.click(screen.getAllByText("刪除").at(-1));
    await screen.findByText("1 筆紀錄 · 騎士體重 70 kg");
    expect(loadRecords(fleet[0].id)).toHaveLength(1);
  });

  it("匯入舊版備份會合併、不覆蓋", () => {
    localStorage.setItem("gjms-lab-v1car1", JSON.stringify([legacyRecord]));
    localStorage.setItem("jet-fleet", JSON.stringify([{ id: "car1", name: "A", weight: "70" }]));
    const added = importBackup({ schema: 1, garageId: "car1", profile: { id: "car1", name: "A", weight: "70" }, records: [legacyRecord, { ...legacyRecord, id: "r2", title: "第二筆" }] });
    expect(added).toBe(1);
    expect(loadRecords("car1")).toHaveLength(2);
    expect(() => importBackup({ foo: 1 })).toThrow();
  });

  it("設定牆可以篩選、看單筆，沿用到自己的車", async () => {
    localStorage.setItem("jet-fleet", JSON.stringify([{ id: "car1", name: "勁戰 · GJMS · 後避震", weight: "70" }]));
    render(<App />);
    fireEvent.click(screen.getByText("設定牆"));
    // 訪客看不到設定牆
    expect(await screen.findByText("設定牆要登入才看得到")).toBeTruthy();
    cleanup();
    signedIn = true;
    render(<App />);
    fireEvent.click(screen.getByText("設定牆"));
    expect(await screen.findByText("共 2 組公開設定 · 最新的在前面")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("體重"), { target: { value: "65-74" } });
    await waitFor(() => expect(screen.queryByText("SYM JET SL+ 158 · 前 · GJMS FS-X")).toBeNull());
    fireEvent.click(screen.getByText("Yamaha 勁戰六代 · 後 · GJMS GT-S"));
    expect(await screen.findByText("測試路線未公開", { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByText("沿用到我的車"));
    expect(await screen.findByText("沿用設定牆上騎士 #4821的設定", { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByLabelText("伸側加一段"));
    signedIn = false;
    fireEvent.change(screen.getByLabelText("名稱"), { target: { value: "沿用測試" } }); // 重畫一次
    // 訪客看不到公開選項
    expect(screen.queryByText("試騎後公開到設定牆")).toBeNull();
    expect(screen.getByText("登入後才能公開到設定牆", { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByText("儲存（原版本保留）"));
    const saved = loadRecords("car1")[0];
    expect(saved.rebound).toBe("9");
    expect(saved.parent).toBe("base");
    expect(saved.isPublic).toBeFalsy();
  });

  it("登入後才看得到公開選項", async () => {
    signedIn = true;
    localStorage.setItem("jet-fleet", JSON.stringify([{ id: "car1", name: "A · 後避震", weight: "70" }]));
    render(<App />);
    fireEvent.click(screen.getByText("A · 後避震"));
    fireEvent.click(screen.getByText("＋ 記第一筆"));
    fireEvent.click(screen.getByText("試騎後公開到設定牆"));
    fireEvent.click(screen.getByText("儲存（原版本保留）"));
    expect(loadRecords("car1")[0].isPublic).toBe(true);
    signedIn = false;
  });

  it("設定頁看得到隱私權政策和服務條款", async () => {
    render(<App />);
    fireEvent.click(within(screen.getByRole("navigation")).getByText("個人"));
    fireEvent.click(await screen.findByText("隱私權政策"));
    expect(await screen.findByText("公開到設定牆時別人看得到什麼")).toBeTruthy();
    fireEvent.click(screen.getByText("‹ 個人"));
    fireEvent.click(await screen.findByText("服務條款"));
    expect(await screen.findByText("設定僅供參考")).toBeTruthy();
  });

  it("設定頁有常見問題", async () => {
    render(<App />);
    fireEvent.click(within(screen.getByRole("navigation")).getByText("個人"));
    fireEvent.click(await screen.findByText("常見問題"));
    expect(await screen.findByText("伸側、壓側是什麼？")).toBeTruthy();
    expect(screen.getByText("設定牆上標著「測試資料」的是什麼？")).toBeTruthy();
  });

  it("設定 › 清除資料（沒登入）：確認後清掉手機上的車和紀錄", async () => {
    localStorage.setItem("jet-fleet", JSON.stringify([{ id: "car1", name: "A · 後避震", weight: "70" }]));
    localStorage.setItem("gjms-lab-v1car1", JSON.stringify([legacyRecord]));
    localStorage.setItem("other-app", "keep");
    render(<App />);
    fireEvent.click(within(screen.getByRole("navigation")).getByText("個人"));
    fireEvent.click(await screen.findByText("清除資料"));
    expect(await screen.findByText("要清除你所有的車和紀錄嗎？")).toBeTruthy();
    fireEvent.click(screen.getByText("全部清除"));
    await screen.findByText("已清除這支手機的資料。");
    expect(loadFleet()).toHaveLength(0);
    expect(localStorage.getItem("gjms-lab-v1car1")).toBeNull();
    expect(localStorage.getItem("other-app")).toBe("keep");
  });

  it("沒登入時設定頁提示登入後可以設定大頭貼", async () => {
    render(<App />);
    fireEvent.click(within(screen.getByRole("navigation")).getByText("個人"));
    expect(await screen.findByText(/登入後可以設定大頭貼/)).toBeTruthy();
    expect(screen.queryByText("設定大頭貼")).toBeNull();
  });

  it("刪除一台車：確認後車和紀錄都不見，別台車還在", async () => {
    localStorage.setItem("jet-fleet", JSON.stringify([{ id: "car1", name: "JET SL 158 · GJMS · 後避震", weight: "72" }, { id: "car2", name: "勁戰四代 · 鯊魚工廠 · 後避震", weight: "72" }]));
    localStorage.setItem("gjms-lab-v1car1", JSON.stringify([legacyRecord]));
    render(<App />);
    fireEvent.click(screen.getByText("JET SL 158 · GJMS · 後避震"));
    fireEvent.click(await screen.findByText("刪除這台車"));
    expect(await screen.findByText("這台車的 1 筆紀錄會一起刪掉，雲端備份也會一起刪掉，無法復原。")).toBeTruthy();
    fireEvent.click(screen.getAllByText("刪除這台車").at(-1));
    await screen.findByText("勁戰四代 · 鯊魚工廠 · 後避震");
    expect(screen.queryByText("JET SL 158 · GJMS · 後避震")).toBeNull();
    expect(loadFleet().map((f) => f.id)).toEqual(["car2"]);
    expect(loadRecords("car1")).toEqual([]);
  });

  it("設定 › 外觀可以切換深色，記在這支手機", async () => {
    render(<App />);
    fireEvent.click(within(screen.getByRole("navigation")).getByText("個人"));
    fireEvent.click(await screen.findByText("深色"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem("qtan-theme")).toBe("dark");
    fireEvent.click(screen.getByText("跟隨系統"));
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(localStorage.getItem("qtan-theme")).toBeNull();
  });

  it("設定牆的避震選單列出所有廠牌和型號", async () => {
    signedIn = true;
    render(<App />);
    fireEvent.click(screen.getByText("設定牆"));
    await screen.findByText("共 2 組公開設定 · 最新的在前面");
    fireEvent.change(screen.getByLabelText("體重"), { target: { value: "" } }); // 上一個測試留下的篩選
    const sus = screen.getByLabelText("避震");
    expect(within(sus).getByText("全部避震")).toBeTruthy();
    expect(sus.querySelector('optgroup[label="鯊魚工廠 · 前叉"]')).toBeTruthy();
    expect(sus.querySelector('optgroup[label="MSP · 後避震"]')).toBeTruthy();
    expect(within(sus).getByText("XT35")).toBeTruthy(); // 型錄裡有、但還沒人公開的型號也列出來
    fireEvent.change(sus, { target: { value: "front|GJMS FS-X" } });
    await waitFor(() => expect(screen.queryByText("Yamaha 勁戰六代 · 後 · GJMS GT-S")).toBeNull());
    expect(screen.getByText("SYM JET SL+ 158 · 前 · GJMS FS-X")).toBeTruthy();
  });

  it("底部的 AI 問答分頁有 LINE 按鈕", async () => {
    render(<App />);
    fireEvent.click(within(screen.getByRole("navigation")).getByText("AI 問答"));
    const link = (await screen.findByText("用 LINE 問 AI")).closest("a");
    expect(link.getAttribute("href")).toBe("https://line.me/R/ti/p/@451csmeq");
  });

  it("底部有四個分頁", () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "主要分頁" });
    expect(within(nav).getAllByRole("button").map((b) => b.textContent)).toEqual(["設定牆", "我的車庫", "個人", "AI 問答"]);
  });
});
