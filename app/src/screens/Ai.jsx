import React from "react";
import { AI_LINE_URL } from "../contact.js";

// AI 避震問答：打開柏哥的 LINE 官方帳號，由他電腦上的 AI 回答
export default function Ai() {
  return (
    <>
      <header className="top"><h1 className="title">AI 避震問答</h1></header>
      <section className="pad stack">
        <div className="card stack">
          <strong>有調避震的問題，直接問 AI</strong>
          <span className="muted">加 LINE 好友後，把車款、避震型號和遇到的狀況傳過去，AI 會回你建議的調法。</span>
          <a className="btn line" href={AI_LINE_URL} target="_blank" rel="noopener noreferrer">用 LINE 問 AI</a>
        </div>
        <span className="muted small">由 AI 回答，答案僅供參考。實際調整請以避震廠商的說明為準。</span>
      </section>
    </>
  );
}
