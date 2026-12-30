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
    async saveReport(args) {
      if (!args || typeof args.summary !== "string" || !args.summary.trim()) return { ok:false, reason:"A non-empty report summary is required." };
      const response = await fetch("/api/investigate", {
        method:"POST",
        headers:{ "Content-Type":"application/json" },
        body:JSON.stringify({ action:"save_report", report:{
          title:String(args.title || "Investigation report"),
          summary:args.summary.trim(),
          findings:Array.isArray(args.findings) ? args.findings : [],
          limitations:String(args.limitations || "Based only on the supplied synthetic demo records.")
        }})
      });
      const data = await response.json();
      if (!response.ok || !data.ok) return { ok:false, reason:data.error || "Could not save report." };
      savedReports.unshift(data.report);
      investigationState = "Report saved";
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("sentinelx:report", { detail:data.report }));
      return { ok:true, report:data.report };
    },
    async listReports() {
      try {
        const response = await fetch("/api/investigate");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load reports.");
        savedReports = data.reports || [];
        return [...savedReports];
      } catch (error) {
        console.warn("SentinelX reports could not be loaded:", error);
        return [...savedReports];
      }
    },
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
function renderReport(report) {
  if (!report) return;
  const target = el("report-content");
  el("report-state").textContent = "SAVED TO SUPABASE";
  target.className = "report-body";
  target.innerHTML = '<h4>' + escapeHtml(report.title) + '</h4><p>' + escapeHtml(report.summary) + '</p><h4>Findings</h4><ul>' + (report.findings || []).map(x => '<li>' + escapeHtml(String(x)) + '</li>').join("") + '</ul><p><b>Limitations:</b> ' + escapeHtml(report.limitations) + '</p><small>' + escapeHtml(report.id) + ' · ' + escapeHtml(report.created_at) + '</small>';
  const count = el("report-count");
  if (count) count.textContent = String(savedReports.length);
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

async function runDemoInvestigation() {
  const button = el("run-investigation");
  if (button.disabled) return;
  button.disabled = true;
  el("investigation-status").textContent = "Running";
  el("investigation-foot").textContent = "Gemini is analysing stored evidence";
  el("agent-state").textContent = "RUNNING";
  el("assistant-status").textContent = "Investigation in progress. Gemini is reviewing the Supabase evidence.";
  App.page.setInvestigationState("Running");
  const steps = [
    ["triage","Log triage","Reviewing authentication and access events."],
    ["correlate","Evidence correlator","Correlating source IPs, account, endpoint and resource."],
    ["timeline","Timeline analyst","Reconstructing the UTC event sequence."],
    ["report","Report writer","Preparing an evidence-backed forensic report."]
  ];
  try {
    for (const [key,name,message] of steps) {
      setAgent(key,"Running");
      log(name + ": " + message);
      if (key !== "report") await new Promise(resolve => setTimeout(resolve, 350));
      setAgent(key,"Complete");
    }
    const response = await fetch("/api/investigate", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body:JSON.stringify({
        action:"investigate",
        request:"Investigate this incident. Explain the suspicious activity, identify connected entities, reconstruct the timeline and prepare a forensic report. Cite the event IDs."
      })
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "Investigation failed.");
    savedReports.unshift(data.report);
    App.page.setInvestigationState("Complete");
    el("investigation-status").textContent = "Complete";
    el("investigation-foot").textContent = "Gemini analysis saved to Supabase";
    el("agent-state").textContent = "COMPLETE";
    renderReport(data.report);
    log("Gemini investigation completed. Report saved to Supabase.");
    el("assistant-status").textContent = "Gemini investigation complete. Report and execution record are saved in Supabase.";
  } catch (error) {
    App.page.setInvestigationState("Failed");
    el("investigation-status").textContent = "Failed";
    el("investigation-foot").textContent = "Check configuration and retry";
    el("agent-state").textContent = "FAILED";
    log("Investigation failed: " + error.message);
    el("assistant-status").textContent = error.message;
    for (const key of ["triage","correlate","timeline","report"]) setAgent(key,"Ready");
  } finally {
    button.disabled = false;
  }
}

if (typeof document !== "undefined") {
  el("run-investigation")?.addEventListener("click", runDemoInvestigation);
  window.addEventListener("sentinelx:report", event => renderReport(event.detail));
  App.page.listReports().then(reports => {
    if (reports.length) renderReport(reports[0]);
    const count = el("report-count");
    if (count) count.textContent = String(reports.length);
  });
}
