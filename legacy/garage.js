const el = (x) => document.getElementById(x);
const recordKey = (id) => "gjms-lab-v1" + id;
let fleet = [], fleetRaw, profile;
try {
  fleetRaw = localStorage.getItem("jet-fleet");
  const saved = JSON.parse(fleetRaw ?? "[]");
  const current = localStorage.getItem("jet-current");
  profile = saved.find((x) => x.id === current);
  fleet = saved;
} catch {
  fleetRaw = undefined;
  alert("無法讀取車庫，請檢查瀏覽器儲存設定。");
}
const gid = profile?.id || "";

function updateGarage() {
  const menu = el("garage");
  menu.replaceChildren();
  for (const { id, name } of [{ id: "", name: "預設車輛" }, ...fleet]) {
    let count = "無法讀取";
    try {
      const rows = JSON.parse(localStorage.getItem(recordKey(id)) ?? "[]");
      if (Array.isArray(rows)) count = rows.length + " 筆";
    } catch {}
    menu.add(new Option(name + "（" + count + "）", id));
  }
  menu.value = gid;
}
updateGarage();

async function requestPersistence() {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // 瀏覽器可拒絕要求，仍可使用一般本機儲存。
  }
}
requestPersistence();

function switchVehicle(id, vehicle, imported) {
  el("garage").value = gid;
  if (id === gid || !confirmDiscard()) return;

  // localStorage 沒有跨 key 交易，保留舊值供寫入失敗時復原。
  const writes = [];
  function write(key, before, value) {
    if (localStorage.getItem(key) !== before) throw Error();
    localStorage.setItem(key, value);
    writes.push({ key, before, value });
    if (localStorage.getItem(key) !== value) throw Error();
  }
  try {
    if (localStorage.getItem("jet-fleet") !== fleetRaw) throw Error();
    const current = localStorage.getItem("jet-current");
    let move = false;
    if (vehicle) {
      if (!fleet.length && !imported && localStorage.getItem(recordKey("")) !== recordsRaw)
        throw Error();
      if (localStorage.getItem(recordKey(id)) !== null ||
          fleet.some((x) => x.id === id)) throw Error();
      if (!imported && !fleet.length && records.length) {
        move = confirm(
          "要將預設車輛的 " + records.length + " 筆紀錄移到新車嗎？\n確定：移到新車。取消：建立新車，紀錄留在預設車輛。",
        );
      }
      if (move || imported)
        write(recordKey(id), null, move ? recordsRaw : JSON.stringify(imported));
      write("jet-fleet", fleetRaw, JSON.stringify([...fleet, vehicle]));
    }
    write("jet-current", current, id);
    if (move) {
      if (writes.some(({ key, value }) => localStorage.getItem(key) !== value))
        throw Error();
      write(recordKey(""), recordsRaw, "[]");
    }
  } catch {
    try {
      for (const { key, before, value } of writes.reverse()) {
        if (localStorage.getItem(key) !== value) break;
        if (before === null) localStorage.removeItem(key);
        else localStorage.setItem(key, before);
      }
    } catch {}
    return alert("無法完成車輛切換。請先備份並檢查儲存空間與車庫資料。");
  }
  location.reload();
}
el("garage").onchange = (e) => switchVehicle(e.target.value);
// 年式下拉選單：新的在前，最舊到 2005，另有「不確定」。
for (let y = new Date().getFullYear() + 1; y >= 2005; y--)
  el("year").add(new Option(String(y), String(y)));
