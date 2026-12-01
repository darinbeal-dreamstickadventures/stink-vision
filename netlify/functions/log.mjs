// Collects game errors from players' devices so crashes and freezes can be found and fixed.
// POST /api/log  {msg, stack, ...}   GET /api/log?key=ADMIN_KEY  -> last 100 errors
import { getStore } from "@netlify/blobs";
const json = (d, s = 200) => new Response(JSON.stringify(d, null, 1), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
export default async (req) => {
  const store = getStore("errors");
  if (req.method === "GET") {
    const key = new URL(req.url).searchParams.get("key");
    if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) return new Response("Not found", { status: 404 });
    return json((await store.get("recent", { type: "json" })) || []);
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const clip = (v, n) => String(v ?? "").slice(0, n);
  const entry = { t: new Date().toISOString(), msg: clip(b.msg, 300), stack: clip(b.stack, 1500), state: clip(b.state, 20), night: Number(b.night) || 0, score: Number(b.score) || 0, blobs: Number(b.blobs) || 0, ua: clip(b.ua, 200) };
  const list = (await store.get("recent", { type: "json" })) || [];
  list.unshift(entry);
  await store.setJSON("recent", list.slice(0, 100));
  return json({ ok: true });
};
export const config = { path: "/api/log" };
