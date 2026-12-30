# Browser runtime

SentinelX currently loads the Open Agentic Web reference runtime from the upstream
agentic-web repository through jsDelivr. The application does not modify the runtime.
For production hardening, vendor the complete runtime directory at a pinned upstream
commit and run the official conformance checker before submission.

Upstream: https://github.com/cognizant-ai-labs/agentic-web/tree/main/skills/agentify-website/runtime
License: Apache-2.0 (upstream runtime).
