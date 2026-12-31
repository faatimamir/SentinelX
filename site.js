import { boot } from "./runtime/index.js";

const status = document.querySelector("#assistant-status");
try {
  const base = new URL("./", import.meta.url);
  const result = await boot("#agent-app", {
    originUrl:base.href,
    sandboxWorkerUrl:new URL("runtime/sandbox-worker.js", base).href,
    byokKey:"",
    router:"",
    model:"",
    getAuthHeaders:async()=>{
      if(typeof window.sentinelxGetAgentHeaders!=="function")throw new Error("Sign in to use the SentinelX agent network.");
      return await window.sentinelxGetAgentHeaders();
    }
  });
  status.textContent = result.engine.publisherFundedLLM
    ? "Agent network ready. You can use the site default or configure your own AI provider."
    : "Agent network loaded. Sign in to start an investigation.";
} catch (error) {
  console.error("SentinelX agent runtime failed to load:", error);
  status.textContent = "The AI runtime could not load. The incident dashboard and local demo remain available.";
}
