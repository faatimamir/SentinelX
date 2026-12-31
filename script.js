import { App, setAgentContext } from "./agent-tools.js";
const SUPABASE_URL="https://mijajipvnssqcfjbeton.supabase.co";
const SUPABASE_KEY="sb_publishable_uGpNv-IpZasIUGirSjCFUQ_5uP6Z8bV";
const SESSION_KEY="sentinelx.auth.session";
const FAILED_KEY="sentinelx.failed.signins";
let session=null, cases=[], selectedCase=null, selectedEvents=[], currentReports=[], lastUploadedFiles=[];
const $=id=>document.getElementById(id);
const escapeHtml=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function showAuth(message="",mode="signin"){ $("auth-screen").hidden=false;$("app-shell").hidden=true;$("auth-title").textContent=mode==="signup"?"Create your account":"Sign in to SentinelX";$("auth-submit").textContent=mode==="signup"?"Create account":"Sign in";$("auth-toggle").textContent=mode==="signup"?"Already have an account? Sign in":"New here? Create an account";$("auth-message").textContent=message;$("auth-form").dataset.mode=mode;}
function showApp(){ $("auth-screen").hidden=true;$("app-shell").hidden=false;$("user-email").textContent=session?.user?.email||"";}
function saveSession(s){session=s;if(s){if(!s.expires_at)s.expires_at=Math.floor(Date.now()/1000)+Number(s.expires_in||3600);localStorage.setItem(SESSION_KEY,JSON.stringify(s));}else localStorage.removeItem(SESSION_KEY);}
function authHeaders(){return {apikey:SUPABASE_KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"};}
async function authRequest(path,body){const r=await fetch(SUPABASE_URL+"/auth/v1/"+path,{method:"POST",headers:{apikey:SUPABASE_KEY,"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.msg||data.message||data.error_description||data.error||"Authentication failed.");return data;}
async function ensureSession(){if(!session)throw new Error("Sign in required.");if(Number(session.expires_at||0)>Math.floor(Date.now()/1000)+60)return;if(!session.refresh_token)throw new Error("Your session expired. Please sign in again.");const refreshed=await authRequest("token?grant_type=refresh_token",{refresh_token:session.refresh_token});session={...session,...refreshed,user:refreshed.user||session.user};saveSession(session);}
async function api(path,options={}){await ensureSession();const r=await fetch(path,{...options,headers:{...(options.headers||{}),Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"}});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||"Request failed ("+r.status+").");return data;}
setAgentContext({getSelectedCase:()=>selectedCase,getSelectedEvents:()=>selectedEvents,api});
const sessionId=()=>{let id=sessionStorage.getItem("sentinelx.session.id");if(!id){id=crypto.randomUUID();sessionStorage.setItem("sentinelx.session.id",id);}return id;};
async function track(event_type,metadata={}){try{await api("/api/activity",{method:"POST",body:JSON.stringify({event_type,metadata,session_id:sessionId()})});}catch(e){console.warn("Activity could not be recorded",e.message);}}
function parseCsv(text){const rows=[];let row=[],field="",quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}else if(c==='"')quoted=true;else if(c===","){row.push(field);field="";}else if(c==="\n"){row.push(field);if(row.some(x=>x.trim()!==""))rows.push(row);row=[];field="";}else if(c!=="\r")field+=c;}row.push(field);if(row.some(x=>x.trim()!==""))rows.push(row);if(rows.length<2)throw new Error("CSV needs a header row and at least one event.");const headers=rows.shift().map(x=>x.trim());return rows.map(values=>Object.fromEntries(headers.map((h,i)=>[h,values[i]??""])));}
async function parseFile(file){const ext=file.name.split(".").pop().toLowerCase(),text=await file.text();if(ext==="csv")return parseCsv(text);if(ext==="json"){const data=JSON.parse(text);return Array.isArray(data)?data:(Array.isArray(data.events)?data.events:[data]);}if(ext==="jsonl"||ext==="ndjson")return text.split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));throw new Error("Choose a CSV, JSON or JSONL file.");}
function renderCases(){
 $("case-badge").textContent=cases.length+" saved";
 $("case-list").innerHTML=cases.length?cases.map(item=>'<button class="case-item '+(selectedCase?.id===item.id?"selected":"")+'" data-case="'+item.id+'"><span class="case-item-main"><b>'+escapeHtml(item.title)+'</b><small>'+escapeHtml(item.source_filename)+' · '+new Date(item.created_at).toLocaleDateString()+'</small></span><span class="case-item-count">'+Number(item.event_count||0).toLocaleString()+' events</span></button>').join(""):'<div class="empty-state">No saved investigations yet. Your completed investigations will appear here.</div>';
 document.querySelectorAll("[data-case]").forEach(button=>button.addEventListener("click",()=>selectCase(button.dataset.case)));
}

async function loadCases(){const data=await api("/api/cases");cases=data.cases||[];renderCases();if(selectedCase){const still=cases.find(c=>c.id===selectedCase.id);if(still)await selectCase(still.id,false);else selectedCase=null;}}
async function selectCase(id,logView=true){
 const data=await api("/api/cases?id="+encodeURIComponent(id));
 selectedCase=data.case;selectedEvents=data.events||[];currentReports=data.reports||[];
 $("results-panel").hidden=false;
 $("agent-section").hidden=false;
 $("selected-evidence").hidden=false;
 $("selected-title").textContent=selectedCase.title;
 const sourceFiles=Array.isArray(selectedCase.metadata?.files)?selectedCase.metadata.files:[];
 const names=sourceFiles.map(file=>file.filename);
 $("selected-description").textContent=(names.length?names.join(", "):selectedCase.source_filename)+" · "+Number(selectedCase.event_count||selectedEvents.length).toLocaleString()+" events · "+new Date(selectedCase.created_at).toLocaleString();
 $("event-preview").innerHTML=selectedEvents.slice(0,12).map(event=>'<div class="event-row"><time>'+(event.event_time?new Date(event.event_time).toLocaleString():"No timestamp")+'</time><b>'+escapeHtml(event.event_type)+'</b><span>'+escapeHtml(JSON.stringify(event.raw).slice(0,180))+'</span></div>').join("")+(selectedEvents.length>12?'<p class="panel-note">Showing 12 of '+selectedEvents.length.toLocaleString()+' loaded events.</p>':"");
 $("report-subtitle").textContent=selectedCase.title+" · "+(names.length||1)+" file(s) · "+Number(selectedCase.event_count||selectedEvents.length).toLocaleString()+" events";
 renderCases();
 if(currentReports[0])renderReport(currentReports[0]);
 else{$("report-state").textContent="NO REPORT";$("report-content").className="empty-state";$("report-content").textContent="No saved report is available for this investigation.";}
 if(logView)track("resource_accessed",{resource:"case",case_id:id});
}

function renderReport(r){if(!r)return;$("report-state").textContent="SAVED REPORT";const findings=Array.isArray(r.findings)?r.findings:[];$("report-content").className="report-body";$("report-content").innerHTML='<h4>'+escapeHtml(r.title)+'</h4><p>'+escapeHtml(r.summary)+'</p><h4>Findings</h4><ul>'+findings.map(x=>'<li>'+escapeHtml(x)+'</li>').join("")+'</ul><p><b>Limitations:</b> '+escapeHtml(r.limitations)+'</p><small>'+escapeHtml(r.created_at)+'</small><button class="secondary-btn" id="export-report">Export report</button>';$("export-report").addEventListener("click",()=>{const blob=new Blob([r.title+"\n\n"+r.summary+"\n\nFindings\n"+findings.map(x=>"- "+x).join("\n")+"\n\nLimitations\n"+r.limitations],{type:"text/plain"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="sentinelx-report.txt";a.click();URL.revokeObjectURL(a.href);track("report_exported",{report_id:r.id});});}
async function uploadCase(e){
 e.preventDefault();
 const button=$("upload-btn"),files=[...$("event-file").files];
 if(!files.length)return;
 if(files.length>30){$("upload-message").textContent="Choose up to 30 files per investigation.";return;}
 button.disabled=true;button.dataset.busy="true";$("upload-message").textContent="Step 1 of 3 · Checking "+files.length+" file(s)…";
 try{
  const parsedFiles=[];let total=0;
  for(const file of files){
   const events=await parseFile(file);
   if(!events.length)throw new Error(file.name+" contains no event records.");
   if(events.some(x=>!x||typeof x!=="object"||Array.isArray(x)))throw new Error(file.name+": every event must be a JSON object or CSV row.");
   total+=events.length;
   parsedFiles.push({filename:file.name,format:file.name.split(".").pop().toLowerCase(),events});
  }
  if(total>5000)throw new Error("These files contain "+total.toLocaleString()+" events. The combined limit is 5,000 events per investigation.");
  $("upload-message").textContent="Step 2 of 3 · Uploading "+files.length+" files ("+total.toLocaleString()+" events)…";
  const merged=parsedFiles.flatMap(file=>file.events.map(event=>({...event,_sentinelx_source_file:file.filename,_sentinelx_source_format:file.format})));
  const title=$("case-title").value.trim()||"Investigation · "+new Date().toLocaleDateString();
  const data=await api("/api/cases",{method:"POST",body:JSON.stringify({title,files:parsedFiles.map(({filename,format,events})=>({filename,format,event_count:events.length})),events:merged})});
  await track("evidence_uploaded",{case_id:data.case.id,event_count:data.events_ingested,file_count:files.length,filenames:files.map(x=>x.name)});
  $("upload-message").textContent="Step 3 of 3 · Your files are uploaded. Generating one combined report…";
  lastUploadedFiles=files.map(file=>({name:file.name,size:file.size}));$("upload-form").reset();renderSelectedFiles(lastUploadedFiles);$("results-panel").hidden=false;
  await loadCases();await selectCase(data.case.id,false);
  await investigate();
 }catch(err){$("upload-message").textContent=err.message;}
 finally{button.dataset.busy="false";button.disabled=!$("event-file").files.length;}
}
function renderSelectedFiles(items){
 const files=items||[...$("event-file").files];
 $("selected-files").hidden=!files.length;
 $("file-count").textContent=files.length+" file"+(files.length===1?"":"s")+" selected";
 $("file-list").innerHTML=files.length?files.map(file=>'<span class="file-chip"><span>'+escapeHtml(file.name||file.filename)+'</span><small>'+(((file.size||0)/1024).toFixed(1))+' KB</small></span>').join(""):"";
 $("upload-btn").disabled=!files.length||$("upload-btn").dataset.busy==="true";
 $("drop-zone").classList.toggle("has-files",files.length>0);
}

async function investigate(){
 if(!selectedCase)return;
 $("results-panel").hidden=false;
 $("report-state").textContent="ANALYZING";
 $("report-subtitle").textContent="SentinelX is reviewing your combined evidence.";
 $("report-content").className="empty-state report-loading";
 $("report-content").textContent="Analyzing "+selectedEvents.length.toLocaleString()+" events with Gemini. This may take a little while…";
 $("result-summary").hidden=false;
 $("result-summary").textContent="Reviewing "+selectedEvents.length.toLocaleString()+" events across "+(selectedCase.metadata?.files?.length||1)+" file(s)…";
 await track("investigation_started",{case_id:selectedCase.id});
 try{
  const data=await api("/api/investigate",{method:"POST",body:JSON.stringify({case_id:selectedCase.id})});
  renderReport(data.report);
  const severity=(data.analysis?.severity||"review required").toUpperCase();
  $("report-subtitle").textContent="Analysis complete. Review the findings below.";
  $("result-summary").textContent="COMPLETE  ·  "+selectedEvents.length.toLocaleString()+" events  ·  "+(selectedCase.metadata?.files?.length||1)+" files  ·  "+severity+" severity";
  await track("investigation_completed",{case_id:selectedCase.id,run_id:data.run?.id,severity:data.analysis?.severity});
 }catch(error){
  $("report-state").textContent="NEEDS ATTENTION";
  $("report-subtitle").textContent="Your uploaded files are saved, but the analysis could not finish.";
  $("report-content").className="empty-state";
  $("report-content").textContent=error.message;
  $("result-summary").textContent="Analysis could not be completed. Your evidence is saved; select the files again to start a new report.";
 }
}

async function start(){try{const raw=localStorage.getItem(SESSION_KEY);if(!raw){showAuth();return;}session=JSON.parse(raw);const r=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+session.access_token}});if(!r.ok)throw new Error("Session expired");session.user=await r.json();saveSession(session);showApp();await loadCases();await track("page_view",{page:"overview"});}catch(e){saveSession(null);showAuth("Please sign in to continue.");}}
$("auth-form").addEventListener("submit",async e=>{e.preventDefault();const mode=$("auth-form").dataset.mode,email=$("auth-email").value.trim(),password=$("auth-password").value;$("auth-submit").disabled=true;$("auth-message").textContent="Please wait…";try{if(mode==="signup"){const data=await authRequest("signup",{email,password});if(!data.access_token){$("auth-message").textContent="Email confirmation is still enabled. Disable Confirm email in Supabase Auth settings, then try again.";return;}session={...data,user:data.user};saveSession(session);}else{const data=await authRequest("token?grant_type=password",{email,password});session={...data,user:data.user};saveSession(session);}showApp();await track("login_success",{auth_method:"email_password"});const failed=Number(localStorage.getItem(FAILED_KEY)||"0");for(let i=0;i<failed;i++)await track("login_failed",{observed_on_this_browser:true,sequence:i+1});localStorage.removeItem(FAILED_KEY);await loadCases();}catch(err){if(mode==="signin"){const count=Number(localStorage.getItem(FAILED_KEY)||"0");localStorage.setItem(FAILED_KEY,String(Math.min(count+1,10)));} $("auth-message").textContent=err.message;}finally{$("auth-submit").disabled=false;}});
$("auth-toggle").addEventListener("click",()=>showAuth("",$("auth-form").dataset.mode==="signup"?"signin":"signup"));
$("sign-out").addEventListener("click",async()=>{await track("logout");try{await fetch(SUPABASE_URL+"/auth/v1/logout",{method:"POST",headers:authHeaders()});}catch{}saveSession(null);session=null;selectedCase=null;showAuth("You have signed out.");});
window.sentinelxGetAgentHeaders=async()=>{await ensureSession();return {Authorization:"Bearer "+session.access_token};};function setUploadFiles(files){
 const accepted=[...files].filter(file=>/\.(csv|json|jsonl|ndjson)$/i.test(file.name));
 if(accepted.length!==files.length){$("upload-message").textContent="Some files were skipped. Choose CSV, JSON or JSONL files only.";}
 if(accepted.length>30){$("upload-message").textContent="Choose up to 30 files per investigation.";return;}
 const transfer=new DataTransfer();accepted.forEach(file=>transfer.items.add(file));$("event-file").files=transfer.files;lastUploadedFiles=[];renderSelectedFiles();
}
$("event-file").addEventListener("change",()=>{lastUploadedFiles=[];renderSelectedFiles();});
$("clear-files").addEventListener("click",()=>{$("event-file").value="";lastUploadedFiles=[];$("upload-message").textContent="";renderSelectedFiles();});
const dropZone=$("drop-zone");
["dragenter","dragover"].forEach(type=>dropZone.addEventListener(type,event=>{event.preventDefault();dropZone.classList.add("dragging");}));
["dragleave","drop"].forEach(type=>dropZone.addEventListener(type,event=>{event.preventDefault();dropZone.classList.remove("dragging");}));
dropZone.addEventListener("drop",event=>setUploadFiles(event.dataTransfer.files));
$("upload-form").addEventListener("submit",uploadCase);
$("refresh-cases").addEventListener("click",loadCases);
start();
