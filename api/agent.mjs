import { requireDemoSession, db, DEMO_OWNER_ID } from "./_lib/demo-auth.mjs";

const ALLOWED=["get_case","search_evidence","run_investigation","save_report"];
function send(res,status,data){res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");res.end(JSON.stringify(data));}
export default async function handler(req,res){
 if(req.method==="OPTIONS"){res.statusCode=204;res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");return res.end();}
 if(req.method==="GET")return send(res,200,{name:"SentinelX Agent API",version:"1.0",authentication:"Shared demo password session required",base_url:"/api/agent",actions:ALLOWED.map(name=>({name,method:"POST",description:({get_case:"Read a case in the shared demo workspace.",search_evidence:"Search original event records in a shared demo case.",run_investigation:"Run Gemini evidence analysis and save a report.",save_report:"Save an externally prepared report to an owned case."})[name]})),openapi:"/openapi.json"});
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=requireDemoSession(req);if(!user)return send(res,401,{error:"Enter the demo password to continue."});
  const body=req.body&&typeof req.body==="object"?req.body:{},action=String(body.action||""),caseId=String(body.case_id||"");
  if(!ALLOWED.includes(action))return send(res,400,{error:"Unknown action.",available_actions:ALLOWED});
  if(!/^[0-9a-f-]{36}$/i.test(caseId))return send(res,400,{error:"A valid case_id is required."});
  const rows=await db("sentinelx_cases?id=eq."+caseId+"&select=id,title,source_filename,source_format,status,event_count,created_at");
  if(!rows?.length)return send(res,404,{error:"Case not found or access denied."});
  if(action==="get_case"){
   const events=await db("sentinelx_events?case_id=eq."+caseId+"&select=id,event_time,event_type,raw,normalized&order=event_time.asc.nullslast&limit=5000");
   return send(res,200,{case:rows[0],events});
  }
  if(action==="search_evidence"){
   const events=await db("sentinelx_events?case_id=eq."+caseId+"&select=id,event_time,event_type,raw,normalized&order=event_time.asc.nullslast&limit=5000");
   const q=String(body.query||"").toLowerCase(),type=String(body.event_type||"").toLowerCase();
   const matches=events.filter(e=>(!q||JSON.stringify(e).toLowerCase().includes(q))&&(!type||e.event_type.toLowerCase()===type));
   return send(res,200,{case_id:caseId,count:matches.length,events:matches.slice(0,500)});
  }
  if(action==="save_report"){
   const report=body.report&&typeof body.report==="object"?body.report:{},summary=String(report.summary||"").trim();
   if(!summary)return send(res,400,{error:"report.summary is required."});
   const saved=await db("sentinelx_case_reports?select=id,case_id,title,summary,findings,limitations,created_at",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({case_id:caseId,owner_id:DEMO_OWNER_ID,title:String(report.title||"Agent investigation report").slice(0,180),summary:summary.slice(0,12000),findings:Array.isArray(report.findings)?report.findings.slice(0,25).map(x=>String(x).slice(0,1000)):[],limitations:String(report.limitations||"").slice(0,3000)})});
   return send(res,201,{ok:true,report:saved?.[0]});
  }
  const url=process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"https://sentinelx-ebon.vercel.app";
  const response=await fetch(url+"/api/investigate",{method:"POST",headers:{cookie:req.headers.cookie||"","Content-Type":"application/json"},body:JSON.stringify({case_id:caseId,request:String(body.request||"Analyze this case and produce an evidence-cited investigation report.")})});
  const result=await response.json();return send(res,response.status,result);
 }catch(e){console.error("SentinelX agent API",e);return send(res,500,{error:"Agent request failed. Check case access and service configuration."});}
}