const models =
  "SYM JET SL 125|SYM JET SL+ 158|SYM JET SR|SYM JET S|SYM DRG 158|SYM DRG 二代|SYM MMBCU|SYM FIDDLE|SYM 迪爵|SYM CLBCU|SYM 活力|Yamaha 勁戰一代|Yamaha 勁戰二代|Yamaha 勁戰三代|Yamaha 勁戰四代|Yamaha 勁戰五代|Yamaha 勁戰六代|Yamaha 勁戰七代|Yamaha BWS X|Yamaha BWS R|Yamaha 水冷 BWS|Yamaha FORCE 155|Yamaha FORCE 2.0|Yamaha SMAX|Yamaha AUGUR|Yamaha NMAX|Yamaha XMAX|Yamaha MT-15|Yamaha R15|KYMCO 雷霆 S|KYMCO 雷霆王|KYMCO Racing 150|KYMCO KRV|KYMCO RTS R 165|KYMCO VJR|KYMCO GP 125|KYMCO AK 550|PGO TIGRA|PGO TIGRA 200|PGO BON|Honda MSX 125|Honda Monkey 125|Honda PCX|Suzuki Swish|Suzuki SUI".split(
    "|",
  );
const products = [
  [
    [
      "FF2",
      "FF2+",
      "FF3",
      "TCD-2000",
      "TCD-2000+",
      "TCD-2000 PRO",
      "TCD-2000+ PRO",
      "FS-X",
      "VX PRO",
      "VX2",
    ],
    [
      "GT-S H/L",
      "GT H/L",
      "GX",
      "GX-T",
      "EX",
      "IX",
      "IX-α",
      "GP6-RT H/L",
      "GP6-RT",
      "GP5-RT H/L",
      "GP5-RT",
      "GP5",
      "GP5-S H/L",
      "GP5-RT X",
      "GP5 X",
      "GP3",
      "GP2",
      "VP2",
    ],
    [
      "前避震器阻尼套件組 · R3 (可調) #65",
      "前避震器阻尼套件組 · MSX (不可調) #64",
      "前避震器阻尼套件組 · MSX (可調) #63",
      "前避震器阻尼套件組 · DIY包 #62",
      "後避震器配件",
      "前避震器配件 · 奶瓶 #73",
      "前避震器配件 · 可調上頂蓋 #72",
      "卡鉗座",
      "車台支架",
      "引擎吊架 · RS #71",
      "引擎吊架 · 引擎托桿 #70",
      "搖臂(排骨) · 勁戰(1-3代) #77",
      "搖臂(排骨) · 勁戰(4代, 5代) #78",
      "搖臂(排骨) · S-MAX/FORCE #80",
      "搖臂(排骨) · S-MAX ABS #81",
      "搖臂(排骨) · BWS´R #82",
      "搖臂(排骨) · BWS´X #79",
      "碼表線支架 · 碼表線支架 #74",
      "機油尺 · KYMCO (無柄) #76",
      "機油尺 · KYMCO (有柄) #75",
      "機油尺 · YAMAHA (無柄) #69",
      "機油尺 · YAMAHA (有柄) #68",
      "機油尺 · RS (無柄) #67",
      "機油尺 · RS (有柄) #66",
      "風扇蓋",
      "煞車拉桿",
      "轉接卡鉗座",
      "固定碟盤",
      "浮動碟盤 · RS Ø200 #61",
      "浮動碟盤 · RS Ø200 #60",
      "浮動碟盤 · JR Ø200 #59",
      "浮動碟盤 · JR Ø200 #58",
      "浮動碟盤 · 勁戰 Ø220 #57",
      "浮動碟盤 · GSR Ø220 #56",
      "浮動碟盤 · Jet Power Ø220 #55",
      "浮動碟盤 · GTR AERO Ø220 #54",
      "浮動碟盤 · GTR Ø220 #53",
      "浮動碟盤 · 雷霆  Ø260 #52",
      "浮動碟盤 · 雷霆  Ø260 #51",
      "浮動碟盤 · 雷霆 Ø240 #50",
      "浮動碟盤 · FIGHTER Ø260 #49",
      "浮動碟盤 · 勁戰 Ø260 #48",
      "浮動碟盤 · 勁戰 Ø260 #47",
      "浮動碟盤 · 勁戰 Ø245 #46",
    ],
  ],
  [
    [
      "DT35 機械式＋輪框",
      "DT35 電子式＋輪框",
      "DT35",
      "UL33",
      "UT33（12/20芯）",
      "UT33 20芯＋輪框",
      "T35",
      "T35-TD",
      "T35-TD＋輪框",
      "XT35",
      "L35",
      "XL35",
      "X2-FSP",
      "X2-FGTS",
      "X2-FGT3",
    ],
    [
      "X2-DRG",
      "X2-RSP",
      "X2-RGTS",
      "New K1（單槍）",
      "New K1",
      "X2-RT（單槍）",
      "X2-RT",
      "X2-ST（單槍）",
      "X2-ST",
    ],
    [],
    [
      "X2-CB650",
      "X2-DSF",
      "X2-DSR",
      "X2-TL",
      "X2-R15V3",
      "X2-DT",
      "X2-KRV",
      "X2-LT",
      "X2-ADV160",
      "K1S-DRG/MMBCU",
      "X2-SMAX",
      "DL35-TD",
    ],
  ],
  [
    [
      "MD-F2 經典競技前叉",
      "MD-FD 前叉 (已停產)",
      "UF-1 雙調倒叉",
      "UF-2 外牽氣瓶前倒叉",
      "UF-2B 重裝倒叉",
      "UF-6 外掛前倒叉",
      "F-3 前避震",
      "UF-G 電車專用前倒叉",
      "UF-G2 電車二代前倒叉",
      "Vespa FV-1 專用前懸吊",
      "Vespa FV-2 獨立副氣瓶前懸吊",
      "AK-550 雙缸大羊倒叉",
      "R6 仿賽重車前倒叉",
      "Ryker 900 三輪重機前避震",
      "T-MAX 530/560 旗艦倒叉",
      "UF-5 重型跑旅倒叉",
    ],
    [
      "DR-1 DDS 旗艦雙向阻尼後避震",
      "DR-1-V Vespa 專用後避震",
      "DRG / MMBCU 中置後單槍",
      "GOGORO 2 / SuperSport 後避震",
      "GR-2 電車電控後避震",
      "KRV 180 PTM 中置避震器",
      "MS-6 無氣瓶可調後避震",
      "MS-6-V Vespa 專用後避震",
      "MS-7 直立副氣瓶後避震",
      "MS-9 頂級後避震器",
      "MSX-125 輕檔中置避震",
      "R-02 經典後避震",
      "RS / CUXI 單槍輕量避震",
      "S-MAX 155 中置避震",
      "Tigra 200 水平多連桿避震",
      "AK-550 水平側置後單槍",
      "C650GT 德系跑旅中置避震",
      "CB650F / CBR650R 後單槍",
      "GSX-S 750 多連桿後避震",
      "Maxsym TL500 六連桿後避震",
      "MT-07 扭力大師後避震",
      "MT-09 三缸旗艦後避震",
      "Ninja Z900 / Z1000 後單槍",
      "R3 / MT-03 統規賽事後避震",
      "R6 賽道競技後避震",
      "Ryker 900 後單槍避震",
      "T-MAX 530 (非2017版) 後避震",
      "T-MAX 530 (2017版) 新連桿後避震",
      "Honda X-ADV 750 跨界後避震",
    ],
    [
      "AK-550 CNC 輕量化三角台",
      "R-3 CNC 輕量化三角台",
      "R-6 賽道版競技三角台",
      "R-6 分離式賽車把手",
      "T-MAX 530/560 CNC 三角台組",
      "MSP 伸側/預載專用三爪調整工具",
      "MSP 阻尼多功能微調筆",
    ],
  ],
];
el("bike").onsubmit = (e) => {
  e.preventDefault();
  let id = crypto.randomUUID(),
    name = ["vehicle", "year", "nick", "maker", "series", "pos"]
      .map((k) => (k === "year" && el(k).value ? el(k).value + " 年式" : el(k).value.trim()))
      .filter(Boolean)
      .join(" · ");
  switchVehicle(id, { name, id, weight: el("kg").value || "—" });
};

