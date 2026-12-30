const MAX_EVENTS = 5000;
const MAX_BODY_CHARS = 4_000_000;

function response(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase is not configured.");
  return { url: url.replace(/\/$/, ""), key };
}

async function authenticate(req) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7);
  const { url, key } = config();
  const r = await fetch(url + "/auth/v1/user", { headers:{ apikey:key, Authorization:"Bearer " + token } });
  if (!r.ok) return null;
  const user = await r.json();
  return user?.id ? { id:user.id, token } : null;
}

async function db(user, path, options = {}) {
  const { url, key } = config();
  const r = await fetch(url + "/rest/v1/" + path, {
    ...options,
    headers:{
      apikey:key,
      Authorization:"Bearer " + user.token,
      "Content-Type":"application/json",
      ...(options.headers || {})
    }
  });
  const body = await r.text();
  if (!r.ok) throw new Error("Database request failed (" + r.status + "): " + body.slice(0,400));
  return body ? JSON.parse(body) : null;
}

function validEvent(item) {
  return item && typeof item === "object" && !Array.isArray(item);
}

export default async function handler(req,res) {
  if (req.method !== "GET" && req.method !== "POST") return response(res,405,{error:"Method not allowed."});
  try {
    const user = await authenticate(req);
    if (!user) return response(res,401,{error:"Sign in to access your investigations."});
    if (req.method === "GET") {
      const cases = await db(user,"sentinelx_cases?select=id,title,source_filename,source_format,status,event_count,created_at,updated_at&order=created_at.desc&limit=100");
      const caseId = String(req.query?.id || "");
      if (!caseId) return response(res,200,{cases});
      const [selected,events,reports] = await Promise.all([
        db(user,"sentinelx_cases?id=eq."+encodeURIComponent(caseId)+"&select=id,title,source_filename,source_format,status,event_count,created_at"),
        db(user,"sentinelx_events?case_id=eq."+encodeURIComponent(caseId)+"&select=id,event_time,event_type,raw,normalized&order=event_time.asc.nullslast&limit=5000"),
        db(user,"sentinelx_case_reports?case_id=eq."+encodeURIComponent(caseId)+"&select=id,run_id,title,summary,findings,limitations,created_at&order=created_at.desc&limit=50")
      ]);
      if (!selected?.length) return response(res,404,{error:"Case not found."});
      return response(res,200,{case:selected[0],events,reports});
    }
    const body = req.body && typeof req.body === "object" ? req.body : {};
    if (JSON.stringify(body).length > MAX_BODY_CHARS) return response(res,413,{error:"Upload is too large. Split the log file into smaller files."});
    const title = String(body.title || body.filename || "Untitled investigation").trim().slice(0,180);
    const filename = String(body.filename || "uploaded-events").slice(0,255);
    const format = String(body.format || "").toLowerCase();
    const events = Array.isArray(body.events) ? body.events : [];
    if (!title || !["csv","json","jsonl","ndjson"].includes(format)) return response(res,400,{error:"Provide a title and a CSV, JSON or JSONL file."});
    if (!events.length || events.length > MAX_EVENTS || !events.every(validEvent)) return response(res,400,{error:"Upload must contain between 1 and "+MAX_EVENTS+" valid event objects."});

    const cases = await db(user,"sentinelx_cases?select=id,title,source_filename,source_format,status,event_count,created_at",{
      method:"POST",headers:{Prefer:"return=representation"},
      body:JSON.stringify({owner_id:user.id,title,source_filename:filename,source_format:format,status:"ready",event_count:events.length,metadata:{ingested_at:new Date().toISOString()}})
    });
    const record = cases?.[0];
    if (!record) throw new Error("Could not create the case.");
    try {
      for (let offset=0; offset<events.length; offset+=200) {
        const batch = events.slice(offset,offset+200).map((raw,index)=>{
          const normalized = raw.normalized && typeof raw.normalized==="object" ? raw.normalized : {};
          const timeValue = normalized.timestamp || normalized.time || normalized.datetime || normalized.event_time || normalized["@timestamp"] || raw.timestamp || raw.time || raw.datetime || raw.event_time || raw["@timestamp"];
          const parsed = timeValue ? new Date(timeValue) : null;
          const eventTime = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null;
          const type = String(normalized.event_type || normalized.type || normalized.action || normalized.event || raw.event_type || raw.type || raw.action || raw.event || "unknown").slice(0,160);
          const hash = String(raw._sentinelx_hash || record.id+"-"+(offset+index)).slice(0,128);
          const clean = {...raw}; delete clean._sentinelx_hash;
          return {case_id:record.id,owner_id:user.id,event_time:eventTime,event_type:type,raw:clean,normalized:{timestamp:eventTime,event_type:type},event_hash:hash};
        });
        await db(user,"sentinelx_events",{method:"POST",headers:{Prefer:"return=minimal"},body:JSON.stringify(batch)});
      }
    } catch (error) {
      await db(user,"sentinelx_cases?id=eq."+record.id,{method:"DELETE"});
      throw error;
    }
    return response(res,201,{ok:true,case:record,events_ingested:events.length});
  } catch(error) {
    console.error("SentinelX cases API:",error);
    return response(res,500,{error:"Could not process this request. Check your sign-in and Supabase configuration."});
  }
}
