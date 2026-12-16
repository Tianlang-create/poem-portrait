/* ══════════════════════════════════════════════════════════════
   诗镜 · client.js · OpenAI 兼容客户端（含容错 / JSON 修复 / 绘图）
   ══════════════════════════════════════════════════════════════ */
window.PM = window.PM || {};
PM.Client = (function(){

const LOCAL_PROXY = 'http://127.0.0.1:5177/api/proxy';

function joinUrl(base, path){
  base=String(base||'').replace(/\/+$/,'');
  if(/\/(v1|v\d+|compatible-mode|api\/paas\/v4)$/.test(base)) return base+path;
  if(/openai\.com$|anthropic\.com$|volces\.com\/api$/.test(base)) return base+'/v1'+path;
  return base+path;
}
function proxyable(){
  if(!PM.cfg.useProxy) return false;
  return !/^https?:\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0):/.test(PM.cfg.baseUrl||'');
}
async function localProxyAlive(){
  try{ const r=await fetch('http://127.0.0.1:5177/api/ping',{method:'GET'}); return r.ok; }
  catch(e){ return false; }
}

/* ── 通用 fetch（带超时 / 代理 / 可读错误） ── */
async function request(url, body, headers, timeoutS, wantProxy){
  const ctl=new AbortController();
  const t=setTimeout(()=>ctl.abort(), Math.max(15,(timeoutS||180))*1000);
  const doFetch=(u,opt)=>fetch(u,Object.assign({method:'POST',headers,body:JSON.stringify(body),signal:ctl.signal},opt||{}));
  try{
    if(wantProxy){
      try{
        const r=await doFetch(LOCAL_PROXY,{method:'POST',headers:{'Content-Type':'application/json','X-Target-Url':url},body:JSON.stringify(body),signal:ctl.signal});
        if(r.ok) return r;
        if(r.status>=500) throw await mkErr(r,'proxy');
      }catch(e){ if(e && e.__pm) { clearTimeout(t); throw e; }
        // 代理不可用 → 回落直连
      }
    }
    const r=await doFetch(url,{headers});
    if(!r.ok) throw await mkErr(r,'direct');
    return r;
  } finally { clearTimeout(t); }
}
async function mkErr(r,via){
  let detail=''; try{ detail=(await r.text()).slice(0,400); }catch(e){}
  const e=new Error(`HTTP ${r.status} · ${detail||r.statusText}`);
  e.status=r.status; e.code='HTTP'; e.__pm=true; e.via=via;
  if(r.status===401||r.status===403) e.hint='Key 无效或没有该模型权限。';
  else if(r.status===404) e.hint='Base URL 或模型名有误（检查是否要带 /v1）。';
  else if(r.status===429) e.hint='限流或额度不足，稍后再试或换模型。';
  else if(r.status>=500) e.hint='服务端故障，可切「内置」镜法先出一版。';
  return e;
}

/* ── 健壮的 JSON 抽取 ── */
function extractJSON(raw){
  if(raw==null) throw new Error('模型返回为空');
  if(typeof raw==='object') return raw;
  let s=String(raw).trim();
  s=s.replace(/^```(?:json|JSON)?\s*/,'').replace(/```\s*$/,'');
  // 直接试
  try{ return JSON.parse(s); }catch(e){}
  // 截取最外层大括号
  const i=s.indexOf('{'); const j=s.lastIndexOf('}');
  if(i>=0&&j>i){ const seg=s.slice(i,j+1);
    for(const cand of [seg, repair(seg)]){ try{ return JSON.parse(cand); }catch(e){} } }
  // 逐层收缩
  if(i>=0){ let depth=0, end=-1, inStr=false, esc=false;
    for(let k=i;k<s.length;k++){ const c=s[k];
      if(inStr){ if(esc) esc=false; else if(c==='\\') esc=true; else if(c==='"') inStr=false; continue; }
      if(c==='"') inStr=true; else if(c==='{') depth++; else if(c==='}'){ depth--; if(depth===0){ end=k; break; } } }
    if(end>0){ const seg=s.slice(i,end+1);
      for(const cand of [seg, repair(seg)]){ try{ return JSON.parse(cand); }catch(e){} } } }
  const e=new Error('模型输出不是合法 JSON（可能被 max_tokens 截断）。建议：改用更强的模型、把「剖析深度」调为「略览」、或把 Max Tokens 提到 12000 以上。');
  e.raw=s.slice(0,600); throw e;
}
function repair(s){
  return s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,' ')
    .replace(/,\s*([}\]])/g,'$1')                     // 尾逗号
    .replace(/([{,]\s*)([A-Za-z_\u4e00-\u9fff][\w\u4e00-\u9fff]*)\s*:/g,'$1"$2":') // 无引号键
    .replace(/''/g,'""')
    .replace(/\}\s*\{/g,'},{')
    .replace(/\]\s*\[/g,'],[')
    .replace(/\}\s*"/g,'},"');                        // 对象间漏逗号（尽力）
}

