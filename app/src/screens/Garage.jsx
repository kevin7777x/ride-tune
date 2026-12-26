import React, { useState } from "react";
import { listFiles, deleteFile } from "../store.js";
import { askConfirm } from "../confirm.jsx";
import { SwipeToDelete } from "../swipe.jsx";

// 刪車：確認後連同所有紀錄一起刪（手機、雲端、設定牆）
export async function confirmDeleteFile(f) {
  const n = f.records.length;
  const pub = f.records.some((r) => r.isPublic);
  const ok = await askConfirm({
    title: `要刪除「${f.name.split(" · ")[0]}」這台車嗎？`,
    message: (n ? `這台車的 ${n} 筆紀錄會一起刪掉，` : "") + (pub ? "雲端和設定牆上的也會一起刪掉，" : "雲端備份也會一起刪掉，") + "無法復原。",
    ok: "刪除這台車",
    danger: true,
  });
  if (ok) deleteFile(f.id);
  return ok;
}

export default function Garage({ go }) {
  const [files, setFiles] = useState(() => listFiles());
  const remove = async (f) => { if (await confirmDeleteFile(f)) setFiles(listFiles()); };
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
            <SwipeToDelete key={f.id || "default"} onDelete={() => remove(f)}>
            <button type="button" className="card row-link" onClick={() => go({ tab: "garage", view: "records", fileId: f.id })}>
              <span className="stack-sm">
                <span className="card-title">{f.name}</span>
                <span className="num big">{last ? `伸 ${last.rebound || "—"} · 壓 ${last.compression || "—"}` : "還沒有紀錄"}</span>
                <span className="muted small">{last ? `${last.date} · ${f.records.length} 筆紀錄` : "點進去記第一筆"}</span>
              </span>
              <span className="chev" aria-hidden="true">›</span>
            </button>
            </SwipeToDelete>
          );
        })}
        <p className="muted small">每台車的前叉和後避震分開記錄。點進去看所有版本、沿用或比較。往左滑可以刪除車輛。</p>
      </section>
    </>
  );
}
