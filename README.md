# SentinelX

**Open agent interface for evidence-based cyber investigations.**

SentinelX lets analysts upload security logs, investigate their own cases and save findings. It exposes a browser-executed agent network and an authenticated REST interface for compatible external integrations.

## What it does

- Email/password accounts through Supabase Auth.
- Private per-user cases and event records protected by Supabase row-level security.
- CSV, JSON and JSONL evidence ingestion.
- Account activity audit trail for successful sign-ins, sign-outs, page views, uploads and investigations.
- AI-generated investigation reports grounded in uploaded event records.
- A browser-executed agent network with log triage, evidence correlation, timeline reconstruction and report writing roles.
- An external REST API with capability discovery and an OpenAPI specification.

## Open Agentic Web interface

- Discovery: `https://sentinelx-ebon.vercel.app/api/agent`
- OpenAPI: `https://sentinelx-ebon.vercel.app/openapi.json`
- Network definition: `https://sentinelx-ebon.vercel.app/sentinelx.network.json`
- Browser agent manifest: `https://sentinelx-ebon.vercel.app/agent-manifest.json`

The vendored Open Agentic Web runtime executes the network in the visitor's browser. Visitors can use the site-provided default inference without configuring a key, or optionally bring their own provider credentials in AI model settings. Visitors explicitly select a supported AI provider before entering its API key. Provider selection sets the corresponding OpenAI-compatible endpoint; a custom router URL and model are also available. The current presets include OpenAI, Anthropic, Google AI Studio, Mistral, Groq and OpenRouter. The selected service must support the runtime's chat-completions and tool-calling format and allow browser requests (CORS). Provider and model preferences are saved locally, while API keys stay in the active browser tab's session storage. A key is sent only to the selected provider endpoint; it is not sent to SentinelX application APIs, included in network manifests, or shared with peer agents.

The agent network operates on the selected case loaded in the signed-in user's browser. Its local website actions read the selected case's events and can save an investigation report. Saving a report is a write to the authenticated user's private workspace; it does not perform actions on monitored systems.

### External agent access and privacy

The public bridge exposes only the read actions `get_incident_state` and `get_evidence`; it does not expose report-saving or other write actions. A compatible external agent can request a bridge read only through the runtime's visitor consent flow. The visitor should review the request before allowing case evidence to be shared with that external agent.

The separate REST API requires a Supabase user access token explicitly supplied by the account owner. It checks the token with Supabase Auth and uses the user's token for database requests. Row-level security restricts results and writes to that user's cases. Never expose the Supabase publishable key as a user credential or share a session token publicly.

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

The REST API is a separate integration, not a native MCP server; the manifest states this distinction explicitly.

## Run locally

Requires Node.js 22 or newer. Configure the server-side secrets listed in `.env.example`, then run:

```bash
npm run serve
npm run check
```

The browser uses Supabase Auth directly. Never place a server-side model credential or Supabase service-role key in browser code.

## Evidence and safety

SentinelX analyzes only records uploaded or generated in the authenticated workspace. It does not monitor a computer, scan external systems, collect credentials from other applications, or execute containment actions. Remove passwords, API keys, session tokens and other secrets before uploading logs. AI findings require human review and are not proof of compromise.

## License

SentinelX application code: MIT. The vendored Open Agentic Web runtime retains its upstream Apache-2.0 license and notice.
