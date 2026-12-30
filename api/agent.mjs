const ALLOWED=["get_case","search_evidence","run_investigation","save_report"];
function send(res,status,data){res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");res.end(JSON.stringify(data));}
function cfg(){const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Supabase configuration missing");return{url:url.replace(/\/$/,""),key};}
async function auth(req){const a=req.headers.authorization||"";if(!a.startsWith("Bearer "))return null;const token=a.slice(7),{url,key}=cfg();const r=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token}});if(!r.ok)return null;const u=await r.json();return u?.id?{id:u.id,token}:null;}
async function db(user,path,opts={}){const{url,key}=cfg();const r=await fetch(url+"/rest/v1/"+path,{...opts,headers:{apikey:key,Authorization:"Bearer "+user.token,"Content-Type":"application/json",...(opts.headers||{})}});const t=await r.text();if(!r.ok)throw new Error("Database error "+r.status);return t?JSON.parse(t):null;}
export default async function handler(req,res){
 if(req.method==="OPTIONS"){res.statusCode=204;res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Methods","GET, POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Authorization, Content-Type");return res.end();}
 if(req.method==="GET")return send(res,200,{name:"SentinelX Agent API",version:"1.0",authentication:"Supabase user access token required",base_url:"/api/agent",actions:ALLOWED.map(name=>({name,method:"POST",description:({get_case:"Read a case owned by the authenticated user.",search_evidence:"Search original event records in an owned case.",run_investigation:"Run Gemini evidence analysis and save a report.",save_report:"Save an externally prepared report to an owned case."})[name]})),openapi:"/openapi.json"});
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await auth(req);if(!user)return send(res,401,{error:"A valid Supabase user access token is required."});
  const body=req.body&&typeof req.body==="object"?req.body:{},action=String(body.action||""),caseId=String(body.case_id||"");
  if(!ALLOWED.includes(action))return send(res,400,{error:"Unknown action.",available_actions:ALLOWED});
  if(!/^[0-9a-f-]{36}$/i.test(caseId))return send(res,400,{error:"A valid case_id is required."});
  const rows=await db(user,"sentinelx_cases?id=eq."+caseId+"&select=id,title,source_filename,source_format,status,event_count,created_at");
  if(!rows?.length)return send(res,404,{error:"Case not found or access denied."});
  if(action==="get_case"){
   const events=await db(user,"sentinelx_events?case_id=eq."+caseId+"&select=id,event_time,event_type,raw,normalized&order=event_time.asc.nullslast&limit=5000");
   return send(res,200,{case:rows[0],events});
  }
  if(action==="search_evidence"){
   const events=await db(user,"sentinelx_events?case_id=eq."+caseId+"&select=id,event_time,event_type,raw,normalized&order=event_time.asc.nullslast&limit=5000");
   const q=String(body.query||"").toLowerCase(),type=String(body.event_type||"").toLowerCase();
   const matches=events.filter(e=>(!q||JSON.stringify(e).toLowerCase().includes(q))&&(!type||e.event_type.toLowerCase()===type));
   return send(res,200,{case_id:caseId,count:matches.length,events:matches.slice(0,500)});
  }
  if(action==="save_report"){
   const report=body.report&&typeof body.report==="object"?body.report:{},summary=String(report.summary||"").trim();
   if(!summary)return send(res,400,{error:"report.summary is required."});
   const saved=await db(user,"sentinelx_case_reports?select=id,case_id,title,summary,findings,limitations,created_at",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({case_id:caseId,owner_id:user.id,title:String(report.title||"Agent investigation report").slice(0,180),summary:summary.slice(0,12000),findings:Array.isArray(report.findings)?report.findings.slice(0,25).map(x=>String(x).slice(0,1000)):[],limitations:String(report.limitations||"").slice(0,3000)})});
   return send(res,201,{ok:true,report:saved?.[0]});
  }
  const url=process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"https://sentinelx-ebon.vercel.app";
  const response=await fetch(url+"/api/investigate",{method:"POST",headers:{Authorization:"Bearer "+user.token,"Content-Type":"application/json"},body:JSON.stringify({case_id:caseId,request:String(body.request||"Analyze this case and produce an evidence-cited investigation report.")})});
  const result=await response.json();return send(res,response.status,result);
 }catch(e){console.error("SentinelX agent API",e);return send(res,500,{error:"Agent request failed. Check case access and service configuration."});}
}