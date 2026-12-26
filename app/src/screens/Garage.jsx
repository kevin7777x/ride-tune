import React, { useMemo } from "react";
import { listFiles } from "../store.js";

export default function Garage({ go }) {
  const files = useMemo(() => listFiles(), []);
  return (
    <>
      <header className="top">
        <h1 className="title">我的車庫</h1>
        <button type="button" className="btn small primary" onClick={() => go({ tab: "garage", view: "add" })}>＋ 新增車輛</button>
      </header>
      <section className="pad stack">
        {files.map((f) => {
          const last = f.records[f.records.length - 1];
          return (
            <button type="button" key={f.id || "default"} className="card row-link" onClick={() => go({ tab: "garage", view: "records", fileId: f.id })}>
              <span className="stack-sm">
                <span className="card-title">{f.name}</span>
                <span className="num big">{last ? `伸 ${last.rebound || "—"} · 壓 ${last.compression || "—"}` : "還沒有紀錄"}</span>
                <span className="muted small">{last ? `${last.date} · ${f.records.length} 筆紀錄` : "點進去記第一筆"}</span>
              </span>
              <span className="chev" aria-hidden="true">›</span>
            </button>
          );
        })}
        <p className="muted small">每台車的前叉和後避震分開記錄。點進去看所有版本、沿用或比較。</p>
      </section>
    </>
  );
}
