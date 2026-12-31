import { createHmac, timingSafeEqual } from "node:crypto";

export const DEMO_OWNER_ID = "00000000-0000-4000-8000-000000000001";
const COOKIE = "sentinelx_demo_session";
const MAX_AGE = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.SENTINELX_PASSWORD;
  if (!value) throw new Error("SENTINELX_PASSWORD is not configured.");
  return value;
}
function signature(payload) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}
function parseCookies(req) {
  return Object.fromEntries(String(req.headers.cookie || "").split(";").map(part => {
    const i = part.indexOf("=");
    return i < 0 ? ["", ""] : [part.slice(0, i).trim(), part.slice(i + 1).trim()];
  }).filter(([k]) => k));
}
export function hasDemoSession(req) {
  try {
    const value = parseCookies(req)[COOKIE];
    if (!value) return false;
    const [payload, supplied] = value.split(".");
    if (!payload || !supplied) return false;
    const expected = signature(payload);
    const a = Buffer.from(supplied), b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}
export function setDemoCookie(res) {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString("base64url");
  res.setHeader("Set-Cookie", COOKIE + "=" + payload + "." + signature(payload) + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + MAX_AGE);
}
export function clearDemoCookie(res) {
  res.setHeader("Set-Cookie", COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
}
export function requireDemoSession(req) {
  return hasDemoSession(req) ? { id: DEMO_OWNER_ID } : null;
}
export async function db(path, options = {}) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing.");
  const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/" + path, {
    ...options,
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = await response.text();
  if (!response.ok) throw new Error("Database request failed (" + response.status + "): " + body.slice(0, 300));
  return body ? JSON.parse(body) : null;
}
