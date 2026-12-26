// 本機資料：沿用舊版的 localStorage key 和格式，舊紀錄直接讀得到。
//   jet-fleet       車輛／避震檔案清單 [{ id, name, weight }]
//   jet-current     舊版目前選的檔案（新版只讀不靠它）
//   gjms-lab-v1<id> 每個檔案的紀錄陣列；預設車輛的 id 是空字串
const FLEET = "jet-fleet";
const recordKey = (id) => "gjms-lab-v1" + id;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const v = JSON.parse(raw);
    return Array.isArray(fallback) && !Array.isArray(v) ? fallback : v;
  } catch {
    return fallback;
  }
}

export function loadFleet() {
  return read(FLEET, []);
}

export function saveFleet(fleet) {
  localStorage.setItem(FLEET, JSON.stringify(fleet));
}

export function loadRecords(fileId) {
  return read(recordKey(fileId), []);
}

export function saveRecords(fileId, records) {
  localStorage.setItem(recordKey(fileId), JSON.stringify(records));
}

// 本機資料有改動時通知 App（登入時會排一次雲端同步）。
function changed() {
  window.dispatchEvent(new Event("qtan-changed"));
}

// 雲端同步用：記下已同步過、之後在這支手機刪掉的紀錄，下次同步時也從雲端刪掉。
const DELETED = "qtan-deleted";
export function loadDeleted() {
  return read(DELETED, []);
}
export function saveDeleted(list) {
  localStorage.setItem(DELETED, JSON.stringify(list));
}

// 在這支手機刪掉的車（檔案 id，預設車輛是 ""），下次同步時雲端也刪掉。
const DELETED_FILES = "qtan-deleted-files";
export function loadDeletedFiles() {
  return read(DELETED_FILES, []);
}
export function saveDeletedFiles(list) {
  localStorage.setItem(DELETED_FILES, JSON.stringify(list));
}

// 刪掉一台車（一個檔案）和它所有紀錄
export function deleteFile(fileId) {
  saveFleet(loadFleet().filter((f) => f.id !== fileId));
  localStorage.removeItem(recordKey(fileId));
  const cur = localStorage.getItem("jet-current");
  if (cur === fileId || cur === JSON.stringify(fileId)) localStorage.removeItem("jet-current");
  saveDeleted(loadDeleted().filter((d) => d.file !== fileId)); // 整台車都要刪，個別紀錄不用再記
  const files = loadDeletedFiles();
  if (!files.includes(fileId)) saveDeletedFiles([...files, fileId]);
  changed();
}

// 車庫要顯示的檔案：預設車輛只有在有紀錄、或還沒建任何車時才出現。
export function listFiles() {
  const fleet = loadFleet();
  const files = fleet.map((f) => ({ ...f, records: loadRecords(f.id) }));
  const def = loadRecords("");
  if (def.length || !fleet.length) files.unshift({ id: "", name: "預設車輛", weight: "—", records: def });
  return files;
}

export function addFile({ name, weight }) {
  const fleet = loadFleet();
  const file = { id: crypto.randomUUID(), name, weight: weight || "—" };
  saveFleet([...fleet, file]);
  changed();
  return file;
}

export function moveRecords(fromId, toId) {
  const from = loadRecords(fromId);
  const to = loadRecords(toId);
  const ids = new Set(to.map((r) => r.id));
  const now = Date.now();
  // 搬到新車後當成新紀錄，重新同步到新車
  saveRecords(toId, [...to, ...from.filter((r) => !ids.has(r.id)).map(({ syncedAt, ...r }) => ({ ...r, updatedAt: now }))]);
  saveRecords(fromId, []);
  const moved = from.filter((r) => r.syncedAt).map((r) => ({ file: fromId, id: r.id }));
  if (moved.length) saveDeleted([...loadDeleted(), ...moved]);
  changed();
}

export function upsertRecord(fileId, record) {
  const list = loadRecords(fileId);
  const stamped = { ...record, updatedAt: Date.now() };
  const i = list.findIndex((r) => r.id === record.id);
  if (i >= 0) list[i] = stamped;
  else list.push(stamped);
  saveRecords(fileId, list);
  changed();
}

export function deleteRecord(fileId, recordId) {
  // 被別筆當成「上一版」的紀錄，刪掉後那筆會指回基準。
  const list = loadRecords(fileId);
  const gone = list.find((r) => r.id === recordId);
  saveRecords(fileId, list.filter((r) => r.id !== recordId));
  if (gone?.syncedAt) saveDeleted([...loadDeleted(), { file: fileId, id: recordId }]);
  changed();
}

// 登出或刪除帳號時呼叫：拿掉同步標記，下次登入（可能是別的帳號）時
// 這支手機的紀錄會被當成新紀錄重新上傳，而不會被誤判成「別的裝置刪掉了」。
export function resetSyncMarks() {
  const ids = ["", ...loadFleet().map((f) => f.id)];
  for (const id of ids) {
    const list = loadRecords(id);
    if (list.some((r) => r.syncedAt)) saveRecords(id, list.map(({ syncedAt, ...r }) => r));
  }
  saveDeleted([]);
  saveDeletedFiles([]);
}

// 設定 › 清除這支手機的資料：只清 Q彈日誌 的車和紀錄，不動雲端
export function clearLocalData() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k === FLEET || k === "jet-current" || k === DELETED || k === DELETED_FILES || k.startsWith("gjms-lab-v1")) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
  changed();
}

export function exportFile(file) {
  return { schema: 1, garageId: file.id, profile: file.id ? { id: file.id, name: file.name, weight: file.weight } : undefined, records: loadRecords(file.id).map(({ syncedAt, updatedAt, ...r }) => r) };
}

// 匯入舊版或新版匯出的 JSON（schema 1）。同一台車就合併，新車就加進車庫。
export function importBackup(data) {
  const ok =
    data && data.schema === 1 && Array.isArray(data.records) &&
    data.records.every((r) => r && typeof r.id === "string" && r.id !== "base" && typeof r.title === "string" && Array.isArray(r.issues));
  if (!ok) throw new Error("這不是 Q彈日誌匯出的備份檔。");
  const id = data.garageId || "";
  const fleet = loadFleet();
  if (id && !fleet.some((f) => f.id === id)) {
    if (!data.profile || typeof data.profile.name !== "string") throw new Error("備份裡缺少車輛資料。");
    saveFleet([...fleet, { id, name: data.profile.name, weight: data.profile.weight ?? "—" }]);
  }
  const current = loadRecords(id);
  const ids = new Set(current.map((r) => r.id));
  const added = data.records.filter((r) => !ids.has(r.id));
  saveRecords(id, [...current, ...added.map(({ syncedAt, ...r }) => r)]);
  changed();
  return added.length;
}

export function newRecordFrom(src) {
  return {
    id: crypto.randomUUID(),
    title: src ? "沿用 · " + src.title : "第一次路感測試",
    date: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" }),
    parent: src ? src.id : "base",
    direction: src?.direction || "待確認",
    rebound: src?.rebound ?? "",
    compression: src?.compression ?? "",
    rl: src?.rl || "", rh: src?.rh || "", cl: src?.cl || "", ch: src?.ch || "",
    route: src?.route || "山路",
    conditions: src?.conditions || "",
    comfort: src?.comfort || "5",
    stability: src?.stability || "5",
    notes: "",
    status: "待測試",
    verdict: "持續觀察",
    issues: [],
  };
}
