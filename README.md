# SentinelX

**Open agent interface for evidence-based cyber investigations.**

SentinelX lets analysts upload security logs, investigate their own cases and save findings. It exposes both a browser-based specialist agent network and an authenticated REST interface that compatible external agents can discover and call.

## What it does

- Email/password accounts through Supabase Auth.
- Private per-user cases and event records protected by Supabase row-level security.
- CSV, JSON and JSONL evidence ingestion.
- Account activity audit trail for successful sign-ins, sign-outs, page views, uploads and investigations.
- Gemini 2.5 Flash investigation reports grounded in uploaded event records.
- A browser agent network with log triage, evidence correlation, timeline reconstruction and report writing roles.
- An external REST API with capability discovery and an OpenAPI specification.

## Open agent interface

- Discovery: `https://sentinelx-ebon.vercel.app/api/agent`
- OpenAPI: `https://sentinelx-ebon.vercel.app/openapi.json`
- Network definition: `https://sentinelx-ebon.vercel.app/sentinelx.network.json`
- Browser agent manifest: `https://sentinelx-ebon.vercel.app/agent-manifest.json`

External agents can call `POST /api/agent` with a Supabase user access token and one of four actions: `get_case`, `search_evidence`, `run_investigation`, or `save_report`. The account owner must explicitly provide an access token to the calling agent. Never expose the Supabase publishable key as a user credential or share a session token publicly.

Example request:

```http
POST /api/agent
Authorization: Bearer SUPABASE_USER_ACCESS_TOKEN
Content-Type: application/json

{
  "action": "search_evidence",
  "case_id": "YOUR_CASE_UUID",
  "query": "authentication failure"
}
```

The API checks the token with Supabase Auth and uses the user's token for database requests. Row-level security restricts results and writes to that user's cases. The API is a REST integration, not a native MCP server; the manifest states this distinction explicitly.

## Run locally

Requires Node.js 22 or newer. Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `GEMINI_API_KEY` in your local environment, then run:

```bash
npm run serve
npm run check
```

The browser uses Supabase Auth directly. Never place a Gemini API key or Supabase service-role key in browser code.

## Evidence and safety

SentinelX analyzes only records uploaded or generated in the authenticated workspace. It does not monitor a computer, scan external systems, collect credentials from other applications, or execute containment actions. Remove passwords, API keys, session tokens and other secrets before uploading logs. AI findings require human review and are not proof of compromise.

## License

SentinelX application code: MIT. The vendored Open Agentic Web runtime retains its upstream Apache-2.0 license and notice.
