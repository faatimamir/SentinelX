import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";

const readJson = async path => JSON.parse(await readFile(new URL("../" + path, import.meta.url), "utf8"));
const [manifest, network, links, bridge] = await Promise.all([
  readJson("agent-manifest.json"),
  readJson("sentinelx.network.json"),
  readJson(".well-known/nsdeploy.json"),
  readJson("bridge/agent-manifest.json")
]);

assert.equal(manifest.networks.length, 1, "publish exactly one network in this MVP");
const published = manifest.networks[0];
assert.equal(published.name, "sentinelx");
assert.equal(published.front_man, "sentinelx_investigator");
assert.equal(published.hocon, "./sentinelx.network.json");
const graph = new AgentNetwork(network, "sentinelx");
const validation = validateNetwork(graph);
assert.deepEqual(validation.errors, [], "Open Agentic Web runtime validator must accept the network");
assert.equal(graph.findFrontMan(), "sentinelx_investigator");
const agents = new Map(network.tools.map(tool => [tool.name, tool]));
assert.ok(agents.has(published.front_man), "front agent must exist in the network");
const front = agents.get(published.front_man);
for (const action of manifest.actions.agentTools) {
  assert.ok(network.tools.some(agent => (agent.tools || []).includes("website_" + action)), "at least one agent must have access to website_" + action);
  assert.ok(agents.has("website_" + action), "every website action must have a toolbox definition");
}
assert.ok(!JSON.stringify(network).includes("demo_mode"), "do not publish demo_mode networks");
assert.ok(!JSON.stringify(network).includes("TODO"), "published network must not contain TODO markers");
assert.deepEqual(links.exports.map(item => item.network), ["sentinelx"]);
assert.deepEqual(bridge.networks.map(item => item.name), ["sentinelx"]);
assert.deepEqual(bridge.actions.agentTools ?? [], [], "bridge must not expose local writes to other sites");
assert.equal(manifest.deployment.self_contained_runtime, true, "the reference runtime is vendored with the site");
assert.equal(manifest.llm_router.publisher_funded, true, "publisher-funded inference must be explicitly declared");
assert.equal(manifest.deployment.direct_byok, false, "do not claim direct BYOK is enabled when publisher-funded routing is configured");
assert.equal(network.llm_config.model_name, "gemini-3.5-flash-lite", "network model must match the configured Gemini router model");
assert.equal(bridge.actions.module, "./bridge-actions.js");
console.log("SentinelX manifest and network checks passed.");
