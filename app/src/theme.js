// 外觀：淺色、深色、跟隨系統（預設）。存在這支手機。
const KEY = "qtan-theme";
const BAR = { light: "#0F5C49", dark: "#101917" };

export const THEMES = [["light", "淺色"], ["dark", "深色"], ["system", "跟隨系統"]];

export function getTheme() {
  const t = localStorage.getItem(KEY);
  return t === "light" || t === "dark" ? t : "system";
}

const dark = () => window.matchMedia?.("(prefers-color-scheme: dark)").matches;

export function applyTheme(t = getTheme()) {
  const root = document.documentElement;
  if (t === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", t);
  const shown = t === "system" ? (dark() ? "dark" : "light") : t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[shown]);
}

export function setTheme(t) {
  if (t === "system") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, t);
  applyTheme(t);
}

// 跟隨系統時，手機切換深淺色也要跟著換狀態列顏色
window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => applyTheme());
