import React, { useEffect, useState } from "react";

// 畫面內的確認視窗，取代瀏覽器的 confirm()（有些環境會擋掉 confirm）。
let show = null;
export function askConfirm(opts) {
  return new Promise((resolve) => (show ? show({ ...opts, resolve }) : resolve(false)));
}

export function ConfirmHost() {
  const [req, setReq] = useState(null);
  useEffect(() => {
    show = setReq;
    return () => (show = null);
  }, []);
  if (!req) return null;
  const done = (v) => {
    setReq(null);
    req.resolve(v);
  };
  return (
    <div className="dialog-back" role="presentation" onClick={() => done(false)}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={req.title} onClick={(e) => e.stopPropagation()}>
        <strong className="card-title">{req.title}</strong>
        {req.message && <p className="muted">{req.message}</p>}
        <div className="grid2">
          <button type="button" className="btn outline" onClick={() => done(false)}>{req.cancel || "取消"}</button>
          <button type="button" className={"btn " + (req.danger ? "danger" : "primary")} autoFocus onClick={() => done(true)}>{req.ok || "確定"}</button>
        </div>
      </div>
    </div>
  );
}
