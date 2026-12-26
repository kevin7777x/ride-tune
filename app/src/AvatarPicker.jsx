import React, { useEffect, useRef, useState } from "react";
import { useAvatar, renderCrop, saveAvatar, removeAvatar } from "./avatar.js";
import { askConfirm } from "./confirm.jsx";

const FRAME = 240;

export function Avatar({ url, name, size = 64 }) {
  return url
    ? <img className="avatar" src={url} alt="你的大頭貼" width={size} height={size} />
    : <span className="avatar empty" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">{(name || "Q").trim().slice(0, 1)}</span>;
}

// 選照片 → 拖曳、縮放決定範圍 → 儲存
function Cropper({ src, onCancel, onDone }) {
  const [img, setImg] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => {
      const k = FRAME / Math.min(i.width, i.height);
      setPos({ x: (FRAME - i.width * k) / 2, y: (FRAME - i.height * k) / 2 }); // 一開始置中
      setImg(i);
    };
    i.src = src;
  }, [src]);
  if (!img) return <span className="muted">正在讀取照片…</span>;

  const base = FRAME / Math.min(img.width, img.height); // 短邊剛好填滿圓框
  const scale = base * zoom;
  const w = img.width * scale, h = img.height * scale;
  const clamp = (p) => ({ x: Math.min(0, Math.max(FRAME - w, p.x)), y: Math.min(0, Math.max(FRAME - h, p.y)) });
  const at = clamp(pos);

  const down = (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); drag.current = { sx: e.clientX, sy: e.clientY, at }; };
  const move = (e) => { const d = drag.current; if (d) setPos(clamp({ x: d.at.x + e.clientX - d.sx, y: d.at.y + e.clientY - d.sy })); };
  const up = () => { if (drag.current) setPos(at); drag.current = null; };
  const zoomTo = (z) => {
    const c = FRAME / 2, k = z / zoom; // 以中心為準縮放
    setZoom(z);
    setPos({ x: c - (c - at.x) * k, y: c - (c - at.y) * k });
  };

  return (
    <div className="stack">
      <div className="crop" style={{ width: FRAME, height: FRAME }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <img src={src} alt="" draggable={false} style={{ width: w, height: h, transform: `translate(${at.x}px, ${at.y}px)` }} />
      </div>
      <span className="muted small">拖曳照片調整位置，用下面的滑桿放大縮小。</span>
      <label className="field">縮放
        <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => zoomTo(Number(e.target.value))} />
      </label>
      <div className="grid2">
        <button type="button" className="btn outline" onClick={onCancel}>取消</button>
        <button type="button" className="btn primary" onClick={() => onDone(renderCrop(img, { x: -at.x / scale, y: -at.y / scale, size: FRAME / scale }))}>使用這張</button>
      </div>
    </div>
  );
}

export default function AvatarPicker({ uid, name }) {
  const url = useAvatar(uid);
  const [src, setSrc] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  function pick(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return setMsg("請選一張照片。");
    setMsg("");
    setSrc(URL.createObjectURL(f));
  }
  async function done(blobPromise) {
    setBusy(true);
    try {
      await saveAvatar(uid, await blobPromise);
      setMsg("大頭貼已更新。");
      URL.revokeObjectURL(src);
      setSrc("");
    } catch (err) {
      setMsg("大頭貼沒有存成功：" + (err.message || "請再試一次。"));
    } finally { setBusy(false); }
  }
  async function remove() {
    const ok = await askConfirm({ title: "要移除大頭貼嗎？", message: "移除後會改回顯示暱稱的第一個字。", ok: "移除" });
    if (!ok) return;
    try { await removeAvatar(uid); setMsg("已移除大頭貼。"); } catch (err) { setMsg("沒有移除成功：" + err.message); }
  }

  if (src) return busy ? <span className="muted">正在上傳…</span> : <Cropper src={src} onCancel={() => setSrc("")} onDone={done} />;
  return (
    <div className="avatar-row">
      <Avatar url={url} name={name} size={72} />
      <div className="stack-sm">
        <button type="button" className="btn soft" onClick={() => input.current?.click()}>{url ? "換大頭貼" : "設定大頭貼"}</button>
        {url && <button type="button" className="linkbtn" onClick={remove}>移除大頭貼</button>}
        <span className="muted small">只有你自己看得到，設定牆上不會顯示。</span>
        {msg && <span className="muted small" role="status">{msg}</span>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  );
}
