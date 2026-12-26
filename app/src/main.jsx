import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

// LINE 登入回來時網址帶 code，先載入登入模組完成登入。
if (new URLSearchParams(location.search).has("code")) import("./auth.js");

// 清掉舊版 App 留下的離線快取（新版有自己的快取）。
if ("caches" in window)
  caches.keys().then((keys) => keys.filter((k) => k.startsWith("ride-tune-v")).forEach((k) => caches.delete(k)));

// 請瀏覽器不要自動清掉這支手機上的紀錄。
navigator.storage?.persist?.();

createRoot(document.getElementById("root")).render(<App />);
