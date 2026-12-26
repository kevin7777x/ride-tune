// 把 app/dist 的 build 結果放到 repo 根目錄（GitHub Pages 從 main 根目錄提供）。
// 只動 build 產生的檔案：先刪掉上一次的 assets/ 和 workbox-*.js，再複製新的。
import { cpSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const root = new URL("../../", import.meta.url).pathname;

rmSync(join(root, "assets"), { recursive: true, force: true });
for (const f of readdirSync(root)) if (/^workbox-.*\.js$/.test(f)) rmSync(join(root, f));
for (const f of readdirSync(dist)) cpSync(join(dist, f), join(root, f), { recursive: true });
console.log("已複製到 repo 根目錄：", readdirSync(dist).join(", "));
