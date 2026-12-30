const incident = {
  id: "SX-2026-014",
  title: "Suspicious account access",
  source: "Synthetic SentinelX demo dataset",
  timezone: "UTC",
  events: [
    { id:"EV-001", timestamp:"2026-12-30T08:41:12Z", type:"auth.failure", user:"analyst.demo", source_ip:"198.51.100.24", host:"workstation-07", detail:"Authentication rejected: invalid password." },
    { id:"EV-002", timestamp:"2026-12-30T08:41:44Z", type:"auth.failure", user:"analyst.demo", source_ip:"198.51.100.24", host:"workstation-07", detail:"Authentication rejected: invalid password." },
    { id:"EV-003", timestamp:"2026-12-30T08:42:10Z", type:"auth.failure", user:"analyst.demo", source_ip:"198.51.100.24", host:"workstation-07", detail:"Authentication rejected: invalid password." },
    { id:"EV-004", timestamp:"2026-12-30T08:42:52Z", type:"auth.failure", user:"analyst.demo", source_ip:"198.51.100.24", host:"workstation-07", detail:"Authentication rejected: invalid password." },
    { id:"EV-005", timestamp:"2026-12-30T08:43:09Z", type:"auth.failure", user:"analyst.demo", source_ip:"198.51.100.24", host:"workstation-07", detail:"Authentication rejected: invalid password." },
    { id:"EV-006", timestamp:"2026-12-30T08:44:31Z", type:"auth.success", user:"analyst.demo", source_ip:"203.0.113.77", host:"workstation-07", detail:"Successful login from a source IP not seen in the preceding demo records." },
    { id:"EV-007", timestamp:"2026-12-30T08:45:12Z", type:"session.created", user:"analyst.demo", source_ip:"203.0.113.77", host:"workstation-07", detail:"New authenticated session created." },
    { id:"EV-008", timestamp:"2026-12-30T08:46:02Z", type:"file.read", user:"analyst.demo", source_ip:"203.0.113.77", host:"workstation-07", resource:"/finance/archive.zip", detail:"Read access recorded for /finance/archive.zip." }
  ],
  entities: [
    { id:"198.51.100.24", type:"ip", label:"198.51.100.24", observed_in:["EV-001","EV-002","EV-003","EV-004","EV-005"] },
    { id:"203.0.113.77", type:"ip", label:"203.0.113.77", observed_in:["EV-006","EV-007","EV-008"] },
    { id:"analyst.demo", type:"user", label:"analyst.demo", observed_in:["EV-001","EV-002","EV-003","EV-004","EV-005","EV-006","EV-007","EV-008"] },
    { id:"workstation-07", type:"host", label:"workstation-07", observed_in:["EV-001","EV-002","EV-003","EV-004","EV-005","EV-006","EV-007","EV-008"] },
    { id:"/finance/archive.zip", type:"resource", label:"/finance/archive.zip", observed_in:["EV-008"] }
  ]
};
let savedReports = [];
let investigationState = "Ready";

export const App = {
  page: {
    getIncidentState() {
      return { incident_id:incident.id, title:incident.title, source:incident.source, timezone:incident.timezone, event_count:incident.events.length, events:incident.events, entities:incident.entities, investigation_status:investigationState, report_count:savedReports.length };
    },
    getEvidence(args = {}) {
      const query = String(args.query || "").toLowerCase();
      const eventType = String(args.event_type || "").toLowerCase();
      return incident.events.filter(e => (!query || JSON.stringify(e).toLowerCase().includes(query)) && (!eventType || e.type.toLowerCase() === eventType));
    },
    saveReport(args) {
      if (!args || typeof args.summary !== "string" || !args.summary.trim()) return { ok:false, reason:"A non-empty report summary is required." };
      const report = { id:"RPT-" + String(savedReports.length + 1).padStart(3,"0"), created_at:new Date().toISOString(), title:String(args.title || "Investigation report"), summary:args.summary.trim(), findings:Array.isArray(args.findings) ? args.findings : [], limitations:String(args.limitations || "Based only on the supplied synthetic demo records.") };
      savedReports.unshift(report);
      investigationState = "Report saved";
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("sentinelx:report", { detail:report }));
      return { ok:true, report };
    },
    listReports() { return [...savedReports]; },
    setInvestigationState(value) { investigationState = value; },
  }
};

function el(id) { return document.getElementById(id); }
function log(message) {
  const box = el("agent-log");
  if (box) box.innerHTML = '<span class="log-time">' + new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) + '</span> ' + message.replace(/[<>&]/g, c => ({"<":"&lt;",">":"&gt;","&":"&amp;"}[c]));
}
function setAgent(name, state) {
  const row = document.querySelector('[data-agent="' + name + '"]');
  if (!row) return;
  row.classList.remove("running","done");
  if (state === "Running") row.classList.add("running");
  if (state === "Complete") row.classList.add("done");
  row.querySelector(".agent-status").textContent = state;
}
function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function runDemoInvestigation() {
  const button = el("run-investigation");
  if (button.disabled) return;
  button.disabled = true;
  el("investigation-status").textContent = "Running";
  el("investigation-foot").textContent = "Reviewing synthetic evidence";
  el("agent-state").textContent = "RUNNING";
  App.page.setInvestigationState("Running");
  const steps = [
    ["triage","Log triage","Reviewing 8 source events and grouping authentication activity."],
    ["correlate","Evidence correlator","Linking IP addresses, account, endpoint and accessed resource."],
    ["timeline","Timeline analyst","Ordering events by their recorded UTC timestamps."],
    ["report","Report writer","Preparing a concise evidence-backed summary."]
  ];
  for (const [key,name,message] of steps) {
    setAgent(key,"Running"); log(name + ": " + message); await delay(700); setAgent(key,"Complete");
  }
  el("investigation-status").textContent = "Complete";
  el("investigation-foot").textContent = "Demo workflow completed locally";
  el("agent-state").textContent = "COMPLETE";
  App.page.setInvestigationState("Complete");
  log("Demo workflow complete. No live system was contacted.");
  button.disabled = false;
}
function renderReport(report) {
  const target = el("report-content");
  el("report-state").textContent = "SAVED LOCALLY";
  target.className = "report-body";
  target.innerHTML = '<h4>' + escapeHtml(report.title) + '</h4><p>' + escapeHtml(report.summary) + '</p><h4>Findings</h4><ul>' + report.findings.map(x => '<li>' + escapeHtml(String(x)) + '</li>').join("") + '</ul><p><b>Limitations:</b> ' + escapeHtml(report.limitations) + '</p><small>' + escapeHtml(report.id) + ' · ' + escapeHtml(report.created_at) + '</small>';
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
if (typeof document !== "undefined") {
  el("run-investigation")?.addEventListener("click", runDemoInvestigation);
  window.addEventListener("sentinelx:report", event => renderReport(event.detail));
}
