import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = [
  "index.html", "styles.css", "script.js", "agent-tools.js", "site.js", "site-actions.js",
  "agent-manifest.json", "sentinelx.network.json", "links.json", "agent-mcp.json", "openapi.json",
  ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json",
  "bridge/action-bridge.html", "bridge/agent-manifest.json", "bridge/bridge-actions.js",
  "runtime/index.js", "runtime/engine.js", "runtime/llm.js"
];
for (const file of files) {
  const [source, published] = await Promise.all([
    readFile(file, "utf8"),
    readFile("public/" + file, "utf8")
  ]);
  assert.equal(published, source, "public copy is stale: " + file);
}
console.log("Public deployment bundle matches source files.");
