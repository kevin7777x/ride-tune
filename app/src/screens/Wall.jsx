import React, { useEffect, useState } from "react";
import { supabase, signInWithLine } from "../auth.js";
import { hasSession } from "../syncStatus.js";
import { listFiles } from "../store.js";
import { PRODUCTS } from "../data.js";

const DIR = { from_soft: "從全軟往上算", from_hard: "從全硬往回算" };
const KG = [
  ["", "全部"], ["0-54", "54 kg 以下"], ["55-64", "55–64 kg"], ["65-74", "65–74 kg"], ["75-84", "75–84 kg"], ["85-999", "85 kg 以上"],
];
const susLabel = (s) => [s.sus_position === "front" ? "前" : "後", [s.sus_brand, s.sus_model].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
const band = (w) => (w == null ? "" : `${w}–${w + 4} kg`); // 資料庫只給 5 kg 區間的下限
const shortDate = (d) => (d ? d.slice(5).replace("-", "/") : "");

const DEMO = [
  { id: "d1", model_name: "Yamaha 勁戰六代", vehicle_year: 2022, sus_position: "rear", sus_brand: "GJMS", sus_model: "GT-S H/L", rebound: 8, compression: 6, rebound_low: "2 圈", rebound_high: "1 圈", compression_low: "3 圈", compression_high: "1 圈", conditions: "前 28 後 32 psi、單載", count_direction: "from_soft", tags: ["改善明顯"], verdict: "比前版更合適", notes: "過橋面接縫只彈一下就收住。壓側從 5 加到 6 之後，急煞點頭變少。", comfort: 8, stability: 8, route: null, weight_kg_at_time: 70, publisher: "騎士 #4821", ride_date: "2026-12-14" },
  { id: "d2", model_name: "SYM JET SL+ 158", vehicle_year: 2024, sus_position: "front", sus_brand: "GJMS", sus_model: "FS-X", rebound: 12, compression: 9, count_direction: "from_soft", tags: ["太跳"], verdict: "持續觀察", notes: "山路下坡連續彎還是有點浮。", comfort: 6, stability: 6, route: "山路", weight_kg_at_time: 65, publisher: "騎士 #0573", ride_date: "2026-12-20" },
  { id: "d3", model_name: "Kymco KRV 180", vehicle_year: 2023, sus_position: "rear", sus_brand: "鯊魚工廠", sus_model: "RS1", rebound: 5, compression: 4, count_direction: "from_hard", tags: ["支撐不足"], verdict: "差異不明顯", notes: "", comfort: 7, stability: 5, route: null, weight_kg_at_time: 80, publisher: "騎士 #2290", ride_date: "2026-12-22", is_test: true },
];

// 設定牆：大家公開的設定（不用登入也能看）
export default function Wall({ route, go }) {
  // 訪客看不到設定牆（柏哥 12/26 決定），要先用 LINE 登入
  if (!__PREVIEW__ && !hasSession()) return <SignInFirst />;
  return <WallList route={route} go={go} />;
}

function SignInFirst() {
  const [msg, setMsg] = useState("");
  const login = async () => {
    const { error } = await signInWithLine();
    if (error) setMsg("登入沒有成功：" + error.message);
  };
  return (
    <>
      <header className="top">
        <div>
          <h1 className="brand">Q彈日誌</h1>
          <p className="sub">看看同車同避震的人怎麼調</p>
        </div>
      </header>
      <section className="pad stack">
        <div className="card stack">
          <strong className="card-title">設定牆要登入才看得到</strong>
          <span className="muted">用 LINE 登入後，就能看車友公開的設定，也能把自己的設定公開。沒登入也可以在「我的車庫」記錄，紀錄存在這支手機。</span>
          <button type="button" className="btn line" onClick={login}>用 LINE 登入</button>
          <span className="muted small">登入即表示你同意服務條款和隱私權政策（在「設定」裡）。</span>
          {msg && <span className="muted small" role="status">{msg}</span>}
        </div>
      </section>
    </>
  );
}

const PAGE = 30;
const num = (r) => ({ ...r, weight_kg_at_time: r.weight_kg_at_time == null ? null : Number(r.weight_kg_at_time) });
const errText = (e) => (/fetch|network/i.test(e.message) ? "目前連不上網路，請稍後再試。" : e.message);
// 篩選條件留在記憶體，看完單筆按返回時還在
let saved = { model: "", sus: "", kg: "" };

// 預覽頁連不到資料庫，用示範資料模擬伺服器端篩選
function demoQuery(args) {
  const rows = DEMO.filter((r) =>
    (!args.p_model_name || r.model_name === args.p_model_name) &&
    (!args.p_position || r.sus_position === args.p_position) &&
    (!args.p_sus || [r.sus_brand, r.sus_model].filter(Boolean).join(" ") === args.p_sus) &&
    (args.p_kg_min == null || (r.weight_kg_at_time ?? -1) >= args.p_kg_min) &&
    (args.p_kg_max == null || (r.weight_kg_at_time ?? 999) <= args.p_kg_max) &&
    (!args.p_id || r.id === args.p_id));
  return Promise.resolve({ data: rows.slice(args.p_offset || 0, (args.p_offset || 0) + (args.p_limit || PAGE)), error: null });
}
const query = (args) => (__PREVIEW__ ? demoQuery(args) : supabase.rpc("public_setups", args));
const facetsQuery = () => __PREVIEW__
  ? Promise.resolve({ data: DEMO.map((r) => ({ model_name: r.model_name, sus_position: r.sus_position, sus: [r.sus_brand, r.sus_model].filter(Boolean).join(" "), n: 1 })), error: null })
  : supabase.rpc("public_setup_facets");

function WallList({ route, go }) {
  if (route.view === "setup") return <SetupLoader id={route.id} go={go} />;
  return <WallFeed go={go} />;
}

function SetupLoader({ id, go }) {
  const [s, setS] = useState(undefined);
  const [error, setError] = useState("");
  useEffect(() => {
    query({ p_id: id, p_limit: 1 }).then(({ data, error }) => (error ? setError(errText(error)) : setS(data?.[0] ? num(data[0]) : null)));
  }, [id]);
  if (s) return <Setup s={s} go={go} />;
  return (
    <section className="pad">
      <button type="button" className="back" onClick={() => go({ tab: "wall", view: "list" })}>‹ 設定牆</button>
      <p className="muted">{error ? "載入不了：" + error : s === null ? "這筆設定已經不公開了。" : "載入中…"}</p>
    </section>
  );
}

function WallFeed({ go }) {
  const [rows, setRows] = useState(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [facets, setFacets] = useState([]);
  const [f, setF] = useState(saved);
  const setFilter = (k, v) => setF((x) => (saved = k === "model" ? { ...x, model: v, sus: "" } : { ...x, [k]: v }));

  useEffect(() => {
    facetsQuery().then(({ data }) => setFacets(data || []));
  }, []);

  const args = (offset) => {
    const a = { p_limit: PAGE, p_offset: offset };
    if (f.model) a.p_model_name = f.model;
    if (f.sus) {
      const [pos, name] = f.sus.split("|");
      a.p_position = pos;
      if (name) a.p_sus = name;
    }
    if (f.kg) {
      const [lo, hi] = f.kg.split("-").map(Number);
      a.p_kg_min = lo;
      a.p_kg_max = hi;
    }
    return a;
  };
  const load = (offset) => {
    setBusy(true);
    return query(args(offset)).then(({ data, error }) => {
      setBusy(false);
      if (error) return setError(errText(error));
      setError("");
      const page = (data || []).map(num);
      setRows((old) => (offset ? [...(old || []), ...page] : page));
      setMore(page.length === PAGE);
    });
  };
  useEffect(() => {
    load(0);
  }, [f.model, f.sus, f.kg]);

  const total = facets.reduce((n, x) => n + Number(x.n), 0);
  const models = [...new Set(facets.map((x) => x.model_name).filter(Boolean))];
  // 避震選單：列出型錄裡所有廠牌和型號（依廠牌、前叉／後避震分組），型錄外的放「其他」
  const susGroups = [];
  const inCatalog = new Set();
  for (const [brand, byPos] of Object.entries(PRODUCTS)) {
    for (const [pos, label] of [["front", "前叉"], ["rear", "後避震"]]) {
      const items = (byPos[pos] || []).map((m) => { inCatalog.add(pos + "|" + brand + " " + m); return [pos + "|" + brand + " " + m, m]; });
      if (items.length) susGroups.push([brand + " · " + label, items]);
    }
  }
  const others = [...new Map(facets.filter((x) => !inCatalog.has(x.sus_position + "|" + x.sus))
    .map((x) => [x.sus_position + "|" + x.sus, (x.sus_position === "front" ? "前 · " : "後 · ") + (x.sus || "未填型號")])).entries()];
  if (others.length) susGroups.push(["其他", others]);

  return (
    <>
      <header className="top">
        <div>
          <h1 className="brand">Q彈日誌</h1>
          <p className="sub">看看同車同避震的人怎麼調</p>
        </div>
      </header>
      <section className="pad stack">
        <div className="filters">
          <label className="filter"><span>車款</span>
            <select value={f.model} onChange={(e) => setFilter("model", e.target.value)}>
              <option value="">全部車款</option>
              {models.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="filter"><span>避震</span>
            <select value={f.sus} onChange={(e) => setFilter("sus", e.target.value)}>
              <option value="">全部避震</option>
              {susGroups.map(([g, items]) => (
                <optgroup key={g} label={g}>
                  {items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="filter"><span>體重</span>
            <select value={f.kg} onChange={(e) => setFilter("kg", e.target.value)}>
              {KG.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
        {error && <div className="hint" role="status">設定牆載入不了：{error}</div>}
        {!rows && !error && <p className="muted">載入中…</p>}
        {rows && total > 0 && <span className="muted small">共 {total} 組公開設定 · 最新的在前面</span>}
        {rows && total === 0 && rows.length === 0 && (
          <div className="card stack-sm">
            <strong>還沒有人公開設定</strong>
            <span className="muted">在紀錄表單勾選「試騎後公開到設定牆」，你的設定就會出現在這裡，以匿名代號顯示。</span>
          </div>
        )}
        {rows && total > 0 && rows.length === 0 && <div className="card muted">沒有符合條件的設定，換個車款、避震或體重看看。</div>}
        {(rows || []).map((s) => (
          <button type="button" key={s.id} className="card stack-sm left-card" onClick={() => go({ tab: "wall", view: "setup", id: s.id })}>
            <span className="row-between">
              <span className="card-title">{s.model_name} · {susLabel(s)}</span>
              {s.weight_kg_at_time != null && <span className="num muted">{band(s.weight_kg_at_time)}</span>}
            </span>
            {s.is_test && <span className="tags"><span className="tag test">測試資料</span></span>}
            <span className="num">伸 <b className="big">{s.rebound ?? "—"}</b>　壓 <b className="big">{s.compression ?? "—"}</b>　<span className="muted small">段{DIR[s.count_direction] ? "，" + DIR[s.count_direction] : ""}</span></span>
            {s.tags?.length > 0 && <span className="tags">{s.tags.map((t) => <span key={t} className="tag">{t}</span>)}</span>}
            {(s.verdict || s.notes) && <span className="clip2"><b>{s.verdict}</b>{s.notes ? "　" + s.notes : ""}</span>}
            <span className="muted small">{s.publisher} · {shortDate(s.ride_date)} · 點開看高低速、條件</span>
          </button>
        ))}
        {more && <button type="button" className="btn outline" disabled={busy} onClick={() => load(rows.length)}>{busy ? "載入中…" : "載入更多"}</button>}
      </section>
    </>
  );
}

function Setup({ s, go }) {
  const [picking, setPicking] = useState(false);
  const files = listFiles();
  const prefill = {
    id: "wall-" + s.id,
    title: s.title,
    publisher: s.publisher,
    direction: s.count_direction === "from_soft" ? "從全軟往上計算" : s.count_direction === "from_hard" ? "從全硬往回計算" : "待確認",
    rebound: s.rebound == null ? "" : String(s.rebound),
    compression: s.compression == null ? "" : String(s.compression),
    rl: s.rebound_low || "", rh: s.rebound_high || "", cl: s.compression_low || "", ch: s.compression_high || "",
    conditions: s.conditions || "",
  };
  const use = (fileId) => go({ tab: "garage", view: "form", fileId, prefill });
  const rows = [
    ["伸側 低速 / 高速", `${s.rebound_low || "—"} / ${s.rebound_high || "—"}`],
    ["壓側 低速 / 高速", `${s.compression_low || "—"} / ${s.compression_high || "—"}`],
    ["條件", s.conditions || "—"],
  ];
  return (
    <>
      <header className="bar">
        <button type="button" className="back" onClick={() => go({ tab: "wall", view: "list" })}>‹ 設定牆</button>
      </header>
      <section className="pad stack">
        <div className="stack-sm">
          <h1 className="title">{s.model_name}{s.vehicle_year ? ` ${s.vehicle_year} 年式` : ""} · {s.sus_position === "front" ? "前叉" : "後避震"}</h1>
          <span className="muted">{[s.sus_brand, s.sus_model].filter(Boolean).join(" ") || "避震型號未填"}</span>
          <span className="muted small">{s.publisher}{s.weight_kg_at_time != null ? ` · 當時體重 ${band(s.weight_kg_at_time)}` : ""} · {shortDate(s.ride_date)}</span>
        </div>
        {s.is_test && <div className="note-amber">這是測試用的模擬資料，不是真的騎過的設定，請不要照著調。</div>}
        <div className="grid2">
          <div className="card big-num"><span className="muted small">伸側</span><span className="num">{s.rebound ?? "—"}<small> 段</small></span></div>
          <div className="card big-num"><span className="muted small">壓側</span><span className="num">{s.compression ?? "—"}<small> 段</small></span></div>
        </div>
        {DIR[s.count_direction] && <span className="muted small">段數{DIR[s.count_direction]}</span>}
        <div className="card stack-sm">
          {rows.map(([l, v]) => <span key={l} className="row-between"><span className="muted small">{l}</span><b>{v}</b></span>)}
        </div>
        <div className="card stack-sm">
          {s.tags?.length > 0 && <span className="tags">{s.tags.map((t) => <span key={t} className="tag">{t}</span>)}</span>}
          {s.verdict && <strong>{s.verdict}</strong>}
          {s.notes && <p className="note-text">{s.notes}</p>}
          <span className="muted small">舒適 {s.comfort ?? "—"} / 10 · 穩定 {s.stability ?? "—"} / 10 · {s.route ? "測試路線：" + s.route : "測試路線未公開"}</span>
        </div>
        <p className="muted small">設定僅供參考，調整前請確認原廠規格或請技師協助。</p>
      </section>
      <footer className="dock stack-sm">
        {picking && (files.length ? files.map((f) => (
          <button type="button" key={f.id || "default"} className="btn outline left" onClick={() => use(f.id)}>沿用到 {f.name}</button>
        )) : <span className="muted small">你的車庫還沒有車，先到「我的車庫」新增一台。</span>)}
        <button type="button" className="btn primary block" disabled={s.is_test} onClick={() => (files.length === 1 ? use(files[0].id) : setPicking(!picking))}>
          {s.is_test ? "測試資料不能沿用" : picking ? "取消" : "沿用到我的車"}
        </button>
      </footer>
    </>
  );
}
