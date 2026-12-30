# SentinelX

**Autonomous cybercrime investigation on the open agentic web.**

SentinelX is a browser-first investigation workspace for examining suspicious activity in synthetic security incidents. Its agent network is published as portable JSON and runs in the visitor's browser through the Open Agentic Web reference runtime.

## Project status

Early implementation. The initial milestone is a conforming open-agentic website with:
- a public `agent-manifest.json` and portable network definition;
- browser execution using the reference runtime;
- user-controlled model provider and API key (BYOK);
- grounded investigation tools backed by a clearly labelled synthetic incident;
- an interactive investigation interface.

No live systems are scanned, no real credentials are collected, and no response actions are executed.

## Run locally

Requires Node.js 22 or newer.

```bash
npm run serve
```

Open http://localhost:8080.

To regenerate the published network artifacts and run the reference checks:

```bash
npm run build:network
npm run check:network
```

Add your own provider key under **AI model settings** in the page. Never commit API keys.

## Open agent network

The network entry point is:

`https://<your-deployment>/sentinelx`

The public manifest describes the `sentinelx` network. Other compatible agentic websites can load it using the Open Agentic Web network URL convention.

## Safety and evidence handling

- The included incident is synthetic and intended for demonstration.
- Findings must distinguish observed evidence from hypotheses.
- Confidence must be explained and must not be presented as proof of attribution.
- The demo only creates local investigation notes and reports.
- Any future response or containment action must require explicit human approval.

## License

SentinelX application code: MIT. The bundled browser runtime retains its upstream Apache-2.0 license and notices.
