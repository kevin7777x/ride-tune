import React, { useState } from "react";
import { askConfirm } from "../confirm.jsx";
import { SwipeToDelete } from "../swipe.jsx";
import { confirmDeleteFile } from "./Garage.jsx";
import { listFiles, loadRecords, deleteRecord } from "../store.js";

const ROWS = [
  ["伸側", "rebound"], ["壓側", "compression"], ["伸側 低/高速", (r) => `${r.rl || "—"} / ${r.rh || "—"}`],
  ["壓側 低/高速", (r) => `${r.cl || "—"} / ${r.ch || "—"}`], ["測試路線", "route"], ["條件", "conditions"],
  ["舒適度", "comfort"], ["穩定度", "stability"], ["路感", (r) => (r.issues || []).join("、") || "—"],
  ["狀態", "status"], ["結論", "verdict"],
];
const val = (r, k) => String((typeof k === "function" ? k(r) : r[k]) ?? "") || "—";

export default function Records({ fileId, go }) {
  const file = listFiles().find((f) => f.id === fileId) || { id: fileId, name: "預設車輛" };
  const [records, setRecords] = useState(() => loadRecords(fileId));
  const [compare, setCompare] = useState(false);
  const [sel, setSel] = useState([]);
  const latest = records[records.length - 1];
  const byId = (id) => records.find((r) => r.id === id);
  const [a, b] = sel.map(byId);

  const pick = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-2)));
  const remove = async (r) => {
    if (!(await askConfirm({ title: `要刪除「${r.title}」嗎？`, message: r.isPublic ? "刪掉就找不回來，雲端和設定牆上也會一起刪掉。" : "刪掉就找不回來，雲端備份也會一起刪掉。", ok: "刪除", danger: true }))) return;
    deleteRecord(fileId, r.id);
    setRecords(loadRecords(fileId));
    setSel((s) => s.filter((x) => x !== r.id));
  };

  return (
    <>
      <header className="bar">
        <button type="button" className="back" onClick={() => go({ tab: "garage", view: "list" })}>‹ 我的車庫</button>
      </header>
      <section className="pad stack">
        <div className="stack-sm">
          <h1 className="title">{file.name}</h1>
          <span className="muted small">{records.length} 筆紀錄 · 騎士體重 {file.weight || "—"} kg</span>
        </div>
        <div className="grid2">
          <button type="button" className="btn primary" onClick={() => go({ tab: "garage", view: "form", fileId, fromId: latest?.id })}>
            {latest ? "＋ 沿用最新一版" : "＋ 記第一筆"}
          </button>
          <button type="button" className={"btn " + (compare ? "dark" : "outline")} aria-pressed={compare} disabled={records.length < 2}
            onClick={() => { setCompare(!compare); setSel([]); }}>
            {compare ? "結束比較" : "比較兩筆"}
          </button>
        </div>
        {compare && sel.length < 2 && <div className="hint">點兩筆紀錄來並排比較（已選 {sel.length} / 2）</div>}
        {compare && a && b && (
          <div className="compare">
            <div className="crow head"><span /><span>{a.title}</span><span>{b.title}</span></div>
            {ROWS.map(([label, k]) => {
              const x = val(a, k), y = val(b, k);
              return (
                <div key={label} className={"crow" + (x !== y ? " diff" : "")}>
                  <span className="clabel">{label}</span><b>{x}</b><b>{y}</b>
                </div>
              );
            })}
            <span className="diff-note">黃色是兩筆不一樣的地方</span>
          </div>
        )}
        {records.length > 0 && !compare && <span className="muted small">往左滑可以刪除紀錄，也可以在「編輯」裡刪除。</span>}
        {records.length === 0 && <div className="card muted">還沒有紀錄。先記下目前的真實路感，當作比較的起點。</div>}
        {[...records].reverse().map((r) => {
          const chosen = sel.includes(r.id);
          return (
            <SwipeToDelete key={r.id} disabled={compare} onDelete={() => remove(r)}>
            <div className={"card stack-sm" + (chosen ? " chosen" : "")}>
              <span className="muted small">{r.date} · {r.status}{r.isPublic && r.status === "已試騎" ? " · 已公開" : ""}</span>
              <span className="card-title">{r.title}</span>
              <span className="num">伸 <b className="big">{r.rebound || "—"}</b>　壓 <b className="big">{r.compression || "—"}</b>　<span className="muted">{r.verdict}</span></span>
              {r.issues?.length > 0 && <span className="tags">{r.issues.map((t) => <span key={t} className="tag">{t}</span>)}</span>}
              {compare ? (
                <button type="button" className={"btn small " + (chosen ? "primary" : "outline")} aria-pressed={chosen} onClick={() => pick(r.id)}>
                  {chosen ? "✓ 已選" : "選這筆"}
                </button>
              ) : (
                <div className="grid2">
                  <button type="button" className="btn small soft" onClick={() => go({ tab: "garage", view: "form", fileId, fromId: r.id })}>沿用</button>
                  <button type="button" className="btn small soft" onClick={() => go({ tab: "garage", view: "form", fileId, recordId: r.id })}>編輯</button>
                </div>
              )}
            </div>
            </SwipeToDelete>
          );
        })}
        {!compare && (
          <button type="button" className="btn danger-outline block delete-in-form" onClick={async () => {
            if (await confirmDeleteFile({ ...file, records })) go({ tab: "garage", view: "list" });
          }}>刪除這台車</button>
        )}
      </section>
    </>
  );
}
