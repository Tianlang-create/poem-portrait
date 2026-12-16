/* ══════════════════════════════════════════════════════════════
   诗镜 · app.js · 交互总装
   ══════════════════════════════════════════════════════════════ */
(function(){
const $=(id)=>document.getElementById(id);
const $$=(sel,root)=>[...(root||document).querySelectorAll(sel)];
const esc=PM.esc;
const S={
  text:'', genre:'auto', mode:'auto', depth:'full', author:'',
  profile:null, base:null, llm:null,
  layout:'hanging', pstyle:'auto', seed:0,
  running:false, abort:null
};

/* 选项卡语义：aria 与 is-active 同步，切了 class 就切语义 */
function ariaSeg(box,on){ box.forEach(b=>b.setAttribute('aria-pressed',on&&b.classList.contains('is-active')?'true':'false')); }
function segAria(){ ariaSeg($$('#genreChips .chip'),1); ariaSeg($$('#modeSeg .seg-btn'),1); ariaSeg($$('#depthSeg .seg-btn'),1);
  ariaSeg($$('#layoutSeg .seg-btn'),1); ariaSeg($$('#styleSeg .seg-btn'),1); }
/* 分段控件唯一状态源：class 与 aria-pressed 同生同灭。
   （曾用容器捕获监听兜底，但捕获阶段早于目标 onclick，aria 会慢一拍——故改为在此集中置位）*/
function pickSeg(boxSel, btn){
  $$(boxSel+' .chip, '+boxSel+' .seg-btn').forEach(b=>{
    b.classList.toggle('is-active',b===btn);
    b.setAttribute('aria-pressed', b===btn?'true':'false');
  });
}

/* ── 视图切换 ── */
function show(view){
  $$('.tab').forEach(t=>t.classList.toggle('is-active',t.dataset.view===view));
  $$('.tab').forEach(t=>t.setAttribute('aria-selected',t.dataset.view===view?'true':'false'));
  $$('.view').forEach(v=>v.classList.toggle('is-active',v.id==='view-'+view));
  /* 隐藏的视图不进 Tab 序列（inert：Chrome102+/FF112+/Safari15.5+，旧引擎忽略即退化为原状）*/
  $$('.view').forEach(v=>{ v.inert = (v.id!=='view-'+view); });
  if(view==='portrait') renderPortrait();
  if(view==='evidence') renderEvidence();
  if(view==='archive') renderArchive();
  document.querySelectorAll('.tab').forEach(t=>t.hidden=!S.profile&&!['compose','archive'].includes(t.dataset.view));
  location.hash=view; window.scrollTo({top:0,behavior:'instant'});
}
function status(txt){ $('statusLine').textContent=txt; }
function enginePill(){
  const has=PM.hasLLM();
  const remote=has&&(S.mode==='llm'||S.mode==='both'||S.mode==='auto');
  $('apiNotice').textContent=(remote?'原文将发送至 '+(PM.cfg.model||'已配置的模型'):'原文仅在本机分析')+' · 自动保存到本机档案';
  $('engineName').textContent=has?('大模型 · '+(PM.cfg.model||'自定义端点')):'内置古典引擎';
  $('enginePill').classList.toggle('is-llm',has);
}

/* ── 撰文页 ── */
function meter(){
  const t=$('source').value;
  const chars=t.replace(/\s/g,'').length;
  const lines=Math.max(0,t.split(/[\n。！？!?；;]/).map(s=>s.trim()).filter(Boolean).length);
  $('meterChars').textContent=chars+' 字';
  $('meterLines').textContent=lines+' 句';
  $('meterStyle').textContent = chars<8?'至少 8 字':chars<40?'建议写满 40 字':'';
}
function renderSamples(){
  $('sampleList').innerHTML=PM.SAMPLES.map(s=>
    `<button class="sample" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span>${esc(s.tags||s.genre)}</span><em>${esc(s.text.replace(/\s+/g,' ').slice(0,34))}…</em></button>`).join('');
  $$('#sampleList .sample').forEach(b=>b.onclick=()=>{
    const s=PM.SAMPLES.find(x=>x.id===b.dataset.id);
    if($('source').value.trim()&&!confirm('用示例替换当前正文？')) return;
    $('source').value=s.text; $('authorName').value='';
    S.genre=s.genre||'auto';
    pickSeg('#genreChips',$$('#genreChips .chip').find(c=>c.dataset.genre===S.genre));
    meter(); $('source').focus(); $('source').scrollIntoView({block:'center'});
  });
}

/* ── 进度 ── */
let logLines=[];
function log(msg,isErr){
  logLines.push(`<li class="${isErr?'is-err':''}">${esc(msg)}</li>`);
  const ul=$('progressLog'); if(ul){ ul.innerHTML=logLines.join(''); ul.scrollTop=ul.scrollHeight; }
  status(msg);
}
function prog(pct){ const f=$('progressFill'); if(f) f.style.width=Math.max(2,Math.min(100,pct))+'%'; }
function beginRun(on){
  S.running=on;
  $('btnRun').hidden=on; $('btnStop').hidden=!on; $('progress').hidden=!on;
  if(on){ logLines=[]; prog(6); } else prog(100);
}

/* ── 主流程 ── */
async function run(){
  if(S.running) return;
  const text=$('source').value.trim();
  if(text.replace(/\s/g,'').length<8){ toast('太短了，至少写几句。','warn'); $('source').focus(); return; }
  S.text=text; S.author=$('authorName').value.trim();
  const mode=S.mode==='auto' ? (PM.hasLLM()?'llm':'rules') : S.mode;
  if((mode==='llm'||S.mode==='both') && !PM.hasLLM()){
    if(S.mode==='both'){ toast('未配置 API，双镜改为「内置 + 内置另稿」。','warn'); }
    else { toast('未配置大模型 API，已改用内置引擎。','warn'); }
  }
  beginRun(true);
  let profile=null, base=null, llm=null;
  try{
    prog(12); log('内置古典引擎起镜（本地，不出网）…');
    base=PM.Rules.analyze(text,{genre:S.genre});
    base._text=text; prog(30);
    log(`内置引擎成盘：${base.verdict.archName}格 · ${base.imagery.length} 象 · ${base.allusions.length} 典`);

    const wantLLM = (mode==='llm'||S.mode==='both') && PM.hasLLM();
    if(wantLLM){
      prog(42); log('大模型披览…');
      try{
        S.abort=new AbortController();
        llm=await PM.Client.analyzeProfile(text,{genre:S.genre,author:S.author,depth:S.depth,rulesBrief:PM.Prompts.rulesBrief(base)},log);
        log('大模型回盘，与内置盘合并（模型为准）…');
        prog(74);
        profile=PM.Rules.merge(base,llm);
        profile.meta.engine='llm'; profile.meta.model=llm._model||PM.cfg.model;
        profile.meta.usage=llm._usage||null; profile._imagePrompt=llm.image_prompt||null;
        if(llm._via==='proxy') log('（经由本机代理 server.mjs）');
      }catch(e){
        log('大模型失手：'+(e.message||e),true);
        if(e.hint) log('→ '+e.hint,true);
        if(mode==='llm'){
          log('大模型暂不可用，已改用本机规则引擎。',false);
          if(e.code==='NOCFG') throw e;
        }
      }
    }
    if(!profile) profile=base;
    if(S.mode==='both') S.llm=llm, S.base=base;
    profile._text=text;
    S.profile=profile;
    prog(88); log('绘命盘 · 十六章…');
    renderReport(profile);
    renderPortrait();
    PM.archive.save(profile,text); renderArchiveCount();
    prog(100); show('profile');
    status(`解读已完成 · ${profile.meta.engine==='llm'?'大模型':'本机引擎'}`);
    if(wantLLM&&!llm)toast('模型未完成，已显示本机解读。','warn');
  }catch(e){
    log('失败：'+(e.message||e),true);
    if(e.hint) log('→ '+e.hint,true);
    toast((e.message||'照镜失败')+(e.hint?('｜'+e.hint):''),'err');
  }finally{
    beginRun(false); S.abort=null;
  }
}

/* ── 命盘页 ── */
function renderReport(p){
  $('compareDrawer').hidden=true;
  $('report').innerHTML=PM.Render.report(p);
  $('seeArt').onclick=()=>show('portrait'); $('seeText').onclick=()=>show('evidence');
  const chapters=$$('#report details');
  $('allParts').onclick=()=>{const expand=chapters.some(d=>!d.open);chapters.forEach(d=>d.open=expand);$('allParts').textContent=expand?'全部收起':'展开全部章节'};
  chapters.forEach(d=>d.addEventListener('toggle',()=>$('allParts').textContent=chapters.every(el=>el.open)?'全部收起':'展开全部章节'));
  $$('#report [data-atlas-pos]').forEach(btn=>btn.onclick=()=>{
    show('evidence');
    const word=String(btn.closest('details')?.querySelector('summary b')?.textContent||'');
    const marked=$('annotatedText');
    const hit=marked&&[...marked.querySelectorAll('mark')].find(node=>node.textContent===word);
    const target=hit||marked;
    if(target){target.scrollIntoView({behavior:'smooth',block:'center'});target.classList.add('atlas-highlight');setTimeout(()=>target.classList.remove('atlas-highlight'),1800);}
  });
  $('pBadgeEngine').textContent = p.meta.engine==='llm'?('大模型 '+(p.meta.model||'')):'内置古典引擎';
  $('pBadgeGenre').textContent = p.meta.genre+'体';
  $('pBadgeChars').textContent = p.metrics.chars+' 字';
  $('pBadgeConf').textContent = '推测强度：'+(p.meta.confidence>=75?'较高':p.meta.confidence>=45?'中等':'有限');
  $('btnToggleCompare').hidden = !(S.mode==='both'&&S.base&&S.llm);
}
function renderCompare(){
  const d=$('compareDrawer');
  if(d.hidden){ d.hidden=false; $('compareBody').innerHTML=PM.Render.compare(S.base,S.llm||{}); }
  else d.hidden=true;
}

/* ── 写真页 ── */
function renderPortrait(){
  const p=S.profile;
  if(!p){ return; }
  const opts={layout:S.layout,style:S.pstyle,seed:S.seed,
    animate:$('optAnimate').checked, inscription:$('optInscription').checked, seals:$('optSeals').checked};
  let svg='';
  try{ svg=PM.Portrait.compose(p,opts); }
  catch(e){ svg=`<div class="empty-state"><div class="empty-seal">崩</div><p>画工失手：${esc(e.message)}</p></div>`; }
  $('portraitStage').innerHTML=svg;
  $('portraitSpec').innerHTML=PM.Portrait.specTable(p);
  const ip=PM.Portrait.imagePrompt(p);
  $('imageGenBox').innerHTML = (PM.cfg.imageModel||PM.hasLLM())
    ? `<p class="field-hint">图样已备：${esc(String(ip.zh).slice(0,90))}…</p>`
    : `<p class="field-hint">未配置绘图端点。可复制图样，交给任一绘图模型。</p>`;
}

/* ── 考据页 ── */
function renderEvidence(){
  const p=S.profile;
  if(!p){ $('annotatedText').innerHTML='<p class="dim">尚未照镜。</p>'; $('evidenceList').innerHTML=''; $('metricsBox').innerHTML=''; $('lexBox').innerHTML=''; return; }
  $('annotatedText').innerHTML=PM.Render.annotated(p._text||'',
    (p.imagery||[]).flatMap(im=>(im.pos||[]).map(pos=>({start:pos,end:pos+im.word.length,word:im.word,cls:'imagery',emo:im.emo})))
    .concat((p.allusions||[]).map(a=>{const i=(p._text||'').indexOf(a.text);return i<0?null:{start:i,end:i+a.text.length,word:a.text,cls:'allusion',emo:a.who};}).filter(Boolean))
    .sort((a,b)=>a.start-b.start));
  $('evidenceList').innerHTML=(p.evidence||[]).map(e=>
    `<div class="evi"><b>${esc(e.claim)}</b><span class="q">${esc(e.quote)}</span><span class="why">${esc(e.why)}</span></div>`).join('');
  const m=p.metrics;
  $('metricsBox').innerHTML=`<div class="kv-grid">`+[['字数',m.chars],['句均',m.avgLen],['参差',m.lenVar],['复沓率',m.repeatRate+'%'],
    ['偶对',m.parallel],['叠字',(m.redup||[]).join('、')||'—'],['入声',m.rusheng],['密度',m.density],
    ['语体',m.register],['虚字',m.wen],['语体标',m.bai],['置信',p.meta.confidence+'%']]
    .map(([k,v])=>`<div class="kv"><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join('')+`</div>`;
  $('lexBox').innerHTML=PM.Charts.imageryScatter((p.imagery||[]).slice(0,30).map(i=>({name:i.word,cat:i.cat,v:Object.values(i.v||{})[0]||0,c:(PM.WUXING[i.wx]||{}).c||'#8a857c',n:i.count})))+
    `<div class="kv-grid">`+Object.entries((p.lexicon||{}).function_words||{}).map(([k,v])=>
      `<div class="kv"><b>${esc(k)}</b><span>${esc((v||[]).map(o=>o.w+'×'+o.n).join('、')||'—')}</span></div>`).join('')+`</div>`;
}

/* ── 档案 ── */
function renderArchiveCount(){ $('archiveCount').textContent=PM.archive.list().length; }
function renderArchive(){
  const list=PM.archive.list();
  $('archiveList').innerHTML = list.length? list.map(a=>
    `<div class="arc-card" data-ts="${a.ts}">
      <h4>${esc((a.title&&a.title.epithet)||'无题')} <small>${esc((a.verdict&&a.verdict.archName)||'')} · ${esc(a.score||'')}分</small></h4>
      <div class="meta">${esc(a.engine||'')} · ${esc(a.genre||'')} · ${a.chars||0} 字 · ${new Date(a.ts).toLocaleString()}</div>
      <div class="excerpt">${esc((a.excerpt||'').slice(0,88))}</div>
      <div class="btn-row"><button class="btn sm" data-act="open">展开</button><button class="btn sm ghost danger" data-act="del">删</button></div>
    </div>`).join('') : `<div class="empty-state"><div class="empty-seal">档</div><p>尚无存档。每次照镜会自动留一份于此（仅存本机）。</p></div>`;
  $$('#archiveList .arc-card').forEach(card=>{
    const ts=+card.dataset.ts;
    card.querySelector('[data-act=open]').onclick=()=>{
      const rec=PM.archive.list().find(x=>x.ts===ts); if(!rec) return;
      S.profile=rec.profile; S.profile._text=rec.text||''; S.base=S.llm=null; $('source').value=S.profile._text; meter(); S.author=$('authorName').value='';
      renderReport(S.profile); renderPortrait(); show('profile'); toast('已由档案复原。','info');
    };
    card.querySelector('[data-act=del]').onclick=()=>{ PM.archive.remove(ts); renderArchive(); renderArchiveCount(); };
  });
}

/* ── 设置抽屉 ── */
function fillSettings(){
  const c=PM.cfg;
  $('setPreset').innerHTML=PM.PRESETS.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  $('setPreset').value=c.preset||'custom';
  $('setBaseUrl').value=c.baseUrl||''; $('setApiKey').value=c.apiKey||''; $('setModel').value=c.model||'';
  $('setTemp').value=c.temperature; $('setMaxTok').value=c.maxTokens; $('setTimeoutS').value=c.timeoutS;
  $('setJsonMode').checked=!!c.jsonMode; $('setUseProxy').checked=c.useProxy!==false;
  $('setImageBaseUrl').value=c.imageBaseUrl||''; $('setImageApiKey').value=c.imageApiKey||''; $('setImageModel').value=c.imageModel||'';
}
function openDrawer(on){ $('scrim').hidden=!on; $('settingsDrawer').hidden=!on; if(on) fillSettings(); }
$('setPreset').onchange=()=>{
  const p=PM.PRESETS.find(x=>x.id===$('setPreset').value); if(!p) return;
  if(p.baseUrl) $('setBaseUrl').value=p.baseUrl; if(p.model) $('setModel').value=p.model;
};
$('btnSaveSettings').onclick=()=>{
  PM.saveConfig({
    preset:$('setPreset').value, baseUrl:$('setBaseUrl').value.trim(), apiKey:$('setApiKey').value.trim(),
    model:$('setModel').value.trim(), temperature:Number($('setTemp').value||0.8),
    maxTokens:Number($('setMaxTok').value||8000), timeoutS:Number($('setTimeoutS').value||180),
    jsonMode:$('setJsonMode').checked, useProxy:$('setUseProxy').checked,
    imageBaseUrl:$('setImageBaseUrl').value.trim(), imageApiKey:$('setImageApiKey').value.trim(),
    imageModel:$('setImageModel').value.trim()
  });
  enginePill(); toast('已存于本机 localStorage。','ok'); openDrawer(false);
};
$('btnForgetKeys').onclick=()=>{ PM.saveConfig({apiKey:'',imageApiKey:''}); fillSettings(); enginePill(); toast('密钥已抹去。','ok'); };
$('btnTestApi').onclick=async()=>{
  const box=$('apiTest'); box.className='api-test run'; box.textContent='试连中…';
  PM.saveConfig({baseUrl:$('setBaseUrl').value.trim(),apiKey:$('setApiKey').value.trim(),model:$('setModel').value.trim()});
  try{ const r=await PM.Client.ping(); box.className='api-test ok';
    box.textContent=`通 · ${r.ms}ms · ${r.model||''} · 回「${r.echo}」${r.via==='proxy'?' · 经由代理':''}`;
  }catch(e){ box.className='api-test bad'; box.textContent='不通：'+(e.message||e)+(e.hint?('｜'+e.hint):''); }
  enginePill();
};

/* ── 导出 ── */
function collectCSS(){
  let out='';
  try{ for(const ss of document.styleSheets){ try{ for(const r of ss.cssRules) out+=r.cssText+'\n'; }catch(e){} } }catch(e){}
  return out;
}
async function exportHTML(){
  if(!S.profile){ toast('先照一镜。','warn'); return; }
  const p=S.profile;
  let css=collectCSS();
  if(css.length<200){ try{ css=await (await fetch('css/style.css')).text(); }catch(e){ css='body{font-family:serif;max-width:820px;margin:40px auto;padding:0 20px}'; } }
  const svg=(()=>{try{return PM.Portrait.compose(p,{layout:'hanging',seed:S.seed,animate:false});}catch(e){return '';}})();
  const copy=$('report').cloneNode(true);
  copy.querySelectorAll('details').forEach(d=>d.open=true);
  copy.querySelectorAll('button').forEach(b=>b.remove());
  const html=`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(p.title.epithet)} · 诗镜命盘</title><style>${css}</style></head><body>
<header class="masthead"><div class="mast-left"><div class="seal-mark">诗<br>镜</div><div class="mast-title"><h1>${esc(p.title.epithet)}</h1>
<p class="latin">${esc(p.verdict.archName)} · ${esc(p.verdict.sub)} ${S.author?('／ '+esc(S.author)):''}</p></div></div></header>
<main><article class="scroll-doc">${copy.innerHTML}</article>
<h2 style="margin:34px 0 12px">附 · 小像</h2>${svg}</main>
<footer class="colophon"><p>此卷由「诗镜」照成 · ${new Date().toLocaleString()} · 趣味推演，非诊断。</p></footer></body></html>`;
  dl(new Blob([html],{type:'text/html;charset=utf-8'}), (p.title.epithet||'诗镜命盘')+'.html');
  toast('长卷已导出。','ok');
}
function dl(blob,name){
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name;
  document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
}

/* ── 绑事件 ── */
$$('.tab').forEach(t=>t.onclick=()=>{
  const v=t.dataset.view;
  if((v==='profile'||v==='portrait'||v==='evidence') && !S.profile){ toast('先于「撰文」照一镜。','warn'); show('compose'); return; }
  show(v);
});
$$('#genreChips .chip').forEach(c=>c.onclick=()=>{ S.genre=c.dataset.genre; pickSeg('#genreChips',c); });
$$('#modeSeg .seg-btn').forEach(b=>b.onclick=()=>{
  S.mode=b.dataset.mode; enginePill(); pickSeg('#modeSeg',b);
  const hints={auto:'自动：已配置且连通则用大模型，失败自动回落内置引擎。',llm:'只用大模型：最精深，但要通网、要 Key。',
    rules:'只用内置：完全离线，秒出命盘，写真照样成图。',both:'双镜：内置与大模型各成一盘，命盘页可开「对照」。'};
  $('modeHint').textContent=hints[S.mode];
});
$$('#depthSeg .seg-btn').forEach(b=>b.onclick=()=>{ S.depth=b.dataset.depth; pickSeg('#depthSeg',b); });
$('source').addEventListener('input',meter);
$('btnClear').onclick=()=>{ $('source').value=''; meter(); $('source').focus(); };
  $('btnPasteSample').onclick=()=>{
    const items=$$('#sampleList .sample'); if(!items.length) return;
    items[Math.floor(Math.random()*items.length)].click();
  };
$('btnRun').onclick=run;
$('btnStop').onclick=()=>{ if(S.abort) S.abort.abort(); beginRun(false); status('已中止'); toast('已中止；已完成的内置盘仍在档案。','warn'); };
$('btnSettings').onclick=()=>openDrawer(true);
$('btnCloseSettings').onclick=()=>openDrawer(false);
$('scrim').onclick=()=>openDrawer(false);
$('btnArchive').onclick=()=>show('archive');
$('btnWipeArchive').onclick=()=>{ if(confirm('删除本机全部档案？不可回收。')){ PM.archive.wipe(); renderArchive(); renderArchiveCount(); } };
$('btnRerun').onclick=()=>{ show('compose'); run(); };
$('btnToggleCompare').onclick=renderCompare;
$('btnCloseCompare').onclick=()=>{ $('compareDrawer').hidden=true; };
$('btnExportHtml').onclick=exportHTML;
let closed=[];
window.addEventListener('beforeprint',()=>{closed=$('#report details:not([open])');closed.forEach(d=>d.open=true)});
window.addEventListener('afterprint',()=>closed.forEach(d=>d.open=false));
$('btnPrint').onclick=()=>window.print();
$$('#layoutSeg .seg-btn').forEach(b=>b.onclick=()=>{ S.layout=b.dataset.layout; pickSeg('#layoutSeg',b); renderPortrait(); });
$$('#styleSeg .seg-btn').forEach(b=>b.onclick=()=>{ S.pstyle=b.dataset.pstyle; pickSeg('#styleSeg',b); renderPortrait(); });
segAria();
$$('.tab').forEach(t=>t.setAttribute('aria-selected',t.classList.contains('is-active')?'true':'false'));
$$('.tab').forEach(t=>{ t.setAttribute('type','button'); t.setAttribute('role','tab'); t.setAttribute('aria-controls','view-'+t.dataset.view); });
$$('.tab').forEach(t=>t.setAttribute('id','tab-'+t.dataset.view));
$$('.view').forEach(v=>{ v.setAttribute('role','tabpanel'); v.setAttribute('aria-labelledby','tab-'+v.id.slice(5)); });
['optInscription','optSeals','optAnimate'].forEach(id=>$(id).onchange=renderPortrait);
$('btnShuffle').onclick=()=>{ S.seed=(S.seed+1)%997; renderPortrait(); toast('另开一稿（第 '+S.seed+' 稿）。','info'); };
$('btnDownloadSvg').onclick=()=>{ if(!S.profile) return toast('先照镜。','warn');
  renderPortrait(); const svg=$('portraitStage').innerHTML;
  dl(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}),(S.profile.title.epithet||'小像')+'.svg'); };
$('btnDownloadPng').onclick=()=>{ if(!S.profile) return toast('先照镜。','warn');
  const svg=$('portraitStage').innerHTML; toast('成图中…','info');
  PM.Portrait.toPNG(svg,2,(blob)=> blob? (dl(blob,(S.profile.title.epithet||'小像')+'.png'),toast('PNG 已下载。','ok'))
    : toast('此浏览器不许 canvas 导出，请改存 SVG。','err')); };
$('btnPromptCopy').onclick=async()=>{
  if(!S.profile) return toast('先照镜。','warn');
  const ip=PM.Portrait.imagePrompt(S.profile);
  const txt=ip.zh+(ip.negative?('\n\nNegative: '+ip.negative):'');
  try{ await navigator.clipboard.writeText(txt); toast('绘图提示词已复制。','ok'); }
  catch(e){ const ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); ta.remove(); toast('绘图提示词已复制。','ok'); }
};
$('btnImageGen').onclick=async()=>{
  if(!S.profile) return toast('先照镜。','warn');
  const box=$('imageGenBox'); box.hidden=false; box.innerHTML='<p class="field-hint">丹青手正在落笔……</p>';
  const ip=PM.Portrait.imagePrompt(S.profile);
  try{
    const url=await PM.Client.generateImage(ip.zh, ip.negative, (m)=>{ box.innerHTML='<p class="field-hint">'+esc(m)+'</p>'; });
    box.innerHTML=`<img src="${esc(url)}" alt="绘图模型成图"><p class="field-hint">外接模型成图 · <a href="${esc(url)}" target="_blank" rel="noopener">原图</a></p>`;
    toast('丹青已就。','ok');
  }catch(e){ box.innerHTML=`<p class="field-hint is-err">${esc(e.message||'')}${e.hint?('｜'+esc(e.hint)):''}</p>`; toast('绘图失败，可用程序化小像。','err'); }
};
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){ e.preventDefault(); if($('view-compose').classList.contains('is-active')) run(); }
  if(e.key==='Escape') openDrawer(false);
});

/* ── 起手 ── */
PM.loadConfig(); enginePill(); renderSamples(); meter(); renderArchiveCount();
/* 演示直链：?demo=xiangji 自动置入古帖并照镜（也可 ?demo=1 随机） */
(function demoLink(){
  try{
    const q=new URLSearchParams(location.search);
    const d=q.get('demo'); if(!d) return;
    const s = d==='1' ? PM.SAMPLES[Math.floor(Math.random()*PM.SAMPLES.length)]
                      : (PM.SAMPLES.find(x=>x.id===d) || PM.SAMPLES[0]);
    if(!s) return;
    $('source').value=s.text; S.genre=s.genre||'auto';
    pickSeg('#genreChips',$$('#genreChips .chip').find(c=>c.dataset.genre===S.genre));
    if(q.get('author')) $('authorName').value=q.get('author');
    meter(); run();
  }catch(e){}
})();
const h=(location.hash||'').replace('#','');
if(h && ['compose','profile','portrait','evidence','archive'].includes(h) && (h==='compose'||h==='archive'||S.profile)) show(h);
window.addEventListener('hashchange',()=>{ const v=(location.hash||'').replace('#',''); if(['profile','portrait','compose','archive','evidence'].includes(v)&&v!==(document.querySelector('.tab.is-active')||{}).dataset?.view&&(S.profile||v==='compose'||v==='archive')) show(v); });

})();
