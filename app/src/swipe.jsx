import React, { useRef, useState } from "react";

// 左滑露出「刪除」按鈕。只處理水平滑動，上下捲動不受影響。
const OPEN = -96;
export function SwipeToDelete({ onDelete, disabled, children }) {
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef(null);

  const down = (e) => {
    if (disabled || e.pointerType === "mouse") return;
    start.current = { x: e.clientX, y: e.clientY, base: x, moved: false };
  };
  const move = (e) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.moved && Math.abs(dy) > Math.abs(dx)) return (start.current = null); // 是在上下捲動
    if (!s.moved && Math.abs(dx) > 6) { s.moved = true; setDragging(true); }
    if (s.moved) setX(Math.max(OPEN, Math.min(0, s.base + dx)));
  };
  const up = () => {
    if (!start.current) return;
    start.current = null;
    setDragging(false);
    setX((v) => (v < OPEN / 2 ? OPEN : 0));
  };

  return (
    <div className="swipe">
      <button type="button" className="swipe-delete" tabIndex={x === OPEN ? 0 : -1} aria-hidden={x !== OPEN}
        style={{ visibility: x === 0 && !dragging ? "hidden" : "visible" }}
        onClick={() => { setX(0); onDelete(); }}>刪除</button>
      <div className={"swipe-front" + (dragging ? " dragging" : "")} style={{ transform: `translateX(${x}px)` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onClickCapture={(e) => { if (x !== 0) { e.stopPropagation(); e.preventDefault(); setX(0); } }}>
        {children}
      </div>
    </div>
  );
}
