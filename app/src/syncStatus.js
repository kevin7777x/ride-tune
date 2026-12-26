// 同步狀態與排程。這個檔案不載入登入模組，沒登入的人不會下載它。
const SB_KEY = "sb-sncskimyubizpblsqnxa-auth-token";
let status = { state: "idle" };
let timer = null;
let running = false;
let again = false;
let started = false;

function set(next) {
  status = next;
  window.dispatchEvent(new CustomEvent("qtan-sync-status", { detail: status }));
}
export const getSyncStatus = () => status;

export function hasSession() {
  try {
    return !!localStorage.getItem(SB_KEY);
  } catch {
    return false;
  }
}

export async function syncNow() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  set({ state: "syncing", at: status.at });
  try {
    const { syncAll } = await import("./sync.js");
    const changed = await syncAll();
    set({ state: "ok", at: Date.now() });
    if (changed) window.dispatchEvent(new Event("qtan-synced"));
  } catch (e) {
    const offline = !navigator.onLine || /fetch|network/i.test(e?.message || "");
    set({ state: "error", at: status.at, message: offline ? "目前連不上網路" : e?.message || String(e) });
  } finally {
    running = false;
    if (again) {
      again = false;
      schedule(500);
    }
  }
}

export function schedule(ms = 1500) {
  if (!hasSession()) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}

// App 啟動時呼叫一次：有登入就同步，之後本機一有改動就排同步。
export function startSync() {
  if (started) return;
  started = true;
  window.addEventListener("qtan-changed", () => schedule());
  window.addEventListener("online", () => schedule(0));
  const loginReturn = new URLSearchParams(location.search).has("code");
  if (hasSession() || loginReturn) {
    import("./auth.js").then(({ supabase }) => {
      supabase.auth.onAuthStateChange((event, session) => {
        if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) setTimeout(syncNow, 0);
        if (event === "SIGNED_OUT") set({ state: "idle" });
      });
    });
  }
}
