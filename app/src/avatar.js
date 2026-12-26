import { useEffect, useState } from "react";
import { supabase } from "./auth.js";

// 大頭貼：存在 Supabase Storage 的私人 bucket「avatars/{uid}/…」，只有本人讀得到、改得到。
// 只顯示在自己的「個人」和「設定」頁，設定牆維持匿名。
const EVT = "qtan-avatar";
const DEMO_KEY = "qtan-demo-avatar"; // 預覽版：只存在這個分頁
const SIZE = 320;

const bump = () => window.dispatchEvent(new Event(EVT));

export async function avatarUrl(uid) {
  if (__PREVIEW__) return sessionStorage.getItem(DEMO_KEY) || "";
  const { data } = await supabase.from("profiles").select("avatar_path").eq("id", uid).maybeSingle();
  if (!data?.avatar_path) return "";
  const { data: s } = await supabase.storage.from("avatars").createSignedUrl(data.avatar_path, 3600);
  return s?.signedUrl || "";
}

export function useAvatar(uid) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!uid) return setUrl("");
    let live = true;
    const load = () => avatarUrl(uid).then((u) => live && setUrl(u)).catch(() => {});
    load();
    window.addEventListener(EVT, load);
    return () => { live = false; window.removeEventListener(EVT, load); };
  }, [uid]);
  return url;
}

// 把選好的範圍畫成 320×320 的 JPEG
export function renderCrop(img, { x, y, size }) {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  c.getContext("2d").drawImage(img, x, y, size, size, 0, 0, SIZE, SIZE);
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
}

async function listMine(uid) {
  const { data } = await supabase.storage.from("avatars").list(uid);
  return (data || []).map((f) => `${uid}/${f.name}`);
}

export async function saveAvatar(uid, blob) {
  if (__PREVIEW__) {
    const r = new FileReader();
    await new Promise((ok) => { r.onload = ok; r.readAsDataURL(blob); });
    sessionStorage.setItem(DEMO_KEY, r.result);
    return bump();
  }
  const old = await listMine(uid);
  const path = `${uid}/${Date.now()}.jpg`; // 每次換新檔名，手機才不會顯示舊的快取
  const up = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw up.error;
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", uid);
  if (error) throw error;
  if (old.length) await supabase.storage.from("avatars").remove(old);
  bump();
}

export async function removeAvatar(uid) {
  if (__PREVIEW__) { sessionStorage.removeItem(DEMO_KEY); return bump(); }
  const { error } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", uid);
  if (error) throw error;
  const old = await listMine(uid);
  if (old.length) await supabase.storage.from("avatars").remove(old);
  bump();
}