function showCatalog() {
  const out = el("catalog"),
    q = el("query").value.trim().toLowerCase();
  out.replaceChildren();
  products.forEach((groups, b) =>
    groups.forEach((items, i) => {
      const label =
          ["GJMS", "鯊魚工廠", "MSP"][b] +
          " · " +
          ["前叉與套組", "後避震", "配件與其他分類", "說明書收錄"][i],
        list = items.filter((x) => (label + x).toLowerCase().includes(q));
      if (!list.length) return;
      const h = document.createElement("h3"),
        box = document.createElement("div");
      h.textContent = label + "（" + list.length + "）";
      box.className = "chips";
      out.append(h, box);
      for (const name of list) {
        let item = document.createElement(i === 2 ? "span" : "button");
        item.textContent = name;
        if (i === 2) item.className = "note";
        else
          item.onclick = () => {
            el("addbike").open = true;
            el("maker").selectedIndex = b;
            el("pos").selectedIndex =
              i === 3 ? (/DSF|DL35/.test(name) ? 0 : 1) : i;
            updateProductMenu(true);
            el("series").value = name;
            if (i !== 3) el("pick").value = name;
            el("vehicle").focus();
          };
        box.append(item);
      }
    }),
  );
  if (!out.childElementCount)
    out.textContent = "沒有符合的品項，可自行輸入型號。";
}
el("query").oninput = showCatalog;
showCatalog();
function fillMenu(menu, items, label) {
  menu.replaceChildren(
    new Option(`請選擇${label}（${items.length} 款）`, ""),
    ...items.map((item) => new Option(item, item)),
    new Option("其他" + (label === "車款" ? "車款" : "型號"), ""),
  );
}
const vehicleMenu = document.createElement("select");
vehicleMenu.id = "vehicleMenu";
fillMenu(vehicleMenu, models, "車款");
el("vehicle").before(vehicleMenu);
vehicleMenu.onchange = () => {
  el("vehicle").value = vehicleMenu.value;
};

