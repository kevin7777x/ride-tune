// 暫時的 LINE 登入測試（#13）。React 版會重做。紀錄仍只存在這台裝置。
(() => {
  const SUPABASE_URL = "https://sncskimyubizpblsqnxa.supabase.co";
  const SUPABASE_KEY = "sb_publishable_HP30j5cn0H_bDEo82CaV1Q_t8xNvv5E";
  const box = document.getElementById("auth");
  if (!box || !window.supabase) return;

  // 回到 Supabase 允許的網址：線上版固定回 /ride-tune/，本機測試回目前頁面。
  const redirectTo =
    location.hostname === "kevin7777x.github.io"
      ? "https://kevin7777x.github.io/ride-tune/"
      : location.origin + location.pathname;

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true },
  });

  const status = box.querySelector("[data-auth-status]");
  const button = box.querySelector("[data-auth-button]");
  let signedIn = false;

  function show(session) {
    signedIn = !!session;
    if (session) {
      const meta = session.user.user_metadata || {};
      const name = meta.name || meta.full_name || meta.nickname || "LINE 使用者";
      status.textContent = "已用 LINE 登入：" + name;
      button.textContent = "登出";
    } else {
      status.textContent = "尚未登入";
      button.textContent = "用 LINE 登入";
    }
    button.disabled = false;
  }

  button.onclick = async () => {
    button.disabled = true;
    if (signedIn) {
      await client.auth.signOut();
      return show(null);
    }
    const { error } = await client.auth.signInWithOAuth({
      provider: "custom:line",
      options: { redirectTo },
    });
    if (error) {
      status.textContent = "登入沒有成功：" + error.message;
      button.disabled = false;
    }
  };

  client.auth.onAuthStateChange((_event, session) => show(session));
  client.auth.getSession().then(({ data, error }) => {
    if (error) status.textContent = "登入沒有成功：" + error.message;
    else show(data.session);
    // 登入回來後把網址上的 code 參數清掉
    if (location.search.includes("code=")) history.replaceState(null, "", location.pathname);
  });
})();
