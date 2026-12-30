// Local, typed capabilities exposed to the browser agent network.
import { App } from "./script.js";

export function registerActions(actions) {
  actions.register({
    name:"get_incident_state",
    description:"Read the current synthetic incident summary, raw event records, entities and investigation status. Call before making claims about this case.",
    effect:"read",
    inputSchema:{ type:"object", properties:{}, additionalProperties:false },
    execute:() => App.page.getIncidentState()
  });
  actions.register({
    name:"get_evidence",
    description:"Search the supplied synthetic incident events by a text query or exact event type. Returns matching original records; an empty array means no matching evidence was found.",
    effect:"read",
    inputSchema:{
      type:"object", additionalProperties:false,
      properties:{
        query:{ type:"string", description:"Optional text to find in the event records." },
        event_type:{ type:"string", description:"Optional exact event type, such as auth.failure, auth.success or file.read." }
      }
    },
    execute:args => App.page.getEvidence(args)
  });
  actions.register({
    name:"save_investigation_report",
    description:"Save a report in this browser session. Use only after reviewing the incident evidence. This stores a local report and does not send it to an external system.",
    effect:"write",
    inputSchema:{
      type:"object", additionalProperties:false, required:["summary"],
      properties:{
        title:{ type:"string", maxLength:120 },
        summary:{ type:"string", minLength:1, maxLength:4000 },
        findings:{ type:"array", items:{ type:"string", maxLength:500 }, maxItems:12 },
        limitations:{ type:"string", maxLength:1000 }
      }
    },
    execute:args => App.page.saveReport(args)
  });
}
