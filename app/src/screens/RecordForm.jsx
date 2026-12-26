import React, { useState } from "react";
import { askConfirm } from "../confirm.jsx";
import { loadRecords, upsertRecord, newRecordFrom, deleteRecord } from "../store.js";
import { hasSession } from "../syncStatus.js";

const ISSUES = ["太跳", "太硬", "回彈太快", "回彈太慢", "支撐不足", "改善明顯"];
const ROUTES = ["山路", "台灣平地"];
const VERDICTS = ["持續觀察", "比前版更合適", "比前版更不合適", "差異不明顯"];
const DIRECTIONS = ["待確認", "從全軟往上計算", "從全硬往回計算"];

function Stepper({ label, value, base, onChange }) {
  const n = value === "" ? null : Number(value);
  const changed = base !== undefined && String(value) !== String(base ?? "");
  const delta = changed && n != null && base !== "" && base != null ? n - Number(base) : null;
  const set = (v) => onChange(String(Math.max(0, Math.min(200, v))));
  return (
    <div className={"stepper" + (changed ? " changed" : "")}>
      <span className="step-label">{label}</span>
      <input className="step-value num" inputMode="numeric" aria-label={label + "段數"} value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} placeholder="—" />
      <span className="step-note">{delta != null ? `已改 ${delta > 0 ? "+" : ""}${delta} 段` : changed ? "已改" : "段"}</span>
      <div className="grid2">
        <button type="button" className="btn step soft" aria-label={label + "減一段"} onClick={() => n != null && set(n - 1)}>−</button>
        <button type="button" className="btn step primary" aria-label={label + "加一段"} onClick={() => set((n ?? 0) + 1)}>＋</button>
      </div>
    </div>
  );
}

function Scale({ label, value, onChange }) {
  return (
    <div className="stack-sm">
      <strong>{label}<span className="muted small">　{value} / 10</span></strong>
      <div className="scale">
        {Array.from({ length: 10 }, (_, i) => String(i + 1)).map((n) => (
          <button type="button" key={n} aria-pressed={value === n} aria-label={`${label} ${n} 分`} className={value === n ? "on" : ""} onClick={() => onChange(n)}>{n}</button>
        ))}
      </div>
    </div>
  );
}

