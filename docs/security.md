# 資安設定（2026-12-27 檢查）

## 資料庫（Supabase q-tan-journal）
- 每張資料表都開了 RLS：會員只讀寫自己的車、避震、紀錄、個人檔案。
- 設定牆只透過 `public_setups()` 讀取，只回傳公開、試騎過的紀錄，且只有登入會員能呼叫。
- 個人檔案只開放改 `nickname`、`display_mode`、`weight_kg`、`avatar_path`；`role`、`anon_code`、`is_test` 會員改不了（之前整列可改，任何會員能把自己設成管理員，已修）。
- 匿名代號不可重複；新會員註冊時挑一個沒人用的。
- 沒登入的訪客對資料表沒有權限，只能讀車款／避震型錄。
- 文字長度上限：紀錄名稱 100、備註 2000、條件 500、高低速 50；車款 100；暱稱 30。
- 每個帳號最多 5000 筆紀錄、200 台車，每分鐘最多新增 300 筆紀錄。
- 大頭貼存在私人 bucket `avatars/{uid}/`，只有本人讀寫。

## 前端
- 網頁裡只有 Supabase 公開金鑰（publishable key），沒有 service key 或其他秘密；git 歷史也沒有。
- 使用者文字都由 React 顯示，沒有用 innerHTML，不會被當成程式執行。
- 正式版用到的套件 `npm audit --omit=dev`：0 個漏洞。

## 登入
- 只用 LINE（Supabase 自訂 OAuth `custom:line`）。Email 登入已在後台關閉（2026-12-27，柏哥）。
- LINE Channel secret 只存在 Supabase 後台，不在程式碼裡。
