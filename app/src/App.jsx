import React, { Suspense, lazy, useEffect, useState } from "react";
import { startSync } from "./syncStatus.js";
import Garage from "./screens/Garage.jsx";
import AddVehicle from "./screens/AddVehicle.jsx";
import Records from "./screens/Records.jsx";
import RecordForm from "./screens/RecordForm.jsx";
const Wall = lazy(() => import("./screens/Wall.jsx"));
const Legal = lazy(() => import("./screens/Legal.jsx"));
const Settings = lazy(() => import("./screens/Settings.jsx"));
const Profile = lazy(() => import("./screens/Profile.jsx"));
import { ConfirmHost } from "./confirm.jsx";
import { WallIcon, GarageIcon, PersonIcon, GearIcon } from "./icons.jsx";

// 簡單的畫面切換，不用路由套件：tab 是底部分頁，view 是分頁裡的畫面。
export default function App() {
  const [route, setRoute] = useState({ tab: "garage", view: "list" });
  // 雲端帶來新內容時重畫畫面（正在填的表單不重畫，免得打到一半被清掉）
  const [version, setVersion] = useState(0);
  useEffect(() => {
    startSync();
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener("qtan-synced", bump);
    return () => window.removeEventListener("qtan-synced", bump);
  }, []);
  const go = (next) => {
    setRoute(next);
    window.scrollTo(0, 0);
  };

  let screen;
  if (route.tab === "wall") screen = <Suspense fallback={<p className="pad muted">載入中…</p>}><Wall route={route} go={go} /></Suspense>;
  else if (route.tab === "profile") screen = <Suspense fallback={<p className="pad muted">載入中…</p>}><Profile go={go} /></Suspense>;
  else if (route.tab === "settings") screen = <Suspense fallback={<p className="pad muted">載入中…</p>}>{route.view === "privacy" || route.view === "terms" || route.view === "faq" ? <Legal kind={route.view} go={go} /> : <Settings go={go} />}</Suspense>;
  else if (route.view === "add") screen = <AddVehicle go={go} />;
  else if (route.view === "records") screen = <Records fileId={route.fileId} go={go} />;
  else if (route.view === "form")
    screen = <RecordForm fileId={route.fileId} recordId={route.recordId} fromId={route.fromId} prefill={route.prefill} go={go} />;
  else screen = <Garage go={go} />;

  const showNav = !(route.tab === "garage" && (route.view === "form" || route.view === "add")) && !(route.tab === "wall" && route.view === "setup");
  const tab = (id, label, Icon) => (
    <button type="button" className={"nav-item" + (route.tab === id ? " on" : "")} onClick={() => go({ tab: id, view: "list" })}>
      <Icon />
      {label}
    </button>
  );

  return (
    <div className="app">
      <main className="screen" key={route.view === "form" || route.view === "add" ? "editing" : version}>{screen}</main>
      <ConfirmHost />
      {showNav && (
        <nav className="nav" aria-label="主要分頁">
          {tab("wall", "設定牆", WallIcon)}
          {tab("garage", "我的車庫", GarageIcon)}
          {tab("profile", "個人", PersonIcon)}
          {tab("settings", "設定", GearIcon)}
        </nav>
      )}
    </div>
  );
}
