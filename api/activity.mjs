function send(res,status,data){res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(data));}
function cfg(){const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY;if(!url||!key)throw new Error("Supabase configuration missing");return{url:url.replace(/\/$/,""),key};}
async function userFrom(req){const a=req.headers.authorization||"";if(!a.startsWith("Bearer "))return null;const token=a.slice(7),{url,key}=cfg();const r=await fetch(url+"/auth/v1/user",{headers:{apikey:key,Authorization:"Bearer "+token}});if(!r.ok)return null;const u=await r.json();return u?.id?{id:u.id,token}:null;}
export default async function handler(req,res){
 if(req.method!=="POST" && req.method!=="GET")return send(res,405,{error:"Method not allowed."});
 try{
  const user=await userFrom(req);if(!user)return send(res,401,{error:"Sign in required."});
  const {url,key}=cfg();\n  if(req.method==="GET"){const r=await fetch(url+"/rest/v1/sentinelx_activity?select=id,event_type,occurred_at,source_ip,metadata&order=occurred_at.desc&limit=100",{headers:{apikey:key,Authorization:"Bearer "+user.token}});const rows=await r.json();if(!r.ok)return send(res,500,{error:"Could not load activity."});return send(res,200,{activity:rows});}\n  const body=req.body&&typeof req.body==="object"?req.body:{};
  const allowed=new Set(["login_success","logout","page_view","case_created","evidence_uploaded","investigation_started","investigation_completed","report_exported","resource_accessed","password_reset_requested"]);
  if(!allowed.has(body.event_type))return send(res,400,{error:"Unsupported activity event."});
  const {url,key}=cfg();
  const row={owner_id:user.id,event_type:body.event_type,source_ip:(req.headers["x-forwarded-for"]||"").split(",")[0].trim().slice(0,64)||null,user_agent:String(req.headers["user-agent"]||"").slice(0,500),session_id:String(body.session_id||"").slice(0,120)||null,metadata:body.metadata&&typeof body.metadata==="object"?body.metadata:{}};
  const r=await fetch(url+"/rest/v1/sentinelx_activity",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+user.token,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(row)});
  if(!r.ok){console.error("Activity insert failed",r.status,await r.text());return send(res,500,{error:"Could not record activity."});}
  return send(res,201,{ok:true});
 }catch(e){console.error("Activity API error",e);return send(res,500,{error:"Activity service unavailable."});}
}