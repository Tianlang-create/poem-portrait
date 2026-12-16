/* ══════════════════════════════════════════════════════════════
   诗镜 · render.js · 命盘 → HTML
   十三章：每章 = 判词 + 图证
   ══════════════════════════════════════════════════════════════ */
window.PM = window.PM || {};
PM.Render = (function(){
const esc=PM.esc;
const C=()=>PM.Charts;
function sec(no,title,en,inner){
   const open = no==='零';
   return `<details class="r-sec" ${open?'open':''}><summary class="r-h"><span class="no">${esc(no)}</span><h3>${esc(title)}</h3><span class="en">${esc(en||'')}</span><span class="r-toggle">查看</span></summary>${inner}</details>`;
}
function prose(ch){
  const c=(ch&&ch.body)?String(ch.body):'';
   const ps=c.split(/(?<=[。！？；])/).map(x=>x.trim()).filter(Boolean);
  return `<div class="r-sub">${ps.length?ps.map(t=>`<p class="r-p">${esc(t)}</p>`).join(''):`<p class="r-p">${esc(c)}</p>`}</div>`;
}
function chOf(p,no){ return (p.chapters||[]).find(c=>c.no===no)||{}; }
function kv(rows){ return `<div class="kv-grid">`+rows.filter(Boolean).map(([k,v])=>`<div class="kv"><b>${esc(k)}</b><span>${esc(v==null?'—':v)}</span></div>`).join('')+`</div>`; }
function tags(list,cls){ return `<div class="tags">`+(list||[]).map(t=>`<i class="tag ${cls||''}">${esc(t)}</i>`).join('')+`</div>`; }
function tbl(head,rows){
  return `<table class="tbl"><thead><tr>${head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
     rows.map(r=>`<tr>${r.map(c=>`<td>${safeCell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
 function safeCell(value){
   const raw=String(value==null?'—':value);
   if(/^<i style="display:inline-block;width:22px;height:12px;background:(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]+);border:1px solid #0003"><\/i>$/.test(raw)) return raw;
   return esc(raw);
 }
function cards(list){ return `<div class="card-grid">`+list.filter(Boolean).map(c=>`<div class="mini-card"><h5>${esc(c.t)}</h5>${c.src?`<div class="src">${esc(c.src)}</div>`:''}<p>${esc(c.p||'')}</p></div>`).join('')+`</div>`; }
function quote(t,who){ return `<div class="quote-block">${esc(t)}${who?`<span class="who">${esc(who)}</span>`:''}</div>`; }

/* 文体考：把三路证据摊开给读者看，不只给一个结论 */
function genreBox(p){
  const M=p.meta||{}, sh=M.genreShape;
  if(!sh) return '';
  const alt=(M.genreAlt||[]).filter(a=>a.score>0);
  const mx=Math.max.apply(null,alt.map(a=>a.score).concat([1]));
  const bars=alt.map(a=>`<div class="gbar"><span class="gn">${esc(a.g)}</span>
      <span class="gt"><i style="width:${Math.max(3,Math.round(a.score/mx*100))}%"></i></span>
      <span class="gv">${a.score}</span></div>`).join('');
  const lineSeq = sh.seq? String(sh.seq).split(',').join(' · ') : '';
  return `<div class="gbox">
    <div class="gbox-h">文体考<span class="dim"> · ${esc(M.genre)}${M.tune?'·'+esc(M.tune):''}
      ${M.genreForced?'（用户指定）':(M.genreAuto&&M.genreAuto!==M.genre?'（引擎断为'+esc(M.genreAuto)+'）':'')}
      · 置信 ${M.genreConf||0}%</span></div>
    ${bars?`<div class="gbars">${bars}</div>`:''}
    ${lineSeq?`<div class="gdim">句字谱：${esc(lineSeq)}</div>`:''}
    ${M.genreWhy&&M.genreWhy.length?`<ul class="gwhy">${M.genreWhy.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:''}
    <div class="gdim">每句均 ${sh.avg} 字 · 最常见句长 ${sh.modeLen} 字（占 ${Math.round((sh.modeRatio||0)*100)}%）· 参差 ${sh.sd} · 分段 ${sh.stanzas} · 虚词密度 ${sh.zhi}/百字</div>
  </div>`;
}

/* ── 卷首 ── */
function verdict(p){
  const v=p.verdict||{}, t=p.title||{}, m=p.meta||{};
  const ring=C().ring(v.score||0,'气','·'+v.archName+'·');
  const verses=String(v.poem||'').split('\n').filter(Boolean);
  return `<div class="verdict">
    <div class="v-ring">${ring}</div>
    <div class="v-main">
      <h4>${esc(t.epithet||'')} <span class="v-arch">${esc(v.archName||'')} · ${esc(v.sub||'')}</span></h4>
      <div class="title-line">${esc(t.title||'')}　<span class="dim">${esc(t.sign||'')}</span></div>
      ${verses.map(x=>`<div class="verse">${esc(x)}</div>`).join('')}
      <div class="tail">${esc(v.tail||'')}</div>
      <div class="oneline">${esc(v.oneLiner||'')}</div>
    </div>
    ${v.rank&&v.rank.length>1?`<p class="r-p dim">次格：${v.rank.slice(1,4).map(x=>esc(x.key)+'（'+x.score+'）').join(' · ')}。人格不是抽屉，格与格之间常有暗门。</p>`:''}
    ${tags([...((p.temperament||{}).label||'').split('·').filter(Boolean), ...(p.values||{}).top||[]], 'hot')}
    ${p.meta.notes&&p.meta.notes.length?`<div class="notice-line">⚠ ${p.meta.notes.map(esc).join('；')}</div>`:''}
  </div>`;
}

/* ── 主报告 ── */
function report(p){
  const V=p.vector||{}, V_NAME=PM.Rules.V_NAME, m=p.metrics||{};
  const out=[];
  out.push(verdict(p));

  out.push(sec('零','镜引','Prologue', prose(chOf(p,'零'))+
    kv([['体裁',p.meta.genre],['字数',m.chars],['句数',p.meta.sentences],['引擎',p.meta.engine==='llm'?('大模型 · '+(p.meta.model||'')):'内置规则引擎'],['置信',p.meta.confidence+'%']])));

  out.push(sec('一','论世 · 体裁与声口','Genre & Voice',
    prose(chOf(p,'一'))+
    genreBox(p)+
    `<div class="chart-wrap">${C().rhymeScheme((p.prosody||{}).scheme||'')}</div>`+
    kv([['体式',(p.prosody||{}).type],['韵脚',((p.prosody||{}).rhyme||'').replace(/^韵?:/,'')],['韵意',(p.prosody||{}).mood],
        ['句均',m.avgLen+' 字'],['参差',m.lenVar],['叹/问/略',m.excl+' / '+m.query+' / '+m.ellip],
        ['语体',m.register+'（语体标 '+m.bai+' · 虚字 '+m.wen+'）'],['入声',m.rusheng]])+
    tbl(['标点','数量','密度'],[['叹号',m.excl,m.exclRate],['问号',m.query,m.queryRate],['逗号',m.comma,m.commaRate]])));

  out.push(sec('二','气性 · 阴阳五行','Temperament & Five Phases',
    prose(chOf(p,'二'))+
    `<div class="chart-wrap">${C().wuxing(p.wuxing||{})}</div>`+
    kv([['型',(p.temperament||{}).type],['阴比例',(p.temperament||{}).yin+'%'],['节奏',(p.temperament||{}).speed],
        ['原型标签',(p.temperament||{}).label],['宜（回血）',(p.temperament||{}).restore]])));

  out.push(sec('三','十二气 · 向量','The Twelve Qi',
    prose(chOf(p,'三'))+
    `<div class="chart-wrap two">${C().radar(V,V_NAME)}${C().bars((p.vectorTop||[]).map(x=>({k:x.name,v:x.v,cool:x.v<40})),{max:100})}</div>`));

  out.push(sec('四','情动 · 起伏','Emotional Curve',
    prose(chOf(p,'四'))+
    `<div class="chart-wrap">${C().curve((p.emotion||{}).curve||[])}</div>`+
    `<div class="chart-wrap">${C().share((p.emotion||{}).dominant||[])}</div>`));

  out.push(sec('五','意象 · 私藏语汇','Imagery Atlas',
    prose(chOf(p,'五'))+
    imageryAtlas(p)));

  out.push(sec('六','骨法 · 句法与修辞','Skeleton & Rhetoric',
    prose(chOf(p,'六'))+
    `<div class="pill-row">${((p.lexicon||{}).rhetoric||[]).map(r=>`<span class="pill">${esc(r.k)}<em>${esc(r.v)}</em></span>`).join('')}</div>`+
    kv([['偶对',m.parallel+' 处'],['复沓率',m.repeatRate+'%'],['叠字',(m.redup||[]).join('、')||'—'],
        ['高频二字组',(m.topBg||[]).map(([g,c])=>g+'×'+c).join('、')],['色彩',((m.colorHits)||[]).map(c=>c.fam+':'+c.n).join('、')||'—'],
        ['入声',(p.lexicon||{}).sound?(p.lexicon.sound.chars+'（'+p.lexicon.sound.rusheng+'）'):'—']])+
    `<div class="r-sub"><p class="r-p dim">${esc(((p.lexicon||{}).sound||{}).note||'')}</p></div>`));

  out.push(sec('七','识度 · 思维与认知','Cognition',
    prose(chOf(p,'七'))+
    C().bars([{k:'抽象',v:(p.cognition||{}).abstraction},{k:'具象',v:100-((p.cognition||{}).abstraction||0)},{k:'意象密度',v:(p.lexicon||{}).density||0}],{max:100})+
    kv([['风格',(p.cognition||{}).style],['焦距',(p.cognition||{}).attention],['条理',(p.cognition||{}).logic]])));

  out.push(sec('八','持守 · 价值排序','Values Ladder',
    prose(chOf(p,'八'))+
    C().bars(((p.values||{}).list||[]).map(x=>({k:x.k.replace(/（.*?）/,''),v:x.v})),{max:100})));

  out.push(sec('九','交接 · 群居与亲密','Social Shape',
    prose(chOf(p,'九'))+
    kv([['充电',(p.social||{}).need],['朋友圈',(p.social||{}).circle],['亲密',(p.social||{}).intimate],
        ['冲突',(p.social||{}).conflict],['宜业',(p.social||{}).workplace],['契友',(p.social||{}).friends]])));

  out.push(sec('十','暗影 · 盲区与承压','The Shadow',
    `<div class="shadow-head">${(p.shadow||{}).traits.map((t,i)=>`${i+1}. ${esc(t)}`).join('<br>')}</div>`+
    prose(chOf(p,'十'))+
    kv([['引爆点',(p.shadow||{}).stress],['盲区',(p.shadow||{}).blind]])));

  out.push(sec('十一','师承 · 时世与谱系','Lineage',
    prose(chOf(p,'十一'))+
    tbl(['时世','分','证'],((p.era||{}).list||[]).slice(0,8).map(e=>[esc(e.era),e.score,esc((e.hits||[]).slice(0,4).join('、'))]))+
    cards((p.allusions||[]).slice(0,10).map(a=>({t:a.text+'　'+(a.who||''),src:a.src||a.kind,p:a.why})))+
    cards([...(((p.kinship||{}).same)||[]).slice(0,6).map(x=>({t:'同调 · '+x.name,src:x.why,p:'气类相感，不必辩护。'})),
           ...(((p.kinship||{}).contrast)||[]).slice(0,3).map(x=>({t:'对衬 · '+x.name,src:x.why,p:'相反的那一路，是你压抑时的出路。'}))])));

  out.push(sec('十二','写真 · 画部','The Portrait',
    prose(chOf(p,'十二'))+ PM.Portrait.specTable(p)));

  out.push(sec('跋','总断','Colophon',
    `<div class="verdict-flat">${esc(chOf(p,'跋').body||'')}</div>`));

  out.push(sec('附','证据','Evidence',evidenceInner(p,true)));
  return out.join('');
}

/* ── 证据 ── */
function annotated(text,marks){
  text=String(text||'');
  const ms=(marks||[]).filter(x=>x&&x.word).sort((a,b)=>a.start-b.start);
  let out='',cur=0;
  for(const x of ms){
    if(x.start<cur) continue;
    out+=esc(text.slice(cur,x.start));
    out+=`<mark class="${esc(x.cls||'imagery')}" title="${esc(x.emo||'')}">${esc(text.slice(x.start,x.end))}</mark>`;
    cur=x.end;
  }
  return out+esc(text.slice(cur));
}
function evidenceInner(p,compact){
  const ev=p.evidence||[];
  const marks=[];
  (p.imagery||[]).forEach(im=>(im.pos||[]).forEach(pos=>marks.push({start:pos,end:pos+im.word.length,word:im.word,cls:'imagery',emo:im.emo})));
  (p.allusions||[]).forEach(a=>{ const i=(p._text||'').indexOf(a.text); if(i>=0) marks.push({start:i,end:i+a.text.length,word:a.text,cls:'allusion',emo:a.who}); });
  return `<div class="annotated">${annotated(p._text||'',marks)}</div>`+
    `<div class="evi-list">`+ev.map(e=>`<div class="evi"><b>${esc(e.claim)}</b><span class="q">${esc(e.quote)}</span><span class="why">${esc(e.why)}</span></div>`).join('')+`</div>`;
}
function evidencePage(p){
  const m=p.metrics||{};
  return evidenceInner(p)+
    `<h4 class="blk-h">度量</h4>`+tbl(['指标','值','指标','值'],[
      ['字数',m.chars,'句均',m.avgLen],['参差',m.lenVar,'复沓率',m.repeatRate+'%'],
      ['偶对',m.parallel,'叠字',(m.redup||[]).length],['入声',m.rusheng,'密度',m.density],
      ['语体',m.register,'文言虚字',m.wen],['置信',p.meta.confidence+'%','引擎',p.meta.engine]
    ])+
    `<h4 class="blk-h">虚字</h4>`+kv(Object.entries((p.lexicon||{}).function_words||{}).map(([k,v])=>[k,(v||[]).map(o=>o.w+'×'+o.n).join('、')||'—']));
}

function imageryAtlas(p){
  const images=(p.imagery||[]).filter(x=>x&&x.word).slice(0,24);
  const words=images.flatMap(x=>String(x.word).split(/[、，,\s]+/).filter(Boolean));
  const freq=new Map();words.forEach(w=>freq.set(w,(freq.get(w)||0)+1));
  const top=[...freq].sort((a,b)=>b[1]-a[1]).slice(0,8);
  const categories=new Map();images.forEach(x=>{const k=x.cat||'其他';categories.set(k,(categories.get(k)||0)+Number(x.count||1));});
  const palette=['#9b4f45','#4c7374','#ad8a52','#71815e','#78677d','#9b765d'];
  const max=Math.max(1,...categories.values());
  const bars=[...categories].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v],i)=>
    `<div class="atlas-bar"><span>${esc(k)}</span><i><b style="width:${Math.max(5,Math.round(v/max*100))}%;background:${palette[i%palette.length]}"></b></i><em>${v}</em></div>`).join('');
  const chips=top.map(([w,n],i)=>`<span class="atlas-word" style="--tone:${palette[i%palette.length]}" title="出现 ${n} 次">${esc(w)}${n>1?`<small>×${n}</small>`:''}</span>`).join('');
  const rows=images.slice(0,12).map((x,i)=>`<details class="atlas-item"><summary><span class="atlas-index">${String(i+1).padStart(2,'0')}</span><b>${esc(x.word)}</b><span class="atlas-cat">${esc(x.cat||'意象')}</span><span class="atlas-emotion">${esc(x.emo||'')}</span><span class="atlas-count">${Number(x.count)||1} 次　⌄</span></summary><div class="atlas-detail">${x.why?`<p>${esc(x.why)}</p>`:''}<div class="atlas-meta">五行：${esc(x.wx||'未标注')} ${x.kin?`· 同调：${esc(x.kin)}`:''}</div>${Array.isArray(x.pos)&&x.pos.length?`<button type="button" class="atlas-quote" data-atlas-pos="${Number(x.pos[0])}">定位原文「${esc((p._text||'').slice(Number(x.pos[0]),Number(x.pos[0])+String(x.word).length))}」</button>`:''}</div></details>`).join('');
  return `<div class="atlas"><div class="atlas-overview"><div class="atlas-head"><span class="eyebrow">IMAGE VOCABULARY</span><h4>这篇作品的意象系统</h4><p>从反复出现的物象与语汇，观察作品如何营造情绪和意境。</p></div><div class="atlas-stats"><b>${images.length}</b><span>组意象</span><i></i><b>${words.length}</b><span>次提取</span></div><div class="atlas-charts"><div><h5>高频意象词</h5><div class="atlas-cloud">${chips||'<span class="dim">尚未提取到明确意象</span>'}</div></div><div><h5>意象类别</h5><div class="atlas-bars">${bars||'<span class="dim">暂无类别统计</span>'}</div></div></div></div><div class="atlas-list-head"><h4>逐项释读</h4><span>点开查看解释与原文位置</span></div><div class="atlas-list">${rows||'<p class="dim">尚无可展示的意象</p>'}</div></div>`;
}

/* ── 规则 vs 大模型 对照 ── */
function compare(base,llm){
  const rows=[];
  const g=(o,path)=>path.split('.').reduce((a,k)=>(a==null?a:a[k]),o);
  const add=(label,path,fmt)=>{
    const a=fmt?fmt(g(base,path)):g(base,path), b=fmt?fmt(g(llm,path)):g(llm,path);
    const diff=JSON.stringify(a)!==JSON.stringify(b);
    rows.push(`<tr class="${diff?'is-diff':''}"><td>${esc(label)}</td><td>${esc(Array.isArray(a)?a.join('、'):(a==null?'—':a))}</td><td>${esc(Array.isArray(b)?b.join('、'):(b==null?'—':b))}</td></tr>`);
  };
  add('定格','verdict.archName'); add('副','verdict.sub'); add('别号','title.epithet'); add('判分','verdict.score');
  add('主象','imagery',a=>(a||[]).slice(0,5).map(x=>x.word).join('、'));
  add('典故','allusions',a=>(a||[]).slice(0,5).map(x=>x.text).join('、'));
  add('五行','wuxing',a=>['木','火','土','金','水'].map(k=>k+((a||{})[k]||0)).join(' '));
  add('十二气','vector',a=>Object.entries(a||{}).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([k,v])=>(PM.Rules.V_NAME[k]||k)+v).join('、'));
  add('主情','emotion',a=>((a||{}).dominant||[]).map(x=>x.name+x.pct+'%').join('、'));
  add('性','temperament',a=>a?((a.type||'')+'·'+(a.label||'')):'—');
  add('价值','values',a=>((a||{}).top||[]).join('、'));
  add('暗影','shadow',a=>((a||{}).traits||[]).join(' / '));
  add('时世','era',a=>(a&&a.top)?(a.top+'（'+(a.conf==null?'?':a.conf)+'%）'):'—');
  add('社交','social',a=>(a&&a.need)?[(a.need||''),(a.conflict||'')].filter(Boolean).join('·'):'—');
  add('衣冠','portrait',a=>{const g=a&&a.garment;const k=g?(typeof g==='string'?g:(g.k||'')):'';return (k||a&&a.headwear)?[k,a&&a.headwear].filter(Boolean).join(' + '):'—';});
  add('景','portrait',a=>(a&&a.scene)||'—');
  add('设色','portrait',a=>(a&&a.paletteNames)?a.paletteNames+'':'—');
  return `<table class="tbl cmp"><thead><tr><th>维度</th><th>规则引擎</th><th>大模型</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <p class="dim">异处不必强同：规则读的是字面统计，模型读的是意思。两处同判，可信；两处分歧，值得自己想一想。</p>`;
}

 return { report, evidencePage, evidenceInner, annotated, compare, sec };
})();
