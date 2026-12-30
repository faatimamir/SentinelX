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

test("report saving rejects empty summaries and stores valid reports locally", () => {
  assert.equal(App.page.saveReport({ summary:" " }).ok, false);
  const result = App.page.saveReport({
    title:"Demo review",
    summary:"Five authentication failures preceded a successful login from a different source IP.",
    findings:["EV-001 to EV-005 record authentication failures.", "EV-006 records a successful login."],
    limitations:"Synthetic records only; no identity or attribution established."
  });
  assert.equal(result.ok, true);
  assert.equal(result.report.id, "RPT-001");
  assert.equal(App.page.listReports().length, 1);
});
