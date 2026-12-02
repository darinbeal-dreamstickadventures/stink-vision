// Master Odor Removal Game reward: gives players who score high enough a 10% off code (shown on screen, claimed by text),
// optionally emails it, and saves every code to a private list (see leads.mjs) so codes can be verified.
//
// Needs these environment variables in Netlify (Project configuration > Environment variables):
//   GMAIL_USER          the Gmail address that sends the coupon (more.utah@gmail.com)
//   GMAIL_APP_PASSWORD  a Google "app password" for that account (not the normal password)
import { getStore } from "@netlify/blobs";
import nodemailer from "nodemailer";

const MIN_SCORE = 5000;
const SITE = "https://game.masterodorremovalutah.com";
const PHONE = "(801) 900-3607";
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return "MOR10-" + c;
}

export default async (req, context) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const email = String(body.email || "").trim().toLowerCase().slice(0, 120);
  const name = String(body.name || "").replace(/[^\w .'-]/g, "").trim().slice(0, 40);
  const score = Math.floor(Number(body.score));
  const night = Math.floor(Number(body.night));
  const optin = !!body.optin;
  const askedCode = String(body.code || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Enter a valid email" }, 400);
  if (!Number.isFinite(score) || score < MIN_SCORE || score > 40000 + night * 40000) return json({ error: "Score doesn't qualify" }, 400);

  const ip = (context && context.ip) || "unknown";
  const limits = getStore("coupon-limits");
  const hits = JSON.parse((await limits.get(ip)) || "[]").filter((t) => Date.now() - t < 3600e3);
  if (hits.length >= 40) return json({ error: "Too many tries. Try again later." }, 429);
  hits.push(Date.now());
  await limits.set(ip, JSON.stringify(hits));

  // one record per code; an email can be attached to a code the player already has
  const leads = getStore("leads");
  let lead = askedCode ? await leads.get(askedCode, { type: "json" }) : null;
  if (!lead) {
    let code = makeCode();
    while (await leads.get(code)) code = makeCode();
    const expires = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
    lead = { code, name, score, night, email: "", optin: false, expires, t: Date.now() };
  }
  if (email) { lead.email = email; lead.optin = lead.optin || optin; }
  await leads.setJSON(lead.code, lead);
  if (!email) return json({ code: lead.code, expires: lead.expires });

  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return json({ code: lead.code, expires: lead.expires, emailed: false, note: "email-not-configured" });

  try {
    const t = nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
    await t.sendMail({
      from: `"Master Odor Removal" <${user}>`,
      to: email,
      subject: `Your 10% off code from Master Odor Removal: ${lead.code}`,
      text: `Thanks for playing the Master Odor Removal Game${name ? ", " + name : ""}!\n\nYou scored ${score.toLocaleString()} and earned 10% off your next odor removal service.\n\nYour code: ${lead.code}\nExpires: ${lead.expires}\n\nTo book, call or text ${PHONE} and mention your code.\n\nMaster Odor Removal - We Do MOR!\nPlay again: ${SITE}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#1b1b2f">
        <p style="text-align:center"><img src="${SITE}/logo.png" alt="Master Odor Removal" width="260" style="max-width:100%"></p>
        <h2 style="color:#2a2ba0;text-align:center;margin:8px 0">You earned 10% off!</h2>
        <p>Thanks for playing the <b>Master Odor Removal Game</b>${name ? ", " + esc(name) : ""}. You scored <b>${score.toLocaleString()}</b> and earned 10% off your next odor removal service.</p>
        <p style="text-align:center;font-size:28px;font-weight:bold;letter-spacing:3px;background:#eef8dc;border:2px dashed #7cc520;padding:14px;border-radius:10px">${esc(lead.code)}</p>
        <p style="text-align:center;color:#555">Expires ${lead.expires}</p>
        <p style="text-align:center"><a href="tel:+18019003607" style="background:#2a2ba0;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Call or text ${PHONE}</a></p>
        <p style="text-align:center;color:#555">Mention your code when you book.</p>
        <p style="text-align:center;margin-top:24px"><a href="${SITE}">Play the Master Odor Removal Game again</a></p></div>`,
    });
    return json({ code: lead.code, expires: lead.expires, emailed: true });
  } catch (e) {
    return json({ code: lead.code, expires: lead.expires, emailed: false, note: "send-failed" });
  }
};

export const config = { path: "/api/coupon" };
