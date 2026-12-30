import test from "node:test";
import assert from "node:assert/strict";
import { App, setAgentContext } from "../agent-tools.js";

test("agent reports that no case is selected instead of fabricating demo evidence",()=>{
 setAgentContext({getSelectedCase:()=>null,getSelectedEvents:()=>[],api:async()=>{}});
 const state=App.page.getIncidentState();
 assert.equal(state.case_id,null);
 assert.equal(state.event_count,0);
 assert.deepEqual(state.events,[]);
 assert.deepEqual(App.page.getEvidence({event_type:"auth.failure"}),[]);
});

test("agent evidence tools expose only the selected account case",()=>{
 const selectedCase={id:"c2",title:"Uploaded auth logs",source_filename:"auth.jsonl"};
 const events=[{id:"e1",event_type:"auth.failure",raw:{user:"analyst"}},{id:"e2",event_type:"file.read",raw:{path:"/vault"}}];
 setAgentContext({getSelectedCase:()=>selectedCase,getSelectedEvents:()=>events,api:async()=>{}});
 assert.equal(App.page.getIncidentState().case_id,"c2");
 assert.equal(App.page.getEvidence({event_type:"auth.failure"}).length,1);
 assert.equal(App.page.getEvidence({query:"vault"})[0].id,"e2");
});

test("report saving requires a selected case and persists through authenticated API",async()=>{
 setAgentContext({getSelectedCase:()=>null,getSelectedEvents:()=>[],api:async()=>{}});
 assert.equal((await App.page.saveReport({summary:"test"})).ok,false);
 let called=false;
 setAgentContext({getSelectedCase:()=>({id:"c2"}),getSelectedEvents:()=>[],api:async(path,options)=>{called=true;assert.equal(path,"/api/investigate");const body=JSON.parse(options.body);assert.equal(body.action,"save_report");assert.equal(body.case_id,"c2");return{report:{id:"r1"}};}});
 const result=await App.page.saveReport({summary:"Evidence-linked report"});
 assert.equal(called,true);
 assert.equal(result.ok,true);
 assert.equal(result.report.id,"r1");
});