function updateProductMenu(fromCatalog = false) {
  const list = products[el("maker").selectedIndex][el("pos").selectedIndex];
  const menu = el("pick");
  // 舊版只在初始化與點選目錄時更新自訂輸入的建議清單。
  if (fromCatalog || !el("parts").childElementCount) {
    el("parts").replaceChildren(...list.map((item) => new Option(item, item)));
  }
  if (fromCatalog) {
    menu.replaceChildren(
      new Option("選擇型號或在下方自訂", ""),
      ...list.map((item) => new Option(item, item)),
    );
  } else {
    fillMenu(menu, list, "避震型號");
  }
  el("series").value = "";
}
el("maker").onchange = el("pos").onchange = () => updateProductMenu();
el("pick").onchange = () => {
  el("series").value = el("pick").value;
};
updateProductMenu();
// Q彈日誌 車庫 UI 更新
(() => {
  const bike = document.getElementById("addbike");
  const catalog = document.getElementById("query").closest("details");

  // 交換順序
  bike.before(catalog);
  catalog.before(bike);

  // 修改名稱
  catalog.querySelector("summary").textContent = "前叉 後避震";

  const style = document.createElement("style");

  style.textContent = `
    .garage-dropdown {
      margin-top: 12px !important;
    }

    .garage-dropdown > summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      min-height: 46px;
      padding: 10px 12px;
      margin: 0 !important;
      background: #fafcfb;
      border: 1px solid #d9e2dd;
      border-radius: 7px;
      color: #203a30 !important;
      font-size: 16px;
      font-weight: 400;
      cursor: pointer;
      list-style: none;
    }

    .garage-dropdown > summary::-webkit-details-marker {
      display: none;
    }

    .garage-dropdown > summary::after {
      content: '';
      width: 7px;
      height: 7px;
      border-right: 2px solid #52665d;
      border-bottom: 2px solid #52665d;
      transform: rotate(45deg);
      transition: transform .2s;
      margin-right: 4px;
    }

    .garage-dropdown[open] > summary::after {
      transform: rotate(225deg);
    }

    .garage-dropdown[open] > summary {
      border-color: #17765e;
    }
  `;

  document.head.appendChild(style);

  bike.classList.add("garage-dropdown");
  catalog.classList.add("garage-dropdown");
})();
