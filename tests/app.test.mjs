import test from "node:test";
import assert from "node:assert/strict";
import { App } from "../script.js";

test("incident state exposes the labelled synthetic case", () => {
  const state = App.page.getIncidentState();
  assert.equal(state.incident_id, "SX-2026-014");
  assert.equal(state.source, "Synthetic SentinelX demo dataset");
  assert.equal(state.events.length, 8);
  assert.equal(state.entities.length, 5);
});

test("evidence search returns source records without changing them", () => {
  const failures = App.page.getEvidence({ event_type:"auth.failure" });
  assert.equal(failures.length, 5);
  assert.ok(failures.every(event => event.id.startsWith("EV-")));
  assert.equal(App.page.getEvidence({ query:"not-present-in-demo" }).length, 0);
});

test("report saving validates input and persists through the API", async () => {
  const invalid = await App.page.saveReport({ summary:" " });
  assert.equal(invalid.ok, false);

  const originalFetch = globalThis.fetch;
  const report = {
    id:"report-test-001",
    title:"Demo review",
    summary:"Five authentication failures preceded a successful login from a different source IP.",
    findings:["EV-001 to EV-005 record authentication failures.", "EV-006 records a successful login."],
    limitations:"Synthetic records only; no identity or attribution established.",
    created_at:"2026-12-30T09:00:00.000Z"
  };
  globalThis.fetch = async (_url, options = {}) => ({
    ok:true,
    json:async () => options.method === "POST" ? { ok:true, report } : { reports:[report] }
  });
  try {
    const result = await App.page.saveReport(report);
    assert.equal(result.ok, true);
    assert.equal(result.report.id, "report-test-001");
    const reports = await App.page.listReports();
    assert.equal(reports.length, 1);
    assert.equal(reports[0].id, "report-test-001");
  } finally {
    globalThis.fetch = originalFetch;
  }
});
