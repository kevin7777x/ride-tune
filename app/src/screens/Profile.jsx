import React, { useEffect, useRef, useState } from "react";
import { supabase, signInWithLine } from "../auth.js";
import { listFiles, exportFile, importBackup, resetSyncMarks } from "../store.js";
import { askConfirm } from "../confirm.jsx";
import { EMAIL } from "../contact.js";
import { getSyncStatus, syncNow } from "../syncStatus.js";

const ago = (t) => {
  if (!t) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "剛剛";
  if (m < 60) return `${m} 分鐘前`;
  return new Date(t).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

function ProfileCard({ uid }) {
  const [p, setP] = useState(null);
  const [saved, setSaved] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    supabase.from("profiles").select("nickname, display_mode, anon_code, weight_kg").eq("id", uid).maybeSingle().then(({ data, error }) => {
      if (error) setErr("讀不到個人檔案：" + error.message);
      else setP({ nickname: data?.nickname || "", display_mode: data?.display_mode || "anon", anon_code: data?.anon_code || "", weight: data?.weight_kg == null ? "" : String(Number(data.weight_kg)) });
    });
  }, [uid]);

  if (err) return <div className="hint">{err}</div>;
  if (!p) return null;
  const set = (k) => (v) => { setP((x) => ({ ...x, [k]: v })); setSaved(""); };
  const kg = Number(p.weight);
  const kgOk = p.weight === "" || (kg > 20 && kg < 250);

  async function save() {
    const { error } = await supabase.from("profiles").update({
      nickname: p.nickname.trim() || null,
      display_mode: p.display_mode === "real" && p.nickname.trim() ? "real" : "anon",
      weight_kg: p.weight === "" ? null : kg,
    }).eq("id", uid);
    if (error) return setSaved("沒有存成功：" + error.message);
    setSaved("已儲存。");
    syncNow(); // 用新的體重更新還沒同步的紀錄
  }

  return (
    <div className="card stack">
      <strong>個人檔案</strong>
      <label className="field">暱稱<input value={p.nickname} onChange={(e) => set("nickname")(e.target.value)} placeholder="例如 阿柏" /></label>
      <div className="stack-sm">
        <span className="muted small">公開設定時顯示</span>
        <div className="seg">
          <button type="button" aria-pressed={p.display_mode !== "real"} className={p.display_mode !== "real" ? "on" : ""} onClick={() => set("display_mode")("anon")}>匿名代號</button>
          <button type="button" aria-pressed={p.display_mode === "real"} className={p.display_mode === "real" ? "on" : ""} onClick={() => set("display_mode")("real")}>暱稱</button>
        </div>
        <span className="muted small">
          {p.display_mode === "real" ? (p.nickname.trim() ? `設定牆上會顯示「${p.nickname.trim()}」。` : "先填暱稱，才能用暱稱公開。") : `設定牆上會顯示「${p.anon_code}」，別人看不出是你。`}
          換了之後，你所有公開的設定都會一起換。
        </span>
      </div>
      <label className="field">體重（kg）
        <input inputMode="decimal" value={p.weight} onChange={(e) => set("weight")(e.target.value.replace(/[^\d.]/g, ""))} placeholder="例如 72" />
      </label>
      <span className="muted small">{kgOk ? "公開設定時會一起顯示，以 5 kg 為一個區間，例如 70–74 kg。" : "請填 20 到 250 之間的數字。"}</span>
      <button type="button" className="btn primary" disabled={!kgOk} onClick={save}>儲存個人檔案</button>
      {saved && <span className="muted small" role="status">{saved}</span>}
    </div>
  );
}

export default function Profile({ go }) {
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

  async function signOut() {
    await supabase.auth.signOut();
    resetSyncMarks();
  }

  async function deleteAccount() {
    const ok = await askConfirm({
      title: "要刪除你的帳號嗎？",
      message: "雲端上的車、紀錄、公開設定和個人檔案會全部刪除，無法復原。這支手機上的紀錄會留著。",
      ok: "刪除帳號",
      danger: true,
    });
    if (!ok) return;
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return setMsg("刪除沒有成功：" + error.message);
    await supabase.auth.signOut();
    resetSyncMarks();
    setMsg("帳號已刪除。這支手機上的紀錄還在。");
  }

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
              <button type="button" className="btn outline" onClick={signOut}>登出</button>
            </>
          ) : (
            <>
              <span className="muted">尚未登入。紀錄目前只存在這支手機，登入後會自動備份到雲端，換手機也找得回來。</span>
              <button type="button" className="btn line" onClick={login}>用 LINE 登入</button>
              <span className="muted small">登入即表示你同意服務條款和隱私權政策（在這頁最下面）。</span>
            </>
          )}
        </div>
        {session && <ProfileCard uid={session.user.id} />}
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
        {session && (
          <div className="card stack-sm">
            <strong>刪除帳號</strong>
            <span className="muted small">刪除後，雲端上你的所有資料都會刪掉，設定牆上也看不到你的公開設定。</span>
            <button type="button" className="btn danger-outline" onClick={deleteAccount}>刪除帳號</button>
          </div>
        )}
        {msg && <div className="hint" role="status">{msg}</div>}
        <div className="card stack-sm">
          <strong>幫助</strong>
          <button type="button" className="btn soft" onClick={() => go({ tab: "profile", view: "faq" })}>常見問題</button>
          {EMAIL ? (
            <a className="btn outline" href={`mailto:${EMAIL}?subject=${encodeURIComponent("Q彈日誌意見回饋")}`}>意見回饋（寄信給我們）</a>
          ) : (
            <span className="muted small">意見回饋信箱準備中。</span>
          )}
        </div>
        <div className="links">
          <button type="button" className="link" onClick={() => go({ tab: "profile", view: "privacy" })}>隱私權政策</button>
          <button type="button" className="link" onClick={() => go({ tab: "profile", view: "terms" })}>服務條款</button>
        </div>
      </section>
    </>
  );
}
