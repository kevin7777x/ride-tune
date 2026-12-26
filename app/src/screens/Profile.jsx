import React, { useEffect, useRef, useState } from "react";
import { supabase, signInWithLine } from "../auth.js";
import { listFiles, exportFile, importBackup } from "../store.js";
import { getSyncStatus, syncNow } from "../syncStatus.js";

const ago = (t) => {
  if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "剛剛";
  if (m < 60) return `${m} 分鐘前`;
  return new Date(t).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

export default function Profile() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState("");
  const [files, setFiles] = useState(() => listFiles());
  const fileInput = useRef(null);
  const [sync, setSync] = useState(getSyncStatus);

  useEffect(() => {
    const on = (e) => {
      setSync(e.detail);
      if (e.detail.state === "ok") setFiles(listFiles());
    };
    window.addEventListener("qtan-sync-status", on);
    return () => window.removeEventListener("qtan-sync-status", on);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const name = session?.user?.user_metadata?.name || session?.user?.user_metadata?.full_name || "LINE 使用者";

  async function login() {
    const { error } = await signInWithLine();
    if (error) setMsg("登入沒有成功：" + error.message);
  }

  function download(file) {
    const blob = new Blob([JSON.stringify(exportFile(file), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "q-tan-" + (file.id ? file.name.split(" · ")[0] : "預設車輛") + "-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function onImport(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const added = importBackup(JSON.parse(await f.text()));
      setFiles(listFiles());
      setMsg(`匯入完成，新增 ${added} 筆紀錄，原有的紀錄都保留。`);
    } catch (err) {
      setMsg("無法匯入：" + (err.message || "請選擇 Q彈日誌匯出的備份檔。"));
    }
  }

  return (
    <>
      <header className="top"><h1 className="title">個人設定</h1></header>
      <section className="pad stack">
        <div className="card stack">
          <strong>帳號</strong>
          {!ready ? <span className="muted">正在確認登入狀態…</span> : session ? (
            <>
              <span>已用 LINE 登入：{name}</span>
              <span className="muted small" role="status">
                {sync.state === "syncing" ? "雲端備份：同步中…"
                  : sync.state === "error" ? `雲端備份沒有成功：${sync.message}。紀錄還在這支手機，稍後會再試。`
                  : sync.at ? `雲端備份：已同步（${ago(sync.at)}）`
                  : "雲端備份：登入後會自動同步紀錄，換手機也找得回來。"}
              </span>
              <button type="button" className="btn soft" disabled={sync.state === "syncing"} onClick={syncNow}>立即同步</button>
              <button type="button" className="btn outline" onClick={() => supabase.auth.signOut()}>登出</button>
            </>
          ) : (
            <>
              <span className="muted">尚未登入。紀錄目前只存在這支手機，登入後會自動備份到雲端，換手機也找得回來。</span>
              <button type="button" className="btn line" onClick={login}>用 LINE 登入</button>
            </>
          )}
        </div>
        <div className="card stack">
          <strong>備份</strong>
          <span className="muted small">紀錄存在這支手機的瀏覽器。換手機或清除瀏覽資料前，請先匯出備份。iPhone 上 Safari 和主畫面的 App 是分開的，請固定用同一個入口。</span>
          {files.map((f) => (
            <button type="button" key={f.id || "default"} className="btn outline left" onClick={() => download(f)}>
              匯出 {f.name}（{f.records.length} 筆）
            </button>
          ))}
          <button type="button" className="btn soft" onClick={() => fileInput.current?.click()}>匯入備份（JSON）</button>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onImport} />
        </div>
        {msg && <div className="hint" role="status">{msg}</div>}
      </section>
    </>
  );
}
