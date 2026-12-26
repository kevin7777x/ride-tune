import React from "react";

import { OPERATOR, EMAIL_TEXT as EMAIL } from "../contact.js";
import { FAQ } from "../faq.js";
const UPDATED = "2026 年 12 月 26 日";

const PRIVACY = [
  ["誰在處理你的資料", [`Q彈日誌由 ${OPERATOR}（以下稱「我們」）提供。對個人資料有任何問題，請寄信到 ${EMAIL}。`]],
  ["沒登入時", ["你的車庫和紀錄只存在這支手機的瀏覽器裡，我們收不到，也看不到。"]],
  ["登入後我們會收到的資料", [
    "用 LINE 登入時，LINE 會給我們你的 LINE 顯示名稱、大頭貼和一組識別碼。我們不會拿到你的 email、好友名單或聊天內容。",
    "你自己填的資料：暱稱、體重、車款、年式、避震型號、調校紀錄（段數、高低速、條件、路感、舒適度、穩定度、結論、備註、測試路線）。",
  ]],
  ["用途", ["只用來提供紀錄、雲端備份、換手機同步和設定牆。我們不賣資料，也不拿來投放廣告。"]],
  ["公開到設定牆時別人看得到什麼", [
    "紀錄預設不公開，要你逐筆勾選。只有登入的會員看得到設定牆。",
    "公開的紀錄會顯示：車款、年式、避震型號、段數、高低速、條件、路感、舒適度、穩定度、結論、備註、當時體重（以 5 kg 區間顯示，例如 70–74 kg），以及你選的名稱（匿名代號或你的暱稱）。",
    "測試路線預設不公開，要你自己勾選。LINE 顯示名稱、大頭貼和識別碼不會顯示。",
    "你隨時可以取消公開，設定牆就不再顯示。",
  ]],
  ["資料存放在哪裡", ["雲端資料存放在 Supabase 的資料庫（資料中心在日本東京）。網站本身放在 GitHub Pages。"]],
  ["保存與刪除", [
    "你在個人頁按「刪除帳號」，雲端上你的帳號、車、紀錄和公開設定會立刻全部刪除，無法復原。手機上的紀錄會留著，你可以自己清除瀏覽器資料。",
    `你也可以寄信到 ${EMAIL} 要求刪除。`,
  ]],
  ["你的權利", [`依照個人資料保護法，你可以查詢、閱覽、要求複本、更正、停止使用或刪除你的個人資料。請寄信到 ${EMAIL}，我們會盡快處理。`]],
  ["政策更新", ["內容有變動時，會在 App 裡公告並更新下方的日期。"]],
];

const TERMS = [
  ["服務內容", [`Q彈日誌由 ${OPERATOR} 提供，讓你記錄機車避震的調校設定，登入後可以備份、換手機同步，以及在設定牆分享和參考其他車友的設定。目前是免費服務，正在封閉測試，功能和內容可能會調整。`]],
  ["帳號", ["登入使用 LINE 帳號。請保管好你的手機和 LINE 帳號，用你的帳號所做的操作都視為你本人所做。"]],
  ["設定僅供參考", [
    "設定牆上的內容是車友自己填的，我們沒有逐筆檢查，也不保證適合你的車、體重或騎乘方式。",
    "設定僅供參考，調整前請確認原廠規格或請技師協助。避震調整會影響騎乘安全，請在安全的地方慢慢試騎，並自行判斷。因參考或沿用設定所造成的損害，我們不負賠償責任，但法律另有規定的除外。",
  ]],
  ["公開內容的規則", [
    "請只公開你自己實際試騎過的設定。不要公開虛假、冒充他人、廣告、違法或侵害他人權利的內容。",
    "內容違反這些規則時，我們可以不經通知下架，情節嚴重的可以停用帳號。",
  ]],
  ["你的內容", ["你填的紀錄仍然屬於你。你把紀錄公開，代表同意其他會員在 App 內瀏覽，並把段數沿用到他們自己的紀錄裡。"]],
  ["備份", ["封閉測試期間資料可能因為系統調整而遺失。建議定期在個人頁匯出備份。"]],
  ["服務變更或停止", ["我們可能調整、暫停或停止服務。停止前會盡量提早在 App 裡公告，讓你有時間匯出資料。"]],
  ["條款更新", ["條款有變動時，會在 App 裡公告並更新下方的日期。更新後繼續使用，代表你同意新的條款。"]],
  ["聯絡我們", [`有任何問題請寄信到 ${EMAIL}。`]],
];

export default function Legal({ kind, go }) {
  if (kind === "faq") return <Faq go={go} />;
  const doc = kind === "terms" ? TERMS : PRIVACY;
  return (
    <>
      <header className="bar">
        <button type="button" className="back" onClick={() => go({ tab: "settings", view: "list" })}>‹ 設定</button>
      </header>
      <section className="pad stack legal">
        <h1 className="title">{kind === "terms" ? "服務條款" : "隱私權政策"}</h1>
        {doc.map(([h, ps]) => (
          <div key={h} className="stack-sm">
            <h2>{h}</h2>
            {ps.map((p) => <p key={p}>{p}</p>)}
          </div>
        ))}
        <p className="muted small">最後更新：{UPDATED}</p>
      </section>
    </>
  );
}

function Faq({ go }) {
  return (
    <>
      <header className="bar">
        <button type="button" className="back" onClick={() => go({ tab: "settings", view: "list" })}>‹ 設定</button>
      </header>
      <section className="pad stack legal">
        <h1 className="title">常見問題</h1>
        {FAQ.map((f) => (
          <details key={f.q} className="card faq">
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
        <p className="muted small">找不到答案？到「設定」按「意見回饋」寫信給我們。</p>
      </section>
    </>
  );
}
