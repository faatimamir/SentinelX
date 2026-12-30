// SentinelX uses the Open Agentic Web reference browser runtime.
// Keep this import pinned to the upstream project; local site actions and network data
// remain on this origin. The reference runtime is Apache-2.0 licensed.
export { boot } from "https://cdn.jsdelivr.net/gh/cognizant-ai-labs/agentic-web@7d00d2bb923befe3646601a513a8fcd0c816bb74/skills/agentify-website/runtime/index.js";
export { Engine, TraceBus, mountApp, AgentNetwork, validateNetwork, ChatMessageType, parseHocon, ActionRegistry } from "https://cdn.jsdelivr.net/gh/cognizant-ai-labs/agentic-web@7d00d2bb923befe3646601a513a8fcd0c816bb74/skills/agentify-website/runtime/index.js";
