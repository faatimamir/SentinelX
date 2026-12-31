import test from "node:test";
import assert from "node:assert/strict";
import { setDemoCookie, hasDemoSession, clearDemoCookie } from "../api/_lib/demo-auth.mjs";

test("shared demo session cookie is accepted and expires after logout", () => {
  process.env.SENTINELX_PASSWORD = "test-demo-password";
  const headers = {};
  const res = { setHeader(name, value) { headers[name] = value; } };
  setDemoCookie(res);
  const cookie = headers["Set-Cookie"].split(";")[0];
  const req = { headers: { cookie } };
  assert.equal(hasDemoSession(req), true);
  clearDemoCookie(res);
  assert.match(headers["Set-Cookie"], /Max-Age=0/);
  delete process.env.SENTINELX_PASSWORD;
});
