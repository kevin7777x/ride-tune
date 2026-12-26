import React, { useState } from "react";
import { MODELS, PRODUCTS } from "../data.js";
import { askConfirm } from "../confirm.jsx";
import { addFile, loadFleet, loadRecords, moveRecords } from "../store.js";

const OTHER = "__other__";
const YEARS = [];
for (let y = new Date().getFullYear() + 1; y >= 2005; y--) YEARS.push(String(y));

export default function AddVehicle({ go }) {
  const [model, setModel] = useState(MODELS[0]);
  const [customModel, setCustomModel] = useState("");
  const [year, setYear] = useState("");
  const [nick, setNick] = useState("");
  const [pos, setPos] = useState("rear");
  const [brand, setBrand] = useState("GJMS");
  const [product, setProduct] = useState(PRODUCTS.GJMS.rear[0]);
  const [customProduct, setCustomProduct] = useState("");
  const [kg, setKg] = useState("70");

  const list = PRODUCTS[brand][pos];
  const pickBrandPos = (b, p) => {
    setBrand(b);
    setPos(p);
    setProduct(PRODUCTS[b][p][0] ?? OTHER);
  };

  const vehicle = model === OTHER ? customModel.trim() : model;
  const series = product === OTHER ? customProduct.trim() : product;
  const canSave = vehicle && series;

  async function save() {
    const name = [vehicle, year && year + " 年式", nick.trim(), brand, series, pos === "rear" ? "後避震" : "前叉"].filter(Boolean).join(" · ");
    const firstCar = loadFleet().length === 0;
    const defaults = loadRecords("");
    const file = addFile({ name, weight: kg });
    if (firstCar && defaults.length &&
        (await askConfirm({ title: `要把預設車輛的 ${defaults.length} 筆紀錄移到這台新車嗎？`, ok: "移到新車", cancel: "留在預設車輛" }))) {
      moveRecords("", file.id);
    }
    go({ tab: "garage", view: "records", fileId: file.id });
  }

  return (
    <>
      <header className="bar">
        <button type="button" className="back" onClick={() => go({ tab: "garage", view: "list" })}>‹ 取消</button>
        <strong>新增車輛</strong>
        <span className="bar-gap" />
      </header>
      <section className="pad stack">
        <div className="card stack">
          <label className="field">車款
            <select value={model} onChange={(e) => setModel(e.target.value)}>
              {MODELS.map((m) => <option key={m}>{m}</option>)}
              <option value={OTHER}>其他車款（自己輸入）</option>
            </select>
          </label>
          {model === OTHER && (
            <label className="field">車款名稱<input value={customModel} onChange={(e) => setCustomModel(e.target.value)} maxLength={60} placeholder="例如 Yamaha 勁戰八代" /></label>
          )}
          <label className="field">年式
            <select value={year} onChange={(e) => setYear(e.target.value)}>
              <option value="">不確定</option>
              {YEARS.map((y) => <option key={y}>{y}</option>)}
            </select>
          </label>
          <label className="field">暱稱（選填）<input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} placeholder="例如 通勤車" /></label>
        </div>
        <div className="card stack">
          <strong>這個避震檔案</strong>
          <div className="seg">
            <button type="button" aria-pressed={pos === "front"} className={pos === "front" ? "on" : ""} onClick={() => pickBrandPos(brand, "front")}>前叉</button>
            <button type="button" aria-pressed={pos === "rear"} className={pos === "rear" ? "on" : ""} onClick={() => pickBrandPos(brand, "rear")}>後避震</button>
          </div>
          <label className="field">品牌
            <select value={brand} onChange={(e) => pickBrandPos(e.target.value, pos)}>
              {Object.keys(PRODUCTS).map((b) => <option key={b}>{b}</option>)}
            </select>
          </label>
          <label className="field">型號
            <select value={product} onChange={(e) => setProduct(e.target.value)}>
              {list.map((p) => <option key={p}>{p}</option>)}
              <option value={OTHER}>其他型號（自己輸入）</option>
            </select>
          </label>
          {product === OTHER && (
            <label className="field">型號名稱<input value={customProduct} onChange={(e) => setCustomProduct(e.target.value)} maxLength={60} /></label>
          )}
          <label className="field">騎士體重（kg）<input inputMode="numeric" value={kg} onChange={(e) => setKg(e.target.value.replace(/[^\d.]/g, ""))} /></label>
        </div>
        <p className="muted small">另一邊的避震可以再新增一個檔案。請依年式和實際安裝的型號確認段數範圍。</p>
      </section>
      <footer className="dock">
        <button type="button" className="btn primary block" disabled={!canSave} onClick={save}>建立車輛</button>
      </footer>
    </>
  );
}
