import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../auth.js";
import { listFiles, exportFile, importBackup, resetSyncMarks, clearLocalData } from "../store.js";
import { askConfirm } from "../confirm.jsx";
import { EMAIL, AI_LINE_URL } from "../contact.js";
import { syncNow } from "../syncStatus.js";
import { useSession } from "../session.js";
import AvatarPicker from "../AvatarPicker.jsx";
import { removeAvatar } from "../avatar.js";
import { THEMES, getTheme, setTheme } from "../theme.js";

const Row = ({ label, onClick, href, danger }) =>
  href ? (
    <a className={"row" + (danger ? " danger" : "")} href={href}>{label}<span className="chev" aria-hidden="true">›</span></a>
  ) : (
    <button type="button" className={"row" + (danger ? " danger" : "")} onClick={onClick}>{label}<span className="chev" aria-hidden="true">›</span></button>
  );

const DEMO_PROFILE = { nickname: "阿柏", display_mode: "anon", anon_code: "車友 7K3Q", weight: "72" };

function ProfileCard({ uid }) {
  const [p, setP] = useState(null);
  const [saved, setSaved] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (__PREVIEW__) return setP(DEMO_PROFILE);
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
    if (__PREVIEW__) return setSaved("已儲存。（預覽版不會真的存）");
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
      <AvatarPicker uid={uid} name={p.nickname} />
      <label className="field">暱稱<input value={p.nickname} onChange={(e) => set("nickname")(e.target.value)} maxLength={30} placeholder="例如 阿柏" /></label>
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


// 設定：個人資料、資料（備份、清除）、幫助、關於、刪除帳號
export default function Settings({ go }) {
  const { session } = useSession();
  const [msg, setMsg] = useState("");
  const [files, setFiles] = useState(() => listFiles());
  const [exporting, setExporting] = useState(false);
  const [theme, setThemeState] = useState(getTheme);
  const pickTheme = (t) => { setTheme(t); setThemeState(t); };
  const fileInput = useRef(null);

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

  // 清除資料：刪掉手機和雲端上的車和紀錄（含公開設定），帳號和個人資料保留
  async function clearAll() {
    const ok = await askConfirm({
      title: "要清除你所有的車和紀錄嗎？",
      message: session
        ? "這支手機和雲端上的車、紀錄、公開設定都會刪掉，無法復原。帳號和個人資料會保留。建議先匯出備份。"
        : "這支手機上的車和紀錄會全部刪掉，無法復原。建議先匯出備份。",
      ok: "全部清除",
      danger: true,
    });
    if (!ok) return;
    if (session) {
      // 刪車會連帶刪掉避震和紀錄（資料庫設定好的連帶刪除）
      const { error } = await supabase.from("vehicles").delete().eq("owner_id", session.user.id);
      if (error) return setMsg("清除沒有成功：" + error.message + "。手機上的資料沒有動。");
    }
    clearLocalData();
    resetSyncMarks();
    setFiles(listFiles());
    setMsg(session ? "已清除你所有的車和紀錄，帳號還在。" : "已清除這支手機的資料。");
    if (session) syncNow();
  }

  async function deleteAccount() {
    const ok = await askConfirm({
      title: "要刪除你的帳號嗎？",
      message: "雲端上的車、紀錄、公開設定和個人檔案會全部刪除，無法復原。這支手機上的紀錄會留著。",
      ok: "刪除帳號",
      danger: true,
    });
    if (!ok) return;
    try { await removeAvatar(session.user.id); } catch { /* 沒有大頭貼也沒關係 */ }
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return setMsg("刪除沒有成功：" + error.message);
    await supabase.auth.signOut();
    resetSyncMarks();
    setMsg("帳號已刪除。這支手機上的紀錄還在。");
  }

  return (
    <>
      <header className="top"><h1 className="title">設定</h1></header>
      <section className="pad stack">
        <h2 className="group">個人資料</h2>
        {session || __PREVIEW__ ? <ProfileCard uid={session?.user.id || "demo"} /> : <div className="card muted">登入後可以設定大頭貼、暱稱、公開時顯示的名稱和體重。</div>}

        <h2 className="group">外觀</h2>
        <div className="card stack-sm">
          <div className="seg three" role="group" aria-label="外觀">
            {THEMES.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={theme === k} className={theme === k ? "on" : ""} onClick={() => pickTheme(k)}>{label}</button>
            ))}
          </div>
          <span className="muted small">「跟隨系統」會照手機的深色模式設定自動切換。這個設定只存在這支手機。</span>
        </div>

        <h2 className="group">資料</h2>
        <div className="card rows">
          <Row label="匯出備份" onClick={() => setExporting(!exporting)} />
          {exporting && (
            <div className="stack-sm pad-row">
              {files.length === 0 && <span className="muted small">還沒有紀錄可以匯出。</span>}
              {files.map((f) => (
                <button type="button" key={f.id || "default"} className="btn outline left" onClick={() => download(f)}>
                  匯出 {f.name}（{f.records.length} 筆）
                </button>
              ))}
            </div>
          )}
          <Row label="匯入備份" onClick={() => fileInput.current?.click()} />
          <Row label="清除資料" onClick={clearAll} danger />
        </div>
        <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onImport} />
        <span className="muted small">紀錄存在這支手機的瀏覽器。換手機或清除瀏覽資料前，請先匯出備份。iPhone 上 Safari 和主畫面的 App 是分開的，請固定用同一個入口。</span>
        {msg && <div className="hint" role="status">{msg}</div>}

        <h2 className="group">幫助</h2>
        <div className="card rows">
          <a className="row" href={AI_LINE_URL} target="_blank" rel="noopener noreferrer">
            <span className="row-label"><span className="line-badge" aria-hidden="true">LINE</span>AI 避震問答</span>
            <span className="chev" aria-hidden="true">›</span>
          </a>
          <Row label="常見問題" onClick={() => go({ tab: "settings", view: "faq" })} />
          {EMAIL && <Row label="意見回饋（寄信給我們）" href={`mailto:${EMAIL}?subject=${encodeURIComponent("Q彈日誌意見回饋")}`} />}
        </div>

        <span className="muted small">「AI 避震問答」會打開 LINE，加好友後直接問調避震的問題，由 AI 回答，答案僅供參考。</span>

        <h2 className="group">關於</h2>
        <div className="card rows">
          <Row label="隱私權政策" onClick={() => go({ tab: "settings", view: "privacy" })} />
          <Row label="服務條款" onClick={() => go({ tab: "settings", view: "terms" })} />
        </div>

        {session && (
          <>
            <h2 className="group">帳號</h2>
            <div className="card rows">
              <Row label="刪除帳號" onClick={deleteAccount} danger />
            </div>
            <span className="muted small">清除資料會刪掉手機和雲端上的車和紀錄，帳號保留；刪除帳號則連帳號和個人資料一起刪掉。兩個都無法復原。</span>
          </>
        )}
      </section>
    </>
  );
}
