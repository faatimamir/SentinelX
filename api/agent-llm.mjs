const MODEL = "gemini-3.5-flash-lite";
const MAX_REQUEST_CHARS = 350_000;

function json(res,status,data){
  res.statusCode=status;
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","no-store");
  res.end(JSON.stringify(data));
}
function textOf(content){
  if(typeof content==="string")return content;
  if(Array.isArray(content))return content.map(part=>typeof part==="string"?part:part?.text||"").join("\n");
  return content==null?"":JSON.stringify(content);
}
function toGeminiMessages(messages){
  const contents=[];
  let system="";
  for(const message of (Array.isArray(messages)?messages:[])){
    const role=message?.role||"user";
    if(role==="system"||role==="developer"){system+=(system?"\n\n":"")+textOf(message.content);continue;}
    if(role==="tool"){
      let result=textOf(message.content);
      try{result=JSON.parse(result);}catch{}
      contents.push({role:"user",parts:[{functionResponse:{name:String(message.name||"tool").replace(/[^a-zA-Z0-9_]/g,"_"),response:{result}}}]});
      continue;
    }
    if(role==="assistant"&&Array.isArray(message.tool_calls)){
      const parts=[];
      const content=textOf(message.content);
      if(content)parts.push({text:content});
      for(const call of message.tool_calls){
        const fn=call?.function||{};
        let args={};try{args=JSON.parse(fn.arguments||"{}");}catch{}
        parts.push({functionCall:{name:String(fn.name||"tool").replace(/[^a-zA-Z0-9_]/g,"_"),args}});
      }
      if(parts.length)contents.push({role:"model",parts});
      continue;
    }
    const content=textOf(message.content);
    if(content)contents.push({role:role==="assistant"?"model":"user",parts:[{text:content}]});
  }
  return {contents,system};
}
function geminiSchema(schema){
  if(!schema||typeof schema!=="object")return {type:"OBJECT",properties:{}};
  const allowed=new Set(["type","description","properties","required","items","enum","format","nullable"]);
  const out={};
  for(const [key,value] of Object.entries(schema)){
    if(!allowed.has(key))continue;
    if(key==="type"&&typeof value==="string")out.type=value.toUpperCase();
    else if(key==="properties"&&value&&typeof value==="object"){
      out.properties={};
      for(const [name,child] of Object.entries(value))out.properties[name]=geminiSchema(child);
    }else if(key==="items")out.items=geminiSchema(value);
    else out[key]=value;
  }
  if(!out.type)out.type="OBJECT";
  return out;
}
function functionDeclarations(tools){
  return (Array.isArray(tools)?tools:[]).map(item=>item?.function).filter(fn=>fn?.name).slice(0,32).map(fn=>({
    name:String(fn.name).replace(/[^a-zA-Z0-9_]/g,"_").slice(0,64),
    description:String(fn.description||"").slice(0,1000),
    parameters:geminiSchema(fn.parameters)
  }));
}
async function authenticate(req){
  const authorization=req.headers.authorization||"";
  if(!authorization.startsWith("Bearer "))return false;
  const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_ANON_KEY;
  if(!url||!key)return false;
  const response=await fetch(url.replace(/\/$/,"")+"/auth/v1/user",{
    headers:{apikey:key,Authorization:authorization}
  });
  return response.ok;
}
function sse(res,payload){res.write("data: "+JSON.stringify(payload)+"\n\n");}
export default async function handler(req,res){
  if(req.method!=="POST")return json(res,405,{error:"Method not allowed."});
  try{
    if(!await authenticate(req))return json(res,401,{error:"Sign in to use the SentinelX agent network."});
    const apiKey=process.env.GEMINI_API_KEY;
    if(!apiKey)return json(res,503,{error:"Gemini is not configured on the server."});
    const body=req.body&&typeof req.body==="object"?req.body:{};
    if(JSON.stringify(body).length>MAX_REQUEST_CHARS)return json(res,413,{error:"This agent request is too large. Narrow the question or inspect a smaller evidence set."});
    const {contents,system}=toGeminiMessages(body.messages);
    if(!contents.length)return json(res,400,{error:"The agent request contains no messages."});
    const declarations=functionDeclarations(body.tools);
    const payload={
      contents,
      generationConfig:{temperature:0.2,maxOutputTokens:3500},
      ...(system?{systemInstruction:{parts:[{text:system.slice(0,24000)}]}}:{}),
      ...(declarations.length?{tools:[{functionDeclarations:declarations}],toolConfig:{functionCallingConfig:{mode:"AUTO"}}}:{})
    };
    const upstream=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+MODEL+":generateContent",{
      method:"POST",
      headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},
      body:JSON.stringify(payload)
    });
    const data=await upstream.json().catch(()=>({}));
    if(!upstream.ok){
      const providerError=data?.error||{};
      const providerMessage=String(providerError.message||"Unknown Gemini API error").slice(0,500);
      const providerStatus=String(providerError.status||"").slice(0,80);
      const providerCode=Number(providerError.code)||upstream.status;
      console.error("Gemini agent proxy error:",JSON.stringify({http_status:upstream.status,code:providerCode,status:providerStatus,message:providerMessage,model:MODEL}));
      const quotaError=upstream.status===429||providerStatus==="RESOURCE_EXHAUSTED";
      const unavailable=upstream.status===404||providerStatus==="NOT_FOUND";
      const message=unavailable
        ?"The configured Gemini model "+MODEL+" is unavailable for this API key. Check model access in Google AI Studio."
        :quotaError
          ?"Gemini quota or rate limit reached for "+MODEL+". Check the model's quota and billing in Google AI Studio."
          :"Gemini request failed ("+upstream.status+") for "+MODEL+": "+providerMessage;
      return json(res,502,{error:message,model:MODEL,provider_status:upstream.status,provider_code:providerCode});
    }
    const candidate=data?.candidates?.[0];
    const parts=candidate?.content?.parts||[];
    const messageText=parts.filter(part=>typeof part.text==="string").map(part=>part.text).join("");
    const calls=parts.filter(part=>part.functionCall?.name).map((part,index)=>({
      index,
      id:"call_"+Date.now().toString(36)+"_"+index,
      type:"function",
      function:{name:part.functionCall.name,arguments:JSON.stringify(part.functionCall.args||{})}
    }));
    const id="chatcmpl_sentinelx_"+Date.now().toString(36);
    res.statusCode=200;
    res.setHeader("Content-Type","text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control","no-cache, no-transform");
    res.setHeader("Connection","keep-alive");
    res.setHeader("X-Accel-Buffering","no");
    sse(res,{id,object:"chat.completion.chunk",created:Math.floor(Date.now()/1000),model:MODEL,choices:[{index:0,delta:{role:"assistant"},finish_reason:null}]});
    const delta={};
    if(messageText)delta.content=messageText;
    if(calls.length)delta.tool_calls=calls;
    if(Object.keys(delta).length)sse(res,{id,object:"chat.completion.chunk",created:Math.floor(Date.now()/1000),model:MODEL,choices:[{index:0,delta,finish_reason:null}]});
    const usage=data?.usageMetadata;
    sse(res,{id,object:"chat.completion.chunk",created:Math.floor(Date.now()/1000),model:MODEL,choices:[{index:0,delta:{},finish_reason:calls.length?"tool_calls":"stop"}],...(usage?{usage:{prompt_tokens:usage.promptTokenCount||0,completion_tokens:usage.candidatesTokenCount||0,total_tokens:usage.totalTokenCount||0}}:{})});
    res.write("data: [DONE]\n\n");
    return res.end();
  }catch(error){
    console.error("SentinelX agent proxy:",error?.message||"unknown error");
    if(!res.headersSent)return json(res,500,{error:"The SentinelX agent request failed. Please retry."});
    return res.end();
  }
}