/* ── 补全 ── */
async function chat(messages, opts={}){
  const cfg=PM.cfg;
  if(!cfg.baseUrl||!cfg.apiKey){ const e=new Error('未配置 API'); e.code='NOCFG'; throw e; }
  const url=joinUrl(cfg.baseUrl,'/chat/completions');
  const useProxy = proxyable() && await localProxyAlive();
  const headers={'Content-Type':'application/json','Authorization':'Bearer '+cfg.apiKey};
  const maxHood=Number(opts.maxTokens||cfg.maxTokens||8000);
  /* DeepSeek 判定：按 baseUrl 或模型名（经本机代理时 url 是 127.0.0.1，故不能只看 url） */
  const isDeepseek = /api\.deepseek\.com/.test(cfg.baseUrl||'')
    || /deepseek/i.test(String(cfg.model||''));
  const mkBody=(json, maxTok, thinking)=>{
    const body={ model:cfg.model||'gpt-4o', messages, temperature:Number(cfg.temperature??0.8),
      max_tokens:Number(maxTok), stream:false };
    if(json) body.response_format={type:'json_object'};
    /* DeepSeek 新版默认开思考模式，思考 token 会先吃掉 max_tokens 预算导致正文截断——结构化出卷改为关闭思考，预算全给 JSON 正文 */
    if(thinking) body.thinking={type:'disabled'};
    return body;
  };
  const jsonWanted = opts.json || cfg.jsonMode;
  /* 候选请求体队列：先按需出「json_object / 关思考 / 大预算」，端点不认某参数时报 400 会在循环里按需补发简化版 */
  const q=[];
  const seen=new Set();
  const add=(json,tok,thinking)=>{
    const k=[json,tok,thinking].join('|');
    if(seen.has(k)) return; seen.add(k); q.push(mkBody(json,tok,thinking));
  };
  add(jsonWanted, maxHood, isDeepseek);
  if(isDeepseek) add(jsonWanted, maxHood, false);
  add(false, maxHood, isDeepseek);          /* 兜底纯文本：兼容不认 response_format 的端点 */
  if(maxHood>8192) add(jsonWanted, 8192, isDeepseek); /* 掐到 8192 上限（低预算端点） */
  let lastErr;
  for(let idx=0; idx<q.length; idx++){
    const body=q[idx];
    try{
      const res=await request(url, body, headers, cfg.timeoutS, useProxy);
      const data=await res.json().catch(()=>{ throw new Error('返回体不是 JSON'); });
      const ch=(data.choices&&data.choices[0])||null;
      if(!ch) throw new Error('返回缺 choices：'+JSON.stringify(data).slice(0,300));
      const m=ch.message||{};
      let content=(typeof m.content==='string'? m.content.trim() : '');
      let reasoningUsed=false;
      /* 只把 reasoning_content 当正文兜底：思考文本不是 JSON，解析必然失败，须标记以便上层升级重试 */
      if(!content && typeof m.reasoning_content==='string' && m.reasoning_content.trim()){
        content=m.reasoning_content.trim(); reasoningUsed=true;
      }
      const finish=ch.finish_reason||'';
      return { content, finish, reasoningUsed, usage:data.usage||null, model:data.model, via:useProxy?'proxy':'direct' };
    }catch(e){
      lastErr=e;
      if(e.status===400){
        /* 端点不认某参数 → 按需补发简化版：去 response_format / 去 thinking */
        const relax=[];
        if(body.response_format) relax.push({...body, response_format:undefined});
        if(body.thinking) relax.push({...body, thinking:undefined});
        if(body.response_format&&body.thinking) relax.push({...body, response_format:undefined, thinking:undefined});
        for(const r of relax){ const k=[r.response_format?1:0,r.thinking?1:0,r.max_tokens].join('|');
          if(!seen.has(k)){ seen.add(k); q.push(r); } }
        continue;
      }
      if(e.status===401||e.status===403||e.status===404) break;
      if(e.status<500&&e.status!==429) break;
    }
  }
  throw lastErr||new Error('大模型调用失败');
}

