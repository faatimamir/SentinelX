import { timingSafeEqual } from "node:crypto";
import { hasDemoSession, setDemoCookie, clearDemoCookie } from "./_lib/demo-auth.mjs";
function send(res,status,data){res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(data));}
function same(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y);}
export default async function handler(req,res){
 if(req.method==="GET")return send(res,200,{authenticated:hasDemoSession(req)});
 if(req.method==="DELETE"){clearDemoCookie(res);return send(res,200,{ok:true});}
 if(req.method!=="POST")return send(res,405,{error:"Method not allowed."});
 const expected=process.env.SENTINELX_PASSWORD;
 if(!expected)return send(res,503,{error:"Demo password is not configured in Vercel."});
 const password=String(req.body?.password||"");
 if(!same(password,expected))return send(res,401,{error:"Incorrect password."});
 setDemoCookie(res);return send(res,200,{ok:true});
}
