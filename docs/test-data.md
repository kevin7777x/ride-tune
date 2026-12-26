# 模擬測試資料

2026-12-26 為了壓測設定牆，在 Supabase 專案 q-tan-journal 建了模擬資料：

- 10 個測試帳號（email `qtan-test-NN@example.invalid`，`raw_app_meta_data.qtan_test = true`，不能登入）
- 每個帳號的 `profiles.is_test = true`
- 共約 124 筆公開紀錄，標題開頭「【測試資料】」，備註開頭「【測試資料，非真實設定】」
- 設定牆上這些紀錄會標「測試資料」，單筆頁有警告，也不能「沿用到我的車」

**正式給車友用之前一定要全部刪掉**（追蹤在 issue「上線前刪除所有模擬測試資料」）。
在 Supabase SQL Editor 執行一行就會連同車、避震、紀錄一起刪光：

```sql
delete from auth.users where id in (select id from public.profiles where is_test);
```

刪完確認：

```sql
select count(*) from public.profiles where is_test;  -- 應該是 0
```
