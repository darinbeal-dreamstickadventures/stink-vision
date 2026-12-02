// Master Odor Removal Game leaderboard
// GET  /api/scores  -> top 10 scores
// POST /api/scores  {name, score, night} -> saves the score, returns the new top 10
import { getStore } from "@netlify/blobs";
import { cleanName, isBadName } from "./lib/names.mjs";

const KEEP = 50;          // scores stored
const SHOW = 10;          // scores returned
const COOLDOWN_MS = 8000; // one post per player name per network every 8 seconds

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

// Rough ceiling on what a real run can score by a given wave
const maxPlausible = (night) => 40000 + night * 40000;

export default async (req, context) => {
  const store = getStore("leaderboard");
  let list = (await store.get("top", { type: "json" })) || [];

  if (req.method === "GET") return json(list.slice(0, SHOW));
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const name = cleanName(body.name);
  const score = Math.floor(Number(body.score));
  const wave = Math.floor(Number(body.night));

  if (!name) return json({ error: "Name required" }, 400);
  if (isBadName(name)) return json({ error: "Please pick a family-friendly name" }, 400);
  if (!Number.isFinite(wave) || wave < 1 || wave > 999) return json({ error: "Bad night" }, 400);
  if (!Number.isFinite(score) || score <= 0 || score > maxPlausible(wave))
    return json({ error: "Score not accepted" }, 400);

  // simple rate limit per IP
  const ip = (context && context.ip) || req.headers.get("x-nf-client-connection-ip") || "unknown";
  const limits = getStore("ratelimit");
  const rlKey = ip + "|" + name;
  const last = Number(await limits.get(rlKey)) || 0;
  if (Date.now() - last < COOLDOWN_MS) return json({ error: "Slow down, partner" }, 429);
  await limits.set(rlKey, String(Date.now()));

  const entry = { name, score, night: wave, t: Date.now() };
  // save safely even if several players post at the same moment: retry if someone else wrote first
  for (let attempt = 0; attempt < 6; attempt++) {
    const cur = await store.getWithMetadata("top", { type: "json" });
    list = (cur && cur.data) || [];
    list.push(entry);
    list.sort((a, b) => b.score - a.score || a.t - b.t);
    list = list.slice(0, KEEP);
    const opts = cur && cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true };
    const res = await store.setJSON("top", list, opts);
    if (!res || res.modified !== false) break;
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
  }

  const rank = list.findIndex((e) => e.t === entry.t && e.name === name && e.score === score) + 1;
  return json({ list: list.slice(0, SHOW), entry, rank: rank || null });
};

export const config = { path: "/api/scores" };
