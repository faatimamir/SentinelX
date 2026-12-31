import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/agent.mjs";

async function invoke(req) {
  const headers = {};
  let payload = "";
  const res = {
    statusCode: 200,
    setHeader(name, value) { headers[name] = value; },
    end(value = "") { payload = value; }
  };
  await handler({
    method: "GET",
    headers: {},
    body: undefined,
    ...req
  }, res);
  return {
    status: res.statusCode,
    headers,
    body: payload ? JSON.parse(payload) : null
  };
}

test("agent discovery exposes the supported actions without authentication", async () => {
  const response = await invoke({ method: "GET" });

  assert.equal(response.status, 200);
  assert.equal(response.body.name, "SentinelX Agent API");
  assert.deepEqual(
    response.body.actions.map(action => action.name),
    ["get_case", "search_evidence", "run_investigation", "save_report"]
  );
});

test("agent actions reject requests without a bearer token", async () => {
  const response = await invoke({ method: "POST", body: { action: "get_case" } });

  assert.equal(response.status, 401);
  assert.match(response.body.error, /access token/i);
});

test("agent actions reject unknown operations after authenticating the caller", async t => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_ANON_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = originalKey;
  });

  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_ANON_KEY = "test-publishable-key";
  globalThis.fetch = async () => new Response(JSON.stringify({ id: "user-1" }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });

  const response = await invoke({
    method: "POST",
    headers: { authorization: "Bearer test-user-token" },
    body: { action: "delete_everything", case_id: "00000000-0000-4000-8000-000000000000" }
  });

  assert.equal(response.status, 400);
  assert.deepEqual(response.body.available_actions, [
    "get_case", "search_evidence", "run_investigation", "save_report"
  ]);
});

test("agent actions reject malformed case identifiers before querying data", async t => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_ANON_KEY;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = originalKey;
  });

  process.env.SUPABASE_URL = "https://supabase.example";
  process.env.SUPABASE_ANON_KEY = "test-publishable-key";
  globalThis.fetch = async () => new Response(JSON.stringify({ id: "user-1" }), {
    status: 200,
    headers: { "Content-Type": "application/json" }
  });

  const response = await invoke({
    method: "POST",
    headers: { authorization: "Bearer test-user-token" },
    body: { action: "get_case", case_id: "not-a-uuid" }
  });

  assert.equal(response.status, 400);
  assert.match(response.body.error, /valid case_id/i);
});
