import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import { applyTheme } from "./theme.js";

applyTheme();

// LINE 登入回來時網址帶 code，先載入登入模組完成登入。
if (new URLSearchParams(location.search).has("code")) import("./auth.js");

// 清掉舊版 App 留下的離線快取（新版有自己的快取）。
if ("caches" in window)
  caches.keys().then((keys) => keys.filter((k) => k.startsWith("ride-tune-v")).forEach((k) => caches.delete(k)));

// 請瀏覽器不要自動清掉這支手機上的紀錄。
navigator.storage?.persist?.();

// 預覽頁才會放示範資料，正式版不會。
if (__PREVIEW__ && !localStorage.getItem("jet-fleet")) {
  const id = "demo";
  localStorage.setItem("jet-fleet", JSON.stringify([{ id, name: "Kymco KRV 180 · 2024 年式 · GJMS · 後避震", weight: "72" }]));
  const base = { direction: "從全軟往上計算", rl: "", rh: "", cl: "", ch: "", conditions: "前 28 後 32 psi、單載", notes: "", status: "已試騎" };
  localStorage.setItem("gjms-lab-v1" + id, JSON.stringify([
    { ...base, id: "d1", parent: "base", title: "原廠出廠設定", date: "2026-12-12", rebound: "6", compression: "4", route: "台灣平地", comfort: "5", stability: "5", issues: ["太跳"], verdict: "持續觀察" },
    { ...base, id: "d2", parent: "d1", title: "伸側加兩段", date: "2026-12-19", rebound: "8", compression: "4", route: "山路", comfort: "6", stability: "7", issues: ["改善明顯"], verdict: "比前版更合適" },
    { ...base, id: "d3", parent: "d2", title: "壓側再加一段", date: "2026-12-26", rebound: "8", compression: "5", route: "山路", comfort: "6", stability: "8", issues: ["支撐不足"], verdict: "持續觀察", status: "待測試" },
  ]));
}

createRoot(document.getElementById("root")).render(<App />);
