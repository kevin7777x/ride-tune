import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// 線上版放在 GitHub Pages 的 /ride-tune/。先 build 到 app/dist，
// 再由 scripts/publish.mjs 複製到 repo 根目錄給 Pages（舊版在 legacy/ 保留備查）。
// PREVIEW=1：給柏哥看的預覽頁（相對路徑、不裝離線快取、附示範資料）。
const preview = process.env.PREVIEW === "1";

export default defineConfig({
  base: preview ? "./" : "/ride-tune/",
  define: { __PREVIEW__: JSON.stringify(preview) },
  plugins: [
    react(),
    !preview && VitePWA({
      registerType: "autoUpdate",
      filename: "sw.js",
      manifestFilename: "manifest.webmanifest",
      includeAssets: ["icon-180.png"],
      manifest: {
        name: "Q彈日誌",
        short_name: "Q彈日誌",
        description: "台灣改避震車友的調校紀錄",
        lang: "zh-Hant",
        start_url: "/ride-tune/",
        scope: "/ride-tune/",
        display: "standalone",
        background_color: "#F4F6F3",
        theme_color: "#0F5C49",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/ride-tune\/legacy\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: { outDir: preview ? "preview-dist" : "dist", emptyOutDir: true },
});
