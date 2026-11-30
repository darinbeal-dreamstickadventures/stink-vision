// Private lead list: everyone who claimed a coupon, as a CSV you can open in Excel or Google Sheets.
// Visit /api/leads?key=YOUR_ADMIN_KEY  (set ADMIN_KEY in Netlify environment variables)
import { getStore } from "@netlify/blobs";
export default async (req) => {
  const key = new URL(req.url).searchParams.get("key");
  if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) return new Response("Not found", { status: 404 });
  const store = getStore("leads");
  const { blobs } = await store.list();
  const rows = [["email", "name", "score", "night", "code", "expires", "ok_to_email_offers", "claimed"]];
  for (const b of blobs) {
    const l = await store.get(b.key, { type: "json" });
    if (l) rows.push([l.email, l.name, l.score, l.night, l.code, l.expires, l.optin ? "yes" : "no", new Date(l.t).toISOString().slice(0, 10)]);
  }
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=stink-vision-leads.csv", "Cache-Control": "no-store" } });
};
export const config = { path: "/api/leads" };
