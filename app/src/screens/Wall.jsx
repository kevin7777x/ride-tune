import React from "react";

// 設定牆要等登入和雲端資料（階段 3）才有內容，先放說明。
export default function Wall() {
  return (
    <>
      <header className="top">
        <div>
          <h1 className="brand">Q彈日誌</h1>
          <p className="sub">看看同車同避震的人怎麼調</p>
        </div>
      </header>
      <section className="pad">
        <div className="card stack">
          <strong>設定牆準備中</strong>
          <p className="muted">車友公開的設定會出現在這裡。現在可以先到「我的車庫」記錄自己的調校。</p>
        </div>
      </section>
    </>
  );
}
