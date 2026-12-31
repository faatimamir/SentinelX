import { requireDemoSession, db, DEMO_OWNER_ID } from "./_lib/demo-auth.mjs";
function send(res,status,data){res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(data));}
export default async function handler(req,res){
 if(req.method!=="POST"&&req.method!=="GET")return send(res,405,{error:"Method not allowed."});
 try{
  const user=requireDemoSession(req);if(!user)return send(res,401,{error:"Enter the demo password to continue."});
  if(req.method==="GET"){
   const rows=await db("sentinelx_activity?select=id,event_type,occurred_at,source_ip,metadata&order=occurred_at.desc&limit=100");
   return send(res,200,{activity:rows});
  }
  const body=req.body&&typeof req.body==="object"?req.body:{};
  const allowed=new Set(["login_success","login_failed","logout","page_view","case_created","evidence_uploaded","investigation_started","investigation_completed","report_exported","resource_accessed","password_reset_requested"]);
  if(!allowed.has(body.event_type))return send(res,400,{error:"Unsupported activity event."});
  const row={owner_id:DEMO_OWNER_ID,event_type:body.event_type,source_ip:(req.headers["x-forwarded-for"]||"").split(",")[0].trim().slice(0,64)||null,user_agent:String(req.headers["user-agent"]||"").slice(0,500),session_id:String(body.session_id||"").slice(0,120)||null,metadata:body.metadata&&typeof body.metadata==="object"?body.metadata:{}};
  await db("sentinelx_activity",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify(row)});
  return send(res,201,{ok:true});
 }catch(e){console.error("Activity API error",e);return send(res,500,{error:"Activity service unavailable."});}
}