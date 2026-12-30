let context={getSelectedCase:()=>null,getSelectedEvents:()=>[],api:async()=>{throw new Error("Not authenticated");}};
export function setAgentContext(next){context=next;}
export const App={page:{
 getIncidentState(){const c=context.getSelectedCase(),events=context.getSelectedEvents();return c?{case_id:c.id,title:c.title,source_filename:c.source_filename,event_count:events.length,events,investigation_status:"ready"}:{case_id:null,message:"No case selected. Ask the analyst to select or upload a case first.",event_count:0,events:[],entities:[]};},
 getEvidence(args={}){const q=String(args.query||"").toLowerCase(),type=String(args.event_type||"").toLowerCase();return context.getSelectedEvents().filter(e=>(!q||JSON.stringify(e).toLowerCase().includes(q))&&(!type||String(e.event_type).toLowerCase()===type));},
 async saveReport(args){const c=context.getSelectedCase();if(!c)return{ok:false,reason:"No case is selected."};try{const data=await context.api("/api/investigate",{method:"POST",body:JSON.stringify({action:"save_report",case_id:c.id,report:args})});return{ok:true,report:data.report};}catch(e){return{ok:false,reason:e.message};}}
}};