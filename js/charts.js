/* ══════════════════════════════════════════════════════════════
   诗镜 · charts.js · 纯 SVG 图表（雷达 / 条带 / 曲线 / 五行 / 环）
   一律返回 SVG 字符串，可直接 innerHTML，也可被打印与导出
   ══════════════════════════════════════════════════════════════ */
window.PM = window.PM || {};
PM.Charts = (function(){
const esc=PM.esc;
const INK='#2b2620', INK3='#8b8173', CINN='#a8323a', AZURE='#2f6b7a', GOLD='#9c7a3c', RULE='#d9c9a8';

/* ── 十二气雷达 ── */
function radar(vec, names, size=430){
  const keys=Object.keys(vec), N=keys.length, cx=size/2, cy=size/2+6, R=size/2-62;
  const ang=i=>-Math.PI/2 + i*2*Math.PI/N;
  const pt=(i,r)=>[cx+Math.cos(ang(i))*r, cy+Math.sin(ang(i))*r];
  let g='';
  // 网格
  [0.25,0.5,0.75,1].forEach(f=>{
    const p=keys.map((_,i)=>pt(i,R*f).map(v=>v.toFixed(1)).join(',')).join(' ');
    g+=`<polygon points="${p}" fill="none" stroke="${RULE}" stroke-width="${f===1?1.4:.8}" ${f===1?'':'stroke-dasharray="3 4"'}/>`;
  });
  keys.forEach((k,i)=>{ const [x,y]=pt(i,R);
    g+=`<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${RULE}" stroke-width=".7"/>`; });
  // 数据面
  const poly=keys.map((k,i)=>pt(i,R*Math.max(0.04,(vec[k]||0)/100)).map(v=>v.toFixed(1)).join(',')).join(' ');
  g+=`<polygon points="${poly}" fill="rgba(168,50,58,.16)" stroke="${CINN}" stroke-width="2" stroke-linejoin="round"/>`;
  keys.forEach((k,i)=>{ const [x,y]=pt(i,R*Math.max(0.04,(vec[k]||0)/100));
    g+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="${CINN}"/>`; });
  // 轴标
  keys.forEach((k,i)=>{ const [x,y]=pt(i,R+26); const v=vec[k]||0;
    const anchor=Math.abs(x-cx)<10?'middle':(x>cx?'start':'end');
    g+=`<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="${anchor}" font-size="14" fill="${v>=70?CINN:INK}" font-weight="${v>=70?700:400}" font-family="Kaiti SC,KaiTi,serif">${esc(names[k]||k)}</text>
        <text x="${x.toFixed(1)}" y="${(y+19).toFixed(1)}" text-anchor="${anchor}" font-size="10.5" fill="${INK3}" font-family="ui-monospace,monospace">${Math.round(v)}</text>`; });
  // 中宫
  g+=`<circle cx="${cx}" cy="${cy}" r="26" fill="#fdf7ea" stroke="${RULE}"/>
      <text x="${cx}" y="${cy-1}" text-anchor="middle" font-size="13" fill="${INK3}" font-family="Kaiti SC,KaiTi,serif">十二气</text>
      <text x="${cx}" y="${cy+14}" text-anchor="middle" font-size="10" fill="${RULE}" letter-spacing="2">VITALS</text>`;
  return `<svg viewBox="0 0 ${size} ${size+12}" width="${size}" height="${size+12}" role="img" aria-label="十二气雷达图">${g}</svg>`;
}

/* ── 横向条带组 ── */
function bars(rows, opts={}){
  const max=opts.max||100, unit=opts.unit||'';
  return `<div class="bar-list">`+rows.map(r=>{
    const pct=Math.max(0,Math.min(100, Math.round((r.v/max)*100)));
    return `<div class="bar-row"><span class="lab" title="${esc(r.k)}">${esc(r.k)}</span>
      <span class="track"><i class="${r.cool?'cool':''}" style="width:${pct}%"></i></span>
      <span class="num">${opts.raw?esc(r.v):Math.round(r.v)+unit}</span></div>`;
  }).join('')+`</div>`;
}

/* ── 情绪曲线 ── */
function curve(points, w=760, h=210){
  if(!points||!points.length) return '<p class="r-p dim">（无曲线数据）</p>';
  const padL=46,padR=22,padT=20,padB=34;
  const X=p=>padL+(p.pos/100)*(w-padL-padR);
  const Y=v=>padT+((1-Math.max(-1,Math.min(1,v)))/2)*(h-padT-padB);
  let path='', dots='', zones='';
  points.forEach((p,i)=>{ const x=X(p).toFixed(1), y=Y(p.val).toFixed(1);
    path+= (i? ` L${x},${y}` : `M${x},${y}`); dots+=`<circle cx="${x}" cy="${y}" r="3" fill="${p.val>=0?AZURE:CINN}"/>`; });
  // 平滑填充
  const area=path+` L${X(points.at(-1)).toFixed(1)},${Y(0).toFixed(1)} L${X(points[0]).toFixed(1)},${Y(0).toFixed(1)} Z`;
  [-1,-0.5,0,0.5,1].forEach(v=>{ const y=Y(v); zones+=`<line x1="${padL}" y1="${y}" x2="${w-padR}" y2="${y}" stroke="${v===0?RULE:'none'}" stroke-dasharray="${v===0?'':'3 5'}"/>
    ${v!==0?`<line x1="${padL}" y1="${y}" x2="${w-padR}" y2="${y}" stroke="${RULE}" stroke-width=".5" stroke-dasharray="2 6"/>`:''}`; });
  const labels=points.filter(p=>p.label&&p.label!=='转').map(p=>
    `<text x="${X(p).toFixed(1)}" y="${h-10}" text-anchor="middle" font-size="12" fill="${INK3}" font-family="Kaiti SC,KaiTi,serif">${esc(p.label)}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="情绪曲线">
    <defs><linearGradient id="cvArea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="rgba(47,107,122,.20)"/><stop offset="1" stop-color="rgba(168,50,58,.14)"/></linearGradient></defs>
    ${zones}
    <path d="${area}" fill="url(#cvArea)"/>
    <path d="${path}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    <line x1="${padL}" y1="${Y(1)}" x2="${padL}" y2="${Y(-1)}" stroke="${RULE}"/>
    ${[[1,'喜'],[0.5,'怡'],[0,'平'],[-0.5,'郁'],[-1,'恸']].map(([v,t])=>
      `<text x="${padL-8}" y="${Y(v)+4}" text-anchor="end" font-size="11.5" fill="${INK3}" font-family="Kaiti SC,KaiTi,serif">${t}</text>`).join('')}
    ${labels}</svg>`;
}

/* ── 五行盘 ── */
function wuxing(wx){
  const order=['木','火','土','金','水'];
  const cells=order.map(k=>{
    const v=wx[k]||0, meta=PM.WUXING[k]||{};
    const r=26, c=Math.round((v/100)*2*Math.PI*r);
    return `<div class="wx ${k}" title="${esc(meta.org||'')}">
      <b>${k}</b><div class="n">${esc(meta.virtue||'')} · ${esc(meta.season||'')}</div>
      <svg viewBox="0 0 70 70" width="66" height="66" style="margin:6px auto 2px;display:block">
        <circle cx="35" cy="35" r="${r}" fill="none" stroke="${RULE}" stroke-width="6"/>
        <circle cx="35" cy="35" r="${r}" fill="none" stroke="${meta.c||INK}" stroke-width="6" stroke-linecap="round"
          stroke-dasharray="${c} ${(2*Math.PI*r-c).toFixed(1)}" transform="rotate(-90 35 35)"/>
        <text x="35" y="40" text-anchor="middle" font-size="16" fill="${meta.c||INK}" font-family="ui-monospace,monospace">${v}</text>
      </svg>
      <div class="v">${esc(meta.color||'')}色 · ${esc(meta.taste||'')}味</div></div>`;
  }).join('');
  return `<div class="wuxing-board">${cells}</div>`;
}

/* ── 分数环 ── */
function ring(val, label, sub){
  const r=52, C=2*Math.PI*r, c=Math.round(Math.max(0,Math.min(100,val))/100*C);
  return `<div class="score-ring"><svg viewBox="0 0 120 120" width="120" height="120">
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="${RULE}" stroke-width="9"/>
    <circle cx="60" cy="60" r="${r}" fill="none" stroke="${CINN}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c} ${C-c}"/>
  </svg><div class="val"><div><b>${Math.round(val)}</b><i>${esc(label||'')}</i></div>${sub?`<i style="position:absolute;bottom:-2px">${esc(sub)}</i>`:''}</div></div>`;
}

/* ── 饼 / 占比条 ── */
function share(rows){
  const cs=[CINN,AZURE,GOLD,'#5b7f4a','#7c5b8a',INK3];
  let acc=0;
  const segs=rows.map((r,i)=>{ const w=r.pct||r.v||0; const html=
    `<div style="flex:${Math.max(w,2)} 0 0;background:${cs[i%cs.length]};height:100%" title="${esc(r.name||r.k)} ${w}%"></div>`; acc+=w; return html; }).join('');
  const legend=rows.map((r,i)=>`<span class="pill"><i style="display:inline-block;width:9px;height:9px;background:${cs[i%cs.length]};border-radius:2px;margin-right:6px"></i>${esc(r.name||r.k)} <small>${r.pct||r.v}%</small></span>`).join('');
  return `<div style="display:flex;height:16px;border-radius:5px;overflow:hidden;border:1px solid ${RULE};margin:10px 0 8px">${segs}</div><div class="pill-row">${legend}</div>`;
}

/* ── 韵式图 ── */
function rhymeScheme(scheme){
  if(!scheme) return '';
  const cs={'A':CINN,'B':AZURE,'C':GOLD,'D':'#5b7f4a','E':'#7c5b8a','F':'#6b6560','G':INK,'·':RULE};
  return `<div class="tags">`+[...scheme].filter(c=>c!==' ').map((c,i)=>
    `<span class="tag" style="border-color:${cs[c]||RULE};color:${c==='·'?INK3:(cs[c]||INK)}"><small style="opacity:.55;margin-right:5px">${i+1}</small>${c==='·'?'仄收':esc(c)+' 韵'}</span>`).join('')+`</div>`;
}

/* ── 散点：意象 × 情绪 × 频次 ── */
function imageryScatter(items, w=720, h=250){
  if(!items||!items.length) return '<p class="r-p dim">（取象稀疏，不足成图）</p>';
  const padL=54,padR=26,padT=22,padB=40;
  const maxN=Math.max(...items.map(i=>i.n||i.count||1));
  const valence={'思念':.2,'凄清':-.8,'旷适':.7,'壮志':.5,'柔愁':-.4,'孤高':-.1,'豪':.5,'高洁':.1};
  const V=x=>{ const v=valence[x]; return v==null? 0 : v; };
  const X=i=>padL+ (i/Math.max(items.length-1,1))*(w-padL-padR);
  const Y=v=>padT+((1-Math.max(-1,Math.min(1,v)))/2)*(h-padT-padB);
  const dots=items.map((it,i)=>{
    const y=Y(V(it.emo)), r=4+Math.min(16,(it.n||it.count||1)*2.4);
    return `<g><circle cx="${X(i).toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${CINN}" fill-opacity=".22" stroke="${CINN}" stroke-width="1.4"/>
      <text x="${X(i).toFixed(1)}" y="${(y-r-5).toFixed(1)}" text-anchor="middle" font-size="12.5" fill="${INK}" font-family="Kaiti SC,KaiTi,serif">${esc(it.word)}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="意象谱">
    <line x1="${padL}" y1="${Y(0)}" x2="${w-padR}" y2="${Y(0)}" stroke="${RULE}"/>
    <text x="${padL-8}" y="${Y(.8)+4}" text-anchor="end" font-size="11" fill="${INK3}">暖</text>
    <text x="${padL-8}" y="${Y(-.8)+4}" text-anchor="end" font-size="11" fill="${INK3}">冷</text>
    ${dots}<text x="${w/2}" y="${h-8}" text-anchor="middle" font-size="11" fill="${INK3}">← 按频次降序 · 圆径 = 出现次数 →</text></svg>`;
}
return { radar, bars, curve, wuxing, ring, share, rhymeScheme, imageryScatter };
})();
