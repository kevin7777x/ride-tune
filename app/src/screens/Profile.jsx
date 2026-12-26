import React, { useEffect, useState } from "react";
import { supabase, signInWithLine } from "../auth.js";
import { listFiles, resetSyncMarks } from "../store.js";
import { getSyncStatus, syncNow } from "../syncStatus.js";
import { useSession } from "../session.js";
import { useAvatar } from "../avatar.js";
import { Avatar } from "../AvatarPicker.jsx";

const ago = (t) => {
  if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "剛剛";
  if (m < 60) return `${m} 分鐘前`;
  return new Date(t).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

// 個人：帳號、雲端備份狀態、我的紀錄統計。其他設定都在「設定」分頁。
export default function Profile({ go }) {
  const { session, ready } = useSession();
  const [msg, setMsg] = useState("");
  const [files, setFiles] = useState(() => listFiles());
  const [sync, setSync] = useState(getSyncStatus);
  const avatar = useAvatar(session?.user?.id);

  useEffect(() => {
    const on = (e) => {
      setSync(e.detail);
      if (e.detail.state === "ok") setFiles(listFiles());
    };
    window.addEventListener("qtan-sync-status", on);
    return () => window.removeEventListener("qtan-sync-status", on);
  }, []);

  const name = session?.user?.user_metadata?.name || session?.user?.user_metadata?.full_name || "LINE 使用者";
  const cars = files.filter((f) => f.id || f.records.length).length;
  const records = files.reduce((n, f) => n + f.records.length, 0);
  const pub = files.reduce((n, f) => n + f.records.filter((r) => r.isPublic && r.status === "已試騎").length, 0);

  async function signOut() {
    await supabase.auth.signOut();
    resetSyncMarks();
  }
  async function login() {
    const { error } = await signInWithLine();
    if (error) setMsg("登入沒有成功：" + error.message);
  }

  return (
    <>
      <header className="top"><h1 className="title">個人</h1></header>
      <section className="pad stack">
        <div className="card stack">
          <strong>帳號</strong>
          {!ready ? <span className="muted">正在確認登入狀態…</span> : session ? (
            <>
              <div className="account-head">
                <Avatar url={avatar} name={name} size={56} />
                <span>已用 LINE 登入：{name}</span>
              </div>
              <span className="muted small" role="status">
                {sync.state === "syncing" ? "雲端備份：同步中…"
                  : sync.state === "error" ? `雲端備份沒有成功：${sync.message}。紀錄還在這支手機，稍後會再試。`
                  : sync.at ? `雲端備份：已同步（${ago(sync.at)}）`
                  : "雲端備份：登入後會自動同步紀錄，換手機也找得回來。"}
              </span>
              <button type="button" className="btn soft" disabled={sync.state === "syncing"} onClick={syncNow}>立即同步</button>
              <button type="button" className="btn outline" onClick={signOut}>登出</button>
            </>
          ) : (
            <>
              <span className="muted">尚未登入。紀錄目前只存在這支手機，登入後會自動備份到雲端，換手機也找得回來。</span>
              <button type="button" className="btn line" onClick={login}>用 LINE 登入</button>
              <span className="muted small">登入即表示你同意服務條款和隱私權政策（在「設定」裡）。</span>
            </>
          )}
        </div>
        <div className="card">
          <div className="grid3 stats">
            <span><b className="num big">{cars}</b><span className="muted small">台車</span></span>
            <span><b className="num big">{records}</b><span className="muted small">筆紀錄</span></span>
            <span><b className="num big">{pub}</b><span className="muted small">筆已公開</span></span>
          </div>
        </div>
        <button type="button" className="btn outline" onClick={() => go({ tab: "settings", view: "list" })}>個人資料、備份和其他設定</button>
        {msg && <div className="hint" role="status">{msg}</div>}
      </section>
    </>
  );
}
