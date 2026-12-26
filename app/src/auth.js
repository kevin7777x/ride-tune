import { createClient } from "@supabase/supabase-js";

// 只用 publishable key；資料權限由資料庫的存取規則控管。
const SUPABASE_URL = "https://sncskimyubizpblsqnxa.supabase.co";
const SUPABASE_KEY = "sb_publishable_HP30j5cn0H_bDEo82CaV1Q_t8xNvv5E";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true },
});

export function signInWithLine() {
  const redirectTo =
    location.hostname === "kevin7777x.github.io" ? "https://kevin7777x.github.io/ride-tune/" : location.origin + location.pathname;
  return supabase.auth.signInWithOAuth({ provider: "custom:line", options: { redirectTo } });
}

// 登入回來後把網址上的 code 參數清掉
supabase.auth.getSession().finally(() => {
  if (location.search.includes("code=")) history.replaceState(null, "", location.pathname);
});
