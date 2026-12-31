import { boot } from "./runtime/index.js";

const status = document.querySelector("#assistant-status");
try {
  const base = new URL("./", import.meta.url);
  const result = await boot("#agent-app", {
    originUrl:base.href,
    sandboxWorkerUrl:new URL("runtime/sandbox-worker.js", base).href
  });
  status.textContent = result.engine.byokKey
    ? "Browser agent network ready. Your selected model provider will process chat and evidence."
    : "Browser agent network needs a provider key in AI model settings. GEMINI_API_KEY in Vercel is used by the dashboard Gemini investigation API, not by this browser-based network.";
} catch (error) {
  console.error("SentinelX agent runtime failed to load:", error);
  status.textContent = "The AI runtime could not load. The incident dashboard and local demo remain available.";
}