/* ── 命盘分析（含重试与自愈） ── */
async function analyzeProfile(text, ctx={}, onLog=()=>{}){
  /* 部分严格端点要求 system 消息只能在前，故把引擎读数并入首条 system */
  const sys=PM.Prompts.SYSTEM+(ctx.rulesBrief?('\n\n'+ctx.rulesBrief):'');
  const mk=(depth,t,maxTok)=>[
    {role:'system',content:sys},
    {role:'user',content:PM.Prompts.userPrompt(t,{...ctx,depth,maxTokens:maxTok})}
  ];
  const cfgMax=Math.max(8000, Number(PM.cfg.maxTokens||8000));
  /* 三级自愈：原样 → 加大输出预算 → 改略览并节选原文 */
  const plans=[
    { label:'大模型披览全文…',           msgs:mk(ctx.depth,text,cfgMax),              max:cfgMax,                 temp:PM.cfg.temperature??0.8 },
    { label:'第 2 次尝试：加大字数预算…', msgs:mk(ctx.depth,text,Math.max(24000,cfgMax)), max:Math.max(24000,cfgMax), temp:0.6 },
    { label:'第 3 次尝试：改走略览、节选原文…',
      msgs:mk('brief', text.length>1800? text.slice(0,1800)+'……（已截取）' : text, Math.max(12000,cfgMax)),
      max:Math.max(12000,cfgMax), temp:0.6 }
  ];
  let lastErr;
  for(let i=0;i<plans.length;i++){
    const p=plans[i], saveT=PM.cfg.temperature;
    try{
      PM.cfg.temperature=p.temp;
      onLog(p.label);
      const r=await chat(p.msgs,{json:true,maxTokens:p.max});
      onLog('回收 '+(r.content||'').length+' 字，解析 JSON…');
      if(r.reasoningUsed){
        onLog('✱ 模型把预算都花在了「思考」上，正文未产出（自动升级重试）…', true);
        continue;
      }
      if(r.content.length<40){
        onLog('✱ 正文过短，疑似 JSON 空壳（finish='+r.finish+'）…', true);
      }
      let obj;
      try{ obj=extractJSON(r.content); }
      catch(e){
        lastErr=e;
        onLog('✱ 输出样本：'+ (r.content||'').replace(/\s+/g,' ').slice(0,72) +'…', true);
        /* 非截断（模型正常停笔但 JSON 不规整）→ 跳过升级预算，直接转略览 */
        if(r.finish!=='length' && i<2){ i=1; continue; }
        if(r.finish!=='length') break;
        continue; /* 截断 → 下一计划（加大预算 / 转略览） */
      }
      if(i) obj.meta=Object.assign(obj.meta||{},{retry:true});
      obj._usage=r.usage; obj._model=r.model; obj._via=r.via; obj._finish=r.finish;
      return obj;
    }catch(e){
      lastErr=e; onLog('✱ '+ (e.message||e) + (e.hint?(' → '+e.hint):''), true);
      /* 鉴权 / 地址类错误重试无益，立即放弃 */
      if(e.code==='NOCFG'||e.status===401||e.status===403||e.status===404) break;
      await new Promise(r=>setTimeout(r,900));
    }finally{
      if(PM.cfg.temperature===p.temp) PM.cfg.temperature=saveT;
    }
  }
  throw lastErr||new Error('大模型调用失败');
}

/* ── 连通性测试 ── */
async function ping(){
  const t0=Date.now();
  const r=await chat([{role:'user',content:'只回复两个字：通镜'}],{});
  return { ms:Date.now()-t0, echo:(r.content||'').slice(0,40), model:r.model, via:r.via, usage:r.usage };
}

/* ── 图像生成（OpenAI 兼容 /images/generations；兼容少数 chat-出图 端点） ── */
async function generateImage(prompt, negative, onLog=()=>{}){
  const cfg=PM.cfg;
  const base=cfg.imageBaseUrl||cfg.baseUrl, key=cfg.imageApiKey||cfg.apiKey, model=cfg.imageModel;
  if(!base||!key){ const e=new Error('未配置绘图端点（图像 Base URL / Key）。可在「设置」里填写，或复用主端点。'); e.code='NOIMG'; throw e; }
  if(!model) throw new Error('请填写图像模型名（如 gpt-image-1、doubao-seedream-3-0-t2i、flux-kontext 等）。');
  const url=joinUrl(base,'/images/generations');
  const full=negative? `${prompt}\n\n【禁忌】${negative}` : prompt;
  const bodies=[
    { model, prompt:full, size:'1024x1536', n:1, response_format:'b64_json' },
    { model, prompt:full, size:'1024x1536', n:1 },
    { model, prompt:full, n:1 }
  ];
  const useProxy = await localProxyAlive();
  let lastErr;
  for(const b of bodies){
    try{
      onLog('遣丹青手落笔（'+model+'）…');
      const res=await request(url,b,{'Content-Type':'application/json','Authorization':'Bearer '+key},Math.max(120,cfg.timeoutS||180),useProxy);
      const data=await res.json().catch(()=>{throw new Error('图像端点返回非 JSON');});
      const it=(data.data&&data.data[0])||null;
      if(!it) throw new Error('图像端点无 data：'+JSON.stringify(data).slice(0,240));
      if(it.b64_json) return 'data:image/png;base64,'+it.b64_json;
      if(it.url) return it.url;
      throw new Error('图像端点未给 url / b64_json');
    }catch(e){ lastErr=e; onLog('✱ '+(e.message||e), true); if(e.status&&e.status<500&&e.status!==429) break; }
  }
  throw lastErr;
}
return { chat, analyzeProfile, extractJSON, ping, generateImage, joinUrl };
})();