export default function RecordForm({ fileId, recordId, fromId, prefill, go }) {
  const records = loadRecords(fileId);
  const editing = records.find((r) => r.id === recordId);
  // prefill：從設定牆「沿用到我的車」帶過來的別人的設定
  const source = editing ? undefined : prefill || records.find((r) => r.id === fromId);
  const [r, setR] = useState(() => {
    if (editing) return { ...editing, issues: [...(editing.issues || [])] };
    const fresh = newRecordFrom(source);
    return prefill ? { ...fresh, parent: "base", title: "沿用設定牆 · " + prefill.title, notes: "" } : fresh;
  });
  const [initial] = useState(() => JSON.stringify(r));
  const set = (k) => (v) => setR((x) => ({ ...x, [k]: v }));
  const on = (k) => (e) => set(k)(e.target.value);
  const back = () => go({ tab: "garage", view: "records", fileId });
  const routes = r.route && !ROUTES.includes(r.route) ? [...ROUTES, r.route] : ROUTES;

  async function cancel() {
    if (JSON.stringify(r) !== initial &&
        !(await askConfirm({ title: "這筆紀錄還沒儲存，要離開嗎？", ok: "不存，離開", cancel: "繼續編輯", danger: true }))) return;
    back();
  }
  async function remove() {
    const ok = await askConfirm({ title: `要刪除「${editing.title}」嗎？`, message: editing.isPublic ? "刪掉就找不回來，雲端和設定牆上也會一起刪掉。" : "刪掉就找不回來，雲端備份也會一起刪掉。", ok: "刪除", danger: true });
    if (!ok) return;
    deleteRecord(fileId, editing.id);
    back();
  }
  function save() {
    upsertRecord(fileId, { ...r, title: r.title.trim() || "未命名紀錄" });
    back();
  }

  return (
    <>
      <header className="bar">
        <button type="button" className="back" onClick={cancel}>‹ 取消</button>
        <strong>{editing ? "編輯紀錄" : "新增紀錄"}</strong>
        <span className="bar-gap" />
      </header>
      <section className="pad stack">
        {source && <div className="note-amber">{prefill ? "沿用設定牆上" + prefill.publisher + "的設定" : "沿用自"}「{source.title}」· 伸 {source.rebound || "—"} 壓 {source.compression || "—"}。改過的段數會標黃色。</div>}
        <label className="field">名稱<input value={r.title} onChange={on("title")} maxLength={100} /></label>
        <div className="grid2">
          <Stepper label="伸側" value={r.rebound} base={source ? source.rebound : undefined} onChange={set("rebound")} />
          <Stepper label="壓側" value={r.compression} base={source ? source.compression : undefined} onChange={set("compression")} />
        </div>
        <label className="field">段數怎麼算
          <select value={r.direction} onChange={on("direction")}>{DIRECTIONS.map((d) => <option key={d}>{d}</option>)}</select>
        </label>
        <details className="card fold">
          <summary>高低速細項（選填）</summary>
          <div className="grid2">
            <label className="field">伸側 低速<input value={r.rl} onChange={on("rl")} maxLength={50} placeholder="段或圈" /></label>
            <label className="field">伸側 高速<input value={r.rh} onChange={on("rh")} maxLength={50} placeholder="段或圈" /></label>
            <label className="field">壓側 低速<input value={r.cl} onChange={on("cl")} maxLength={50} placeholder="段或圈" /></label>
            <label className="field">壓側 高速<input value={r.ch} onChange={on("ch")} maxLength={50} placeholder="段或圈" /></label>
          </div>
        </details>
        <div className="grid2">
          <label className="field">測試路線
            <select value={r.route} onChange={on("route")}>{routes.map((x) => <option key={x}>{x}</option>)}</select>
          </label>
          <label className="field">試騎日期<input type="date" value={r.date} onChange={on("date")} /></label>
        </div>
        <label className="field">條件（胎壓、載重、天候）<input value={r.conditions} onChange={on("conditions")} maxLength={500} placeholder="例如 前 28 後 32 psi、單載、晴" /></label>
        <div className="stack-sm">
          <strong>路感（可複選）</strong>
          <div className="chips">
            {ISSUES.map((t) => {
              const sel = r.issues.includes(t);
              return (
                <button type="button" key={t} aria-pressed={sel} className={"chip" + (sel ? " on" : "")}
                  onClick={() => set("issues")(sel ? r.issues.filter((x) => x !== t) : [...r.issues, t])}>{t}</button>
              );
            })}
          </div>
        </div>
        <Scale label="舒適度" value={String(r.comfort)} onChange={set("comfort")} />
        <Scale label="穩定度" value={String(r.stability)} onChange={set("stability")} />
        <div className="stack-sm">
          <strong>這一輪</strong>
          <div className="seg">
            {["已試騎", "待測試"].map((s) => (
              <button type="button" key={s} aria-pressed={r.status === s} className={r.status === s ? "on" : ""} onClick={() => set("status")(s)}>{s}</button>
            ))}
          </div>
        </div>
        <label className="field">結論
          <select value={r.verdict} onChange={on("verdict")}>{VERDICTS.map((v) => <option key={v}>{v}</option>)}</select>
        </label>
        <label className="field">備註<textarea value={r.notes} onChange={on("notes")} maxLength={2000} placeholder="在哪段路？單次衝擊還是連續跳動？" /></label>
        {!hasSession() ? (
          // 訪客只能記錄；公開到設定牆要先登入
          <div className="hint">登入後才能公開到設定牆。先存好這筆，再到「個人」用 LINE 登入，回來編輯就能公開。</div>
        ) : (
          <label className="check">
            <input type="checkbox" checked={!!r.isPublic} onChange={(e) => set("isPublic")(e.target.checked)} />
            試騎後公開到設定牆
          </label>
        )}
        {hasSession() && r.isPublic && (
          <div className="stack-sm">
            <label className="check">
              <input type="checkbox" checked={!!r.routePublic} onChange={(e) => set("routePublic")(e.target.checked)} />
              一起公開測試路線
            </label>
            <span className="muted small">
              {r.status !== "已試騎" ? "這一輪標成「已試騎」後才會出現在設定牆。" : "設定牆上用匿名代號顯示，不會出現你的名字；段數、條件和備註會公開。"}
            </span>
          </div>
        )}
      </section>
      <footer className="dock">
        <button type="button" className="btn primary block" onClick={save}>{editing ? "儲存修改" : "儲存（原版本保留）"}</button>
        {editing && <button type="button" className="btn danger-outline block delete-in-form" onClick={remove}>刪除這筆紀錄</button>}
      </footer>
    </>
  );
}
