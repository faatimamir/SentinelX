import { cp, mkdir, copyFile } from "node:fs/promises";

const files = [
  "index.html", "styles.css", "script.js", "agent-tools.js", "site.js", "site-actions.js",
  "agent-manifest.json", "sentinelx.network.json", "links.json", "agent-mcp.json", "openapi.json"
];
const directories = [".well-known", "bridge", "runtime"];
await mkdir("public", { recursive: true });
for (const file of files) await copyFile(file, "public/" + file);
for (const directory of directories) {
  await cp(directory, "public/" + directory, { recursive: true, force: true });
}
console.log("Synced SentinelX static site into public/.");
