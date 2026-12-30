// Public read-only actions for compatible agent websites.
import { registerActions } from "../site-actions.js";

export function registerBridgeActions(actions) {
  const publicActions = {
    register(definition) {
      if (!["get_incident_state", "get_evidence"].includes(definition.name)) return;
      actions.register({
        ...definition,
        availability:"bridge",
        callerOrigins:["*"]
      });
    }
  };
  registerActions(publicActions);
}
export const registerActions = registerBridgeActions;
