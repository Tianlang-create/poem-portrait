/* ══════════════════════════════════════════════════════════════
   诗镜 · rules.js · 内置古典引擎（离线，产出与 LLM 同 schema）
   ══════════════════════════════════════════════════════════════ */
window.PM = window.PM || {};
PM.Rules = (function(){

const V_KEYS = ['qia','yu','hao','xi','ruan','feng','zhi','qing','you','chi','mi','jie'];
const V_NAME = {qia:'旷达',yu:'郁结',hao:'豪放',xi:'清寂',ruan:'柔婉',feng:'风骨',
  zhi:'哲思',qing:'情趣',you:'忧世',chi:'痴情',mi:'隐逸',jie:'孤高'};
const VALENCE = {qia:2,hao:1.5,qing:2,xi:-0.3,ruan:0,feng:0.5,zhi:0,you:-1.5,chi:-0.3,mi:0.6,jie:0,yu:-2};

/* ── 伪随机（按文本指纹，稳定又各篇不同） ── */
function seedOf(s, salt){ let h=2166136261 ^ (salt||0);
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); }
  return h>>>0; }
function rng(seed){ let x=seed||1; return ()=>{ x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0; return x/4294967296; }; }
const pick=(r,arr)=>arr[Math.floor(r()*arr.length)%arr.length];

/* ── 基础切分 ── */
const P_SENT=/[。！？!?；;\n]/;
function sentences(t){
  const out=[]; let buf='';
  for(const ch of t){ if(P_SENT.test(ch)){ if(buf.trim()) out.push(buf.trim()); buf=''; } else buf+=ch; }
  if(buf.trim()) out.push(buf.trim());
  return out.length?out:[t.trim()];
}
function linesOf(t){ return t.split(/\n+/).map(s=>s.trim()).filter(Boolean); }
function hanCount(t){ return (t.match(/[\u4e00-\u9fff]/g)||[]).length; }

/* ── 意象扫描 ── */
function scanImagery(text){
  const found = new Map();
  for(const rec of PM.IMAGERY){
    const [word,cat,emo,wx,v,draw,ex]=rec;
    if(!word||word.length<1) continue;
    let idx=-1, n=0; const pos=[];
    while((idx=text.indexOf(word, idx+1))>=0){ n++; if(pos.length<4) pos.push(idx); if(n>60) break; }
    if(!n) continue;
    const key=word;
    if(found.has(key) && found.get(key).word.length>=word.length) continue;
    found.set(key,{word,cat,emo,wx,v:v||{},draw:draw||{},kin:(ex&&ex.s)||'',count:n,pos});
  }
  // 剔除被更长词包含的短词（「月」被「明月」吃掉）
  const arr=[...found.values()];
  return arr.filter(a=>!arr.some(b=>b!==a && b.word.includes(a.word) && b.word.length>a.word.length && b.count>=a.count*0.6));
}

/* ── 向量与五行 ── */
function accumulate(vec, src, k){ for(const key in src) if(V_KEYS.includes(key)) vec[key]=(vec[key]||0)+(src[key]*(k==null?1:k)); }
function normalize(vec){
  const vals=V_KEYS.map(k=>vec[k]||0), max=Math.max(...vals,1e-6);
  const o={}; V_KEYS.forEach(k=>o[k]=Math.round(100*(vec[k]||0)/max)); return o;
}

/* ── 句法 / 计量 ── */
function metrics(text, sents){
  const n=sents.length, L=sents.map(s=>hanCount(s)||1);
  const avg=L.reduce((a,b)=>a+b,0)/n;
  const varr=Math.sqrt(L.reduce((a,b)=>a+(b-avg)**2,0)/n);
  const cnt=(re)=>(text.match(re)||[]).length;
  const chars=hanCount(text)||1;
  const excl=cnt(/[！!]/g), query=cnt(/[？?]/g), ellip=cnt(/…{1,2}|⋯/g), comma=cnt(/[，,]/g), dun=cnt(/、/g);
  // 叠字
  const redup=[...new Set((text.match(/([\u4e00-\u9fff])\1/g)||[]))];
  // 对偶：相邻两句字数相等且≥4
  let parallel=0;
  for(let i=0;i<n-1;i++){ const a=sents[i],b=sents[i+1];
    if(hanCount(a)===hanCount(b) && hanCount(a)>=4 && hanCount(a)<=14 && !a.includes(b) && redup.length>=0){
      let same=0; const A=[...a],B=[...b],m=Math.min(A.length,B.length);
      for(let j=0;j<m;j++) if(A[j]===B[j]) same++;
      if(same/m<0.45) parallel++;
    }}
  // 复沓：高频二字组
  const bg=new Map(); const han=text.replace(/[^\u4e00-\u9fff]/g,'');
  for(let i=0;i<han.length-1;i++){ const g=han.slice(i,i+2); bg.set(g,(bg.get(g)||0)+1); }
  const topBg=[...bg.entries()].filter(([,c])=>c>=3).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const repeatRate=topBg.reduce((a,[,c])=>a+c,0)/Math.max(han.length-1,1);
  // 色彩 / 声音
  const colorHits=[]; for(const fam in PM.COLORS){ const hit=PM.COLORS[fam].filter(c=>text.includes(c));
    if(hit.length) colorHits.push({fam,chars:hit.join(''),n:hit.reduce((a,c)=>a+cnt(new RegExp(c,'g')),0)}); }
  const rusheng=(PM.SOUNDS.入声字||[]).filter(z=>text.includes(z)).length;
  // 语体文白
  const bai=(text.match(/的|了吗|了吗|我们|他们|自己|时候|东西|一个|什么|没有|就是|因为|但是/g)||[]).length;
  const wen=(text.match(/之|其|而|以|乎|者|也|矣|焉|夫|盖|岂|曷|诸|耳/g)||[]).length;
  const register = bai>wen*1.4 ? '语体' : wen>bai*2 ? '文言' : '半文半白';
  return { chars, n, avgLen:+avg.toFixed(1), lenVar:+varr.toFixed(1),
    excl, query, ellip, comma, dun,
    exclRate:+(excl/n).toFixed(2), queryRate:+(query/n).toFixed(2), commaRate:+(comma/chars*100).toFixed(1),
    redup, parallel, repeatRate:+(repeatRate*100).toFixed(1), topBg,
    colorHits, rusheng, register, bai, wen,
    density:+(han.length/(text.length||1)).toFixed(2) };
}

/* ── 格律 / 用韵 ── */
function prosody(text){
  const ls=linesOf(text).flatMap(l=>l.split(/[。！？；]/).map(s=>s.trim()).filter(Boolean));
  const lens=ls.map(l=>(l.match(/[\u4e00-\u9fff]/g)||[]).length).filter(x=>x>0);
  const uniq=[...new Set(lens)], counts={}; lens.forEach(x=>counts[x]=(counts[x]||0)+1);
  const dominantLen=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
  let type='无整齐句式（自由体／散文）';
  if(lens.length>1){
    if(uniq.length===1){ type=`齐言 · 每句 ${uniq[0]} 字`; }
    else if(uniq.every(u=>u===dominantLen[0])||dominantLen[1]/lens.length>.7){ type=`以 ${dominantLen[0]} 言为主，间有错落`; }
    else type='杂言 · 长短句';
  }
  // 交韵：句末字归类
  const tails=ls.map(l=>{ const m=l.match(/([\u4e00-\u9fff])[。，、！？\s]*$/); return m?m[1]:''; }).filter(Boolean);
  const rhymeMap={}, rhymeGroups={};
  for(const [g,zis] of Object.entries(PM.SOUNDS.平水宽韵)){
    for(const z of zis){ if(tails.includes(z)){ rhymeMap[z]=g; (rhymeGroups[g]=rhymeGroups[g]||[]).push(z); } } }
  const bestRhyme=Object.entries(rhymeGroups).sort((a,b)=>b[1].length-a[1].length)[0];
  const scheme=[]; let seen={}; let tag=0; const letters='ABCCDEFG';
  tails.forEach(z=>{ const g=rhymeMap[z]; if(!g){scheme.push('·');return;}
    if(seen[g]==null){ seen[g]=tag++; } scheme.push(letters[seen[g]]||'·'); });
  const rushengTail=tails.filter(z=>(PM.SOUNDS.入声字||[]).includes(z)).length;
  return { type, lenStats:{uniq,dominant:dominantLen&&dominantLen[0]}, tails:tails.slice(0,40),
    scheme:scheme.join(' '), rhyme: bestRhyme?`疑属「${bestRhyme[0]}」部（押${bestRhyme[1].join('、')}）`:'未辨成部（或换韵／非韵文）',
    rhymeN: bestRhyme?bestRhyme[1].length:0, rushengTail,
    mood: bestRhyme? rhymeMood(bestRhyme[0]) : '不系于韵，节奏由句势自生',
    notes:[] };
}
function rhymeMood(g){ return ({东:'洪亮开阔，宜豪',真:'细密真切，宜叙',支:'轻扬缠绵，宜情',阳:'嘹亮堂皇，宜壮',
  先:'清越悠远，宜思',尤:'沉郁回环，宜愁',侵:'幽咽内敛，宜独',寒:'宽缓苍凉，宜慨'})[g]||''; }

/* ── 典故 ── */
function scanAllusion(text){
  const out=[];
  for(const rec of PM.ALLUSIONS){
    const [text0,tag,kind,who,v,ex]=rec;
    if(typeof text0!=='string'||text0.length<2) continue;
    if(text.includes(text0)) out.push({text:text0,tag,kind,who,v:v||{},src:(ex&&ex.s)||'',why:allusionWhy(text0,who,tag)});
  }
  return out.sort((a,b)=>b.text.length-a.text.length);
}
function allusionWhy(t,who,tag){
  return {庄周:'以物我两忘消解是非，说明你不肯把一时得失当回事。',
    屈原:'香草美人之思：把志节写在物象上，受委屈也不改口。',
    陶潜:'见「归」字血脉：你把生活的主动权从别处收回自己手里。',
    苏轼:'一蓑烟雨的处置法：把苦难就地转译成可过的日子。',
    杜甫:'代他人受苦的倾向，忧不在己而在众。',
    辛弃疾:'壮志与时光对冲，力气没处使的闷。',
    李清照:'把极私密的感受写得极克制，是本事也是负担。',
    王维:'静中取境，你需靠独处恢复。',
    曹操:'对时间的紧迫感压着你不让松。',
    李白:'自我估值极高，不受场面折价。',
    陆游:'一件事记了很多年，仍未放下。',
    曹雪芹:'看得见繁华背面那条「散」的线索。',
    海子:'对素朴生活有近乎执念的向望。',
    北岛:'对权威叙事天然怀疑，先证而后信。',
    加缪:'承认荒诞，仍决定把石头推上去。',
    王国维:'习惯把自身处境抬高一格来看。'
  }[who] || (who? `借「${who}」之事，说自己未便直说之意（${tag||''}）。` : `语涉「${t}」，见阅读面所在。`);
}

/* ── 时代签名 ── */
/* 单字虚词一律不计（误伤太多），惟独列入此表的除外——它们是一朝的硬指纹。
   旧病：k.length<2 全丢，于是《离骚》三见「兮」也计不上分，反判作今人语感。
   「些」曾入此表，实误：它在今文里是「那些／一些」之常字，密度压倒招魂之遗响，
   凡今人习作必误攀先秦——已删。留者皆今文几乎绝迹之字，方可当指纹。*/
const ERA_MONO = { '兮':['先秦',2], '猗':['先秦',2],
  '俺':['金元',2], '咱':['金元',2], '恁':['金元',1.5], '您':['近现代',1.5] };
/* 白话刹车：古人集中偶用一两个今字，不足以认作一朝语感；今人习作里偶见
   「些／了／人」亦不足以附会先秦。故先测今语密度，据其高低缩放一切签名分——
   密度高则古人分数一并压低（只留「今人语感」），密度低则今人签名同样不硬撑。 */
function baihuaPressure(text){
  const per=100/Math.max(text.replace(/\s+/g,'').length,1);
  const c=(re)=>(text.match(new RegExp(re.source,'g'))||[]).length;
  const ded=c(/的|了|吗|呢|啊|吧/), is=c(/是/), pron=c(/[我你她它们]/), zhi=c(/[之乎也而焉矣盖夫其则者]/);
  const mods=(text.match(MODERN_WORDS)||[]).length;
  const lineAvg=(()=>{ const ls=text.split(/\n/).map(s=>s.trim()).filter(Boolean);
    return ls.length? ls.reduce((a,s)=>a+s.replace(/\s+/g,'').length,0)/ls.length : 0 })();
  /* 今语密度：语气词与代词为主，「是」折半（文言有「是故／是非」），今事物名一票足矣 */
  return { n:(ded*1.7+is*0.8+pron*0.8+mods*2.6)*per, zhi:zhi*per, mu:lineAvg, mods };
}
const MODERN_WORDS = /手机|电脑|短信|电话|邮件|冰箱|火车|汽车|机票|公寓|房租|公司|同事|老板|会议|项目|微信|咖啡|牛奶|宿舍|工位|电梯|地铁|公交|超市|外卖|照片|台灯|路灯|失眠|键盘|屏幕|打卡|项目群|微信里|同学会/g;
function eraScore(text, allusions){
  const tally={};
  const ensure=(e)=>(tally[e]||(tally[e]={score:0,hits:[],hint:''}));
  const bp=baihuaPressure(text);
  /* 今语之骨「的／了」：文言里亦偶见（「了却君王天下事」「马作的卢飞快」），
     故须两见以上、且文言虚词稀薄者方计入——否则辛弃疾要被判成今人。*/
  if(bp.zhi<4) for(const k of ['的','了']){
    const n=text.split(k).length-1; if(n<2) continue;
    const t=ensure('近现代'); t.score += Math.min(n,6)*0.9; t.own=(t.own||0)+1; if(!t.hits.includes(k))t.hits.push(k);
  }
  for(const e of PM.ERA_SIGNATURES){
    const t=ensure(e.era); t.hint=e.hint;
    for(const k of e.k){
      if(!k) continue;
      if(k.length<2) continue;               /* 单字交给下面的指纹表 */
      const n=(text.split(k).length-1); if(!n) continue;
      t.score += Math.min(n,3)*e.w;          /* 累计封顶三次，防一词刷满 */
      t.own=(t.own||0)+1;                    /* 语汇亲见——本人笔下之语感 */
      if(!t.hits.includes(k)) t.hits.push(k);
    }
    /* 该期篇名/作者被点名（引用、拟作）：算旁证，权重压低——引用不等于 Own 的语感 */
    for(const a of (e.allusion||[])){
      if(a&&a.length>=2&&text.includes(a)){ t.score+=1.2*e.w; t.cite=(t.cite||0)+1;
        if(!t.hits.includes(a))t.hits.push('援引'+a); break; }
    }
  }
  /* 单字指纹：不论是否写进各期 k，一律生效；同字重复封顶三次 */
  for(const k in ERA_MONO){
    const [era,val]=ERA_MONO[k]; const n=text.split(k).length-1; if(!n) continue;
    const t=ensure(era); t.score += Math.min(n,3)*val;
    t.own=(t.own||0)+1;
    if(!t.hits.includes(k)) t.hits.push(k);
  }
  for(const a of allusions){ const era=({庄周:'先秦',屈原:'先秦',陶潜:'六朝',王维:'盛唐',李白:'盛唐',杜甫:'中晚唐',
    李商隐:'中晚唐','李煜':'晚唐五代',柳永:'北宋',欧阳修:'北宋',苏轼:'北宋',范仲淹:'北宋',李清照:'南宋',陆游:'南宋',
    辛弃疾:'南宋',姜夔:'南宋',文天祥:'宋',马致远:'金元',张养浩:'金元',汤显祖:'明',曹雪芹:'清',龚自珍:'清',
    王国维:'近现代',纳兰性德:'清',洪昇:'清',孔尚任:'清',蒲松龄:'清',王勃:'初唐',嵇康:'六朝',阮籍:'六朝',
    谢安:'六朝',王羲之:'六朝',林逋:'北宋',海子:'近现代',顾城:'近现代',北岛:'近现代',普希金:'近现代',泰戈尔:'近现代',加缪:'近现代',海明威:'近现代'})[a.who];
    if(era && tally[era]) { tally[era].score+=6*a.text.length*0.4; tally[era].cite=(tally[era].cite||0)+1;
      tally[era].hits.push(a.text); } }
  /* 引用不等于语感：通篇只点名一朝之人事、而其语汇全不相干者，其分折半。
     《报任安书》连举文王、仲尼、屈原、左丘（先秦人事），句法却是汉文——
     旧病：先秦纯得引用分 6，压过汉魏亲见语汇 6，误判先秦。*/
  for(const e in tally){ const t=tally[e];
    if(!t.own && t.cite) t.score=+(t.score*0.6).toFixed(2) }
  /* 白话刹车：今语密度高而文言虚词稀薄者，古人各期一并折损（偶用一二古字不成一朝语感）。
     反向亦然——文言虚词稠密时，「的／了」之属不足以立「近现代」。*/
  if(bp.zhi<4){
    const baihua = bp.n>=9 || bp.mods>=1;
    if(baihua){
      const damp = bp.mods>=2 ? 0.14 : (bp.n>=16 ? 0.2 : 0.4);
      for(const e in tally){ if(e==='近现代'||e==='无显著时世特征（今人语感）') continue;
        const t=tally[e];
        if(t.score>0){ t.score=+(t.score*damp).toFixed(2);
          if(!t.hits.includes('今语')) t.hits.push('今语密度 '+bp.n.toFixed(1)) } }
      const m=ensure('近现代'); m.hint='新名词、欧化、语体';
      m.score += 6 + Math.min(bp.mods,4)*2;
      if(bp.mods && !m.hits.includes('今事物名')) m.hits.push('今事物名 '+bp.mods+' 见');
    }
  } else {
    const m=tally['近现代'];
    if(m && m.score>0 && m.hits.every(h=>h==='的'||h==='了')) m.score*=0.5;
  }
  const ranked=Object.entries(tally).map(([era,o])=>({era,score:+o.score.toFixed(1),hits:o.hits.slice(0,5),hint:o.hint}))
    .sort((a,b)=>b.score-a.score);
  /* 全无时代签名时不可硬指一派（旧病：并列零分时取排序首位，误报「先秦」）*/
  if(!ranked.length || ranked[0].score<=0) return [{era:'无显著时世特征（今人语感）',score:0,hits:[],
    hint:'语汇与句法不属任何一朝之签名，不必附会古人'}];
  return ranked;
}

/* ── 情绪曲线 ── */
function curve(text, marks, segs=14){
  const body=text.replace(/\s+/g,''); const L=Math.ceil(body.length/segs);
  const out=[];
  for(let i=0;i<segs;i++){
    const seg=body.slice(i*L,(i+1)*L); if(!seg) continue;
    let v=0,w=0;
    for(const m of marks){ const s=m.start/L|0; if(s===i){ v+=(VALENCE[m.emoKey]||0)*m.weight; w+=m.weight; } }
    for(const k in PM.EMO_WORDS){ const hit=PM.EMO_WORDS[k].filter(x=>seg.includes(x)).length;
      if(hit){ v+=(VALENCE[({qia:'旷达',yu:'郁结',hao:'豪放',xi:'清寂',ruan:'柔婉',feng:'风骨',zhi:'哲思',qing:'情趣',you:'忧世',chi:'痴情',mi:'隐逸',jie:'孤高'})[k]]||0)*hit*.6; w+=hit*.6; } }
    out.push({ pos:Math.round((i+.5)*100/segs), val:+(w? v/(w): 0).toFixed(2), label:i===0?'起':i>=segs-1?'结':'转' });
  }
  return out;
}

/* ── 原型裁定 ── */
const ARCH_W = {
  豪士:{hao:3,feng:2,qia:1,qing:1,mi:-1,xi:-1},
  隐沦:{mi:3,xi:2,qia:2,jie:1,you:-1,hao:-1},
  孤臣:{you:3,feng:2,zhi:1,jie:1,qing:-1},
  词仙:{ruan:2,yu:2,chi:2,xi:1,jie:1,zhi:1},
  达者:{qia:3,zhi:2,hao:1,mi:1,yu:-2},
  寒儒:{xi:1,you:1,zhi:1,jie:1,hao:-2,qing:-1},
  游侠:{hao:2,feng:3,qing:1,yu:-2,xi:-2},
  '闺秀／清才':{ruan:3,chi:2,zhi:1,jie:1,hao:-1,feng:.5},
  方外:{xi:3,mi:2,zhi:2,jie:1,you:-.5,hao:-1}
};
function decideArch(vec, wx, m, allusions){
  const sc={};
  for(const a in ARCH_W){ let s=0; for(const k in ARCH_W[a]) s+=(vec[k]||0)*ARCH_W[a][k]/100*10; sc[a]=s; }
  for(const key in wx){ if(wx[key]>=70){ const map={火:['豪士','游侠'],水:['达者','词仙'],木:['隐沦','方外'],金:['孤臣','游侠'],土:['寒儒','孤臣']};
    (map[key]||[]).forEach(a=>sc[a]=(sc[a]||0)+8); } }
  for(const a of allusions){ if(sc[a.who]!==undefined) continue;
    const boost=({李白:'豪士',辛弃疾:'孤臣',苏轼:'达者',陶潜:'隐沦',杜甫:'孤臣',李清照:'闺秀／清才',李煜:'词仙',
      王维:'方外',曹雪芹:'词仙',屈原:'孤臣',龚自珍:'豪士',柳永:'词仙',海子:'方外',北岛:'游侠',加缪:'达者'})[a.who];
    if(boost) sc[boost]=(sc[boost]||0)+a.text.length*1.2; }
  if(m.register==='语体') { sc['达者']+=3; sc['词仙']+=2; }
  const ranked=Object.entries(sc).sort((a,b)=>b[1]-a[1]);
  return ranked.map(([k,v])=>({key:k,name:PM.ARCHETYPES[k].name,score:Math.round(v)}));
}

/* ── 判词 / 别号 ── */
const JUDGE={
  旷达:['胸中元自贮烟霞','一蓑{A}任岁华','莫问前途风与雨','此心安处是吾家',
        '{A}边行过万重沙','回首从来无愧怍','人间万事付杯茶'],
  郁结:['{A}落心头几万重','欲言还止倚残釭','春蚕到死丝方尽','一寸柔肠百结缝',
        '写出{A}字未终','此愁不向人前说','只有灯花知夜逢'],
  豪放:['袖里长虹欲贯天','{A}为酒海为盏','平生不解低頭意','遇着不平便向前',
        '大鹏一怒撼昆仑','莫以功名量此老','胸中十万甲兵攒'],
  清寂:['一榻清风万虑删','{A}相对两无言','不须更觅安心法','静处听来水石喧',
        '门前苔色上衣斑','人间闹处非吾事','只把疏狂换薄寒'],
  柔婉:['{A}影人初静','灯花落子时','一寸柔肠万缕丝','不妨憔悴为相知',
        '写成小字又迟迟','此情甘受浑闲事','只恐年年梦里知'],
  风骨:['霜雪满肩浑不觉','{A}为誓石为心','宁可枝头抱香死','不向东风乞暖阴',
        '一身能抵万言喑','脊梁自是天生硬','直到白头不改鍼'],
  哲思:['{A}不问何年有','把酒青天问古今','万物本来齐得失','一源随处见天心',
        '浮云苍狗等闲阴','莫将身世论屈伸','且向无声听大音'],
  情趣:['{A}闲处最关情','折得疏枝插胆瓶','人间有味是清欢','小事也能笑半生',
        '不负春风与晚晴','偶逢闲事须尽兴','留与他年说梦影'],
  忧世:['眼里苍生心上雪','{A}都作泪痕看','愿得广厦千万间','不惮此身独自寒',
        '笔底风雷未肯安','莫道书生无一用','一言可为万人肝'],
  痴情:['一生甘为{A}误','写到相思字字迟','纵教衣带宽尽也','此心不改只如斯',
        '人间富贵非吾愿','来世还寻旧约时'],
  隐逸:['{A}深处着闲身','不种桃花只种真','门外车尘随水去','壶中日月付闲人',
        '此间风月不属尘','归来且共山僧语','一笑忘机对白蘋'],
  孤高:['{A}元是雪中枝','不嫁东风不自悲','冰雪满襟谁与语','宁教世上笑吾痴',
        '寸心不许寸阴移','孤芳未必无人识','留取幽香待岁迟']
};
const SUFFIX={豪士:'醉侯',隐沦:'山人',孤臣:'逐臣',词仙:'词仙',达者:'散人',寒儒:'寒儒',
  游侠:'侠少','闺秀／清才':'清才',方外:'道人'};
function judge(r){
  const dom=r.vectorTop.map(v=>v.k);
  const A=(r.imagery[0]&&r.imagery[0].word)||'云山';
  const r0=r._rand;
  const lines=[];
  dom.slice(0,3).forEach((k,i)=>{
    const bank=JUDGE[k]||JUDGE.旷达;
    lines.push(pick(r0,bank).replace(/\{A\}/g, (r.imagery[i]&&r.imagery[i].word)||A));
  });
  const tail=pick(r0,['他年若有人重读，知是胸中一段奇。','揽镜相看不相识，原来此人是君诗。',
    '莫怪镜中颜色好，笔端风骨不曾移。','纸上风云三寸管，胸中丘壑一壶天。']);
  return { verse: lines.join('\n'), tail };
}
function epithet(r){
  const img=(r.imagery[Math.floor(r.imagery.length/2)]||r.imagery[0]||{word:'云中'}).word;
  const suf=SUFFIX[r.archKey]||'居士';
  const pre=pick(r._rand,['','听','抱','对','卧','煮','拾','枕','骑','守']);
  return (pre?pre+img:img+pre)+suf;
}

/* ══════════ 主分析 ══════════ */
function analyze(text, opts={}){
  text=String(text||'').trim();
  const salt=opts.salt||0;
  const r=rng(seedOf(text,salt));
  const sents=sentences(text), ls=linesOf(text);
  const m=metrics(text,sents);
  const rawImagery=scanImagery(text);
  const allusions=scanAllusion(text);
  const marks=[];
  for(const im of rawImagery){ for(const p of im.pos) marks.push({start:p,end:p+im.word.length,word:im.word,
      cls:'imagery',emoKey:Object.keys(im.v)[0],emo:Object.keys(im.v)[0]?V_NAME[Object.keys(im.v)[0]]:'',weight:1}); }

  // 向量
  const vec={}; V_KEYS.forEach(k=>vec[k]=0);
  for(const im of rawImagery) accumulate(vec, im.v, im.count*(im.word.length>1?1.35:0.7));
  for(const k in PM.EMO_WORDS){ const key={旷达:'qia',郁结:'yu',豪放:'hao',清寂:'xi',柔婉:'ruan',风骨:'feng',
      哲思:'zhi',情趣:'qing',忧世:'you',痴情:'chi',隐逸:'mi',孤高:'jie'}[k];
    let n=0; for(const w of PM.EMO_WORDS[k]) n+=text.split(w).length-1;
    if(n) vec[key]=(vec[key]||0)+n*1.15; }
  // 句法修正
  vec.hao+=m.excl*2.2; vec.zhi+=m.query*2.6; vec.yu+=m.ellip*1.8+m.redup.length*1.6;
  vec.feng+=m.parallel*1.1; vec.qia+=(m.avgLen>18?2:0); vec.xi+=(m.avgLen<9?2.5:0);
  vec.ruan+=(m.comma/ Math.max(m.chars,1)*100>7?2:0); vec.mi+=(m.register==='文言'?1.5:0);
  if(m.lenVar<3.2) vec.jie+=2;            // 句式整饬 → 自制/孤高
  if(m.lenVar>8)   vec.hao+=2.5;          // 句长跌宕 → 豪
  const V=normalize(vec);
  const vectorTop=V_KEYS.map(k=>({k,name:V_NAME[k],v:V[k]})).sort((a,b)=>b.v-a.v);

  // 五行
  const wx={木:0,火:0,土:0,金:0,水:0};
  for(const im of rawImagery) if(wx[im.wx]!==undefined) wx[im.wx]+=im.count*(im.word.length>1?1.3:0.7);
  wx.火+=m.excl*0.8; wx.水+=m.ellip*0.8+m.redup.length*0.5; wx.金+=m.query*0.7; wx.木+=m.parallel*0.6;
  const wxTotal=Object.values(wx).reduce((a,b)=>a+b,0)||1;
  const wxN={}; for(const k in wx) wxN[k]=Math.round(wx[k]/wxTotal*100);
  const wxTop=Object.entries(wxN).sort((a,b)=>b[1]-a[1]);
  const domWx=wxTop[0][0];

  /* ── 文体 ──
     三路并判之格律引擎（题面调名／词曲定格／语言形态）在此定谳；
     手动指定为最高之权（用户自认最清楚），其后才轮到引擎，最后才是无引擎时的粗判。 */
  const GC = (typeof PM!=='undefined' && PM.Genre) ? PM.Genre.classify(text) : null;
  let genre = GC ? GC.genre : '文', gDetail = GC;
  const lenStats=prosody(text);
  if(!GC){                                   /* 引擎缺席时的降级粗判 */
    if(/[。！？]?\s*\n/.test(text) && m.avgLen<=12 && m.chars<400) genre=/词|令|慢/.test(text)?'词':'诗';
    if(m.chars>900 && !/[，。]\s*\n/.test(text)) genre='文';
    if(/赋曰|兮|乱曰/.test(text)) genre='赋';
    if(/也么哥|则个|俺/.test(text)) genre='曲';
    if(m.register==='语体') genre='语体文';
  }
  if(opts.genre && opts.genre!=='auto') genre=PM.Genre?PM.Genre.K2G[opts.genre]||genre
                                          :({shi:'诗',ci:'词',qu:'曲',fu:'赋',wen:'文',baihua:'语体文'})[opts.genre]||genre;

  const eras=eraScore(text,allusions);
  const arch=decideArch(V,wxN,m,allusions);
  const archKey=arch[0].key;
  const proto=PM.ARCHETYPES[archKey];

  // 情绪占比
  const emoTot={}; let emoSum=0;
  for(const k of V_KEYS){ const v=V[k]*(VALENCE[k]>0?1.1:1); emoTot[V_NAME[k]]=v; emoSum+=v; }
  const emoTop=Object.entries(emoTot).sort((a,b)=>b[1]-a[1]).slice(0,4)
    .map(([name,v])=>({name,pct:Math.round(v/emoSum*100)}));

  const profile={
    meta:{ engine:'rules', model:'内置古典引擎 v1', genre, chars:m.chars, lines:ls.length, sentences:sents.length,
      confidence: Math.min(93, 42+Math.round(Math.log2(Math.max(m.chars,2))*5.5)+rawImagery.length*1.4+allusions.length*2.2) ,
      genreAuto: gDetail? gDetail.genre : '', genreConf: gDetail? gDetail.conf : 0,
      tune: gDetail? gDetail.tune : '', genreAlt: gDetail? gDetail.alt : [],
      genreWhy: gDetail? gDetail.why : [], genreShape: gDetail? gDetail.shape : null,
      genreForced: !!(opts.genre && opts.genre!=='auto'),
      salt, ts:Date.now(),
      notes:[ m.chars<60?'原文偏短（<60字），部分断语置信不高。':'',
              (gDetail && gDetail.conf<58) ? '文体难定（引擎置信 '+gDetail.conf+'%），已择其近似者论之。':'',
              rawImagery.length<3?'意象稀疏，镜象多由句法与语汇推得。':'' ].filter(Boolean) },
    title:{ title: titleOf(text), epithet:'', sign: signOf(V,proto) },
    verdict:{ archKey, archName:proto.name, sub:proto.sub, rank:arch,
      star:starOf(V), poem:'', tail:'', oneLiner:oneLinerOf(proto,V), score:arch[0].score },
    vector:V, vectorTop, wuxing:{...wxN, dominant:domWx, second:wxTop[1][0], ranked:wxTop},
    emotion:{ curve:curve(text,marks), dominant:emoTop, valence:avgCurveVal(curve(text,marks)),
      note: emoNote(emoTop,m) },
    cognition: cognitionOf(V,m), temperament: temperOf(V,proto,m),
    values: valuesOf(V,m,allusions), social: socialOf(V,proto), shadow: shadowOf(proto,V,m),
    lexicon: lexiconOf(m,text), metrics:m, prosody:lenStats,
    era:{ list:eras, top:eras[0].era, conf: eraConf(eras), kin: eras.filter(e=>e.score>0).slice(0,3).map(e=>e.era),
      evidence: eras[0].hits },
    imagery: rawImagery.sort((a,b)=>b.count-a.count).slice(0,40),
    allusions: allusions.slice(0,20),
    kinship: kinOf(allusions,proto,V),
    portrait: portraitOf(proto,V,wxN,m,text),
    chapters: [], evidence: [],
    _rand: r
  };
  profile.title.epithet=epithet(profile);
  const jd=judge(profile); profile.verdict.poem=jd.verse; profile.verdict.tail=jd.tail;
  profile.chapters=chapters(profile);
  profile.evidence=evidenceOf(profile);
  delete profile._rand;
  return profile;
}
function avgCurveVal(c){ if(!c.length) return 0; return +(c.reduce((a,b)=>a+b.val,0)/c.length).toFixed(2); }
function titleOf(t){ const s=sentences(t)[0]||''; return (s.replace(/[^\u4e00-\u9fff]/g,'').slice(0,8)||'无题'); }
function signOf(V,proto){
  const a=V.qia+V.mi, b=V.yu+V.you, c=V.hao+V.feng, d=V.ruan+V.chi;
  const max=Math.max(a,b,c,d);
  return ({[a]:'外放内定，遇事先安己再安事',[b]:'负重者，风未起而知寒',[c]:'火在鞘中，不鸣则不鸣',[d]:'水做的心，先软后硬'})[max]
    || '四气杂糅，未易一览而尽';
}
function starOf(V){
  const t=V.vectorTop?V.vectorTop[0].k:null; return t;
}
function oneLinerOf(proto,V){
  const pair=[['qia','拿得起，也肯放得下'],['yu','把话说三遍才放心的人'],['hao','一生不肯弯第二次腰'],
    ['xi','热闹是替别人准备的'],['ruan','刀子没刃，只有水汽'],['feng','事可以败，架子不能倒'],
    ['zhi','凡事先问「凭什么」'],['qing','会把日子过出花样的'],['you','替不相干的人着急'],
    ['chi','认准一件事就不想换'],['mi','门要掩着，话要留白'],['jie','干净比体面更要紧']];
  const hit=pair.find(p=>V[p[0]]>=70)||pair.find(p=>V[p[0]]>=55)||pair[6];
  return hit[1];
}
function emoNote(top,m){
  const a=top[0],b=top[1]||{name:'平静',pct:0};
  return `主旋律是${a.name}（约 ${a.pct}%），底下压着${b.name}（约 ${b.pct}%）。`
    + (m.redup.length?`叠字「${m.redup.slice(0,3).join('、')}」把情绪拧成了反复的低音。`:'')
    + (m.excl>m.query?' 叹号多于问号：你更习惯下判断，而不是发问。':' 问号多于叹号：你更愿意把自己也放进被审问的位置。');
}
function cognitionOf(V,m){
  const abstract=V.zhi+V.yu, concrete=V.qing+V.ruan+ (m.colorHits.length*8);
  return { style: abstract>concrete?'理胜于辞 · 先立意后铺陈':'缘情体物 · 由景生情再收意',
    abstraction: Math.round(abstract/(abstract+concrete||1)*100),
    imagistic: m.chars? Math.round(Math.min(100,(m.chars/Math.max(1,m.chars))*0+ (concrete/(m.chars/40))*10)) :0,
    logic: m.lenVar<3.5?'条分缕析，句式如衙门排案':(m.lenVar>8?'跳接式思维，中间省略由读者补全':'疏密相间，收放自有度'),
    attention: m.avgLen>18?'远焦 · 喜长句蓄势':'近焦 · 短句取影',
    note:`句均 ${m.avgLen} 字，参差 ${m.lenVar}；铺排 ${m.parallel} 处，复沓率 ${m.repeatRate}%。`
      +` 判断：${m.avgLen>16?'你思考时先把整片想清楚，再落笔；':'你是一句一句逼着自己往前走的；'}`
      + (m.parallel>1?'偶对多，说明你习惯成对地看世界（古今、得失、明暗）。':'少用偶对，你更信单线直进。') };
}
function temperOf(V,proto,m){
  const outTable=V.hao+V.qia+V.feng, inTable=V.xi+V.mi+V.jie+V.yu;
  return { type: outTable>inTable?'外发':'内收',
    yin: Math.round(inTable/(outTable+inTable||1)*100),
    surface: outTable>inTable?'看上去':'看上去内敛，内里',
    core: outTable>inTable?'底下其实更容易被点着':'自有一炉火，只是不给人看',
    speed: m.lenVar>7?'急':(m.avgLen>16?'缓':'中'),
    react: m.excl>3?'当场发作，事后不记':m.query>3?'先追问，再决定':''+ '沉默记账，一次决绝',
    restore: proto.like[0], label: proto.traits.join('·'),
    fiveNote: `${proto.wuxing}形之人：${({木:'柔而能屈，主生发',火:'明而上炎，主发越',土:'厚而能载，主信',金:'刚而能断，主收',水:'沈而能变，主藏',水木:'外柔内慧，两头通',金火:'外冷内烈，易自相攻'})[proto.wuxing]||'气性杂糅'}。` };
}
function valuesOf(V,m,allusions){
  const rows=[
    ['志业（成事）',V.feng*.6+V.hao*.4],['自由（不受缚）',V.mi*.5+V.qia*.5],
    ['情义（不负人）',V.chi*.5+V.ruan*.5],['真（不苟同）',V.jie*.5+V.zhi*.5],
    ['安（无恙即福）',V.qia*.6+V.mi*.4],['名（不朽）',V.you*.4+V.hao*.4],
    ['知（被理解）',V.ruan*.4+V.chi*.4+V.xi*.2],['生趣（好好吃饭）',V.qing*.7+V.qia*.3]];
  const list=rows.map(([k,v])=>({k,v:Math.round(Math.min(100,Math.max(6,v)))})).sort((a,b)=>b.v-a.v);
  return { list, top:list.slice(0,3).map(x=>x.k),
    note:`排第一的是「${list[0].k}」——这是你愿意为之熬夜的东西；垫底的「${list[list.length-1].k}」，是你嘴上说在乎、笔下从不给位置的东西。` };
}
function socialOf(V,proto){
  const socialNeed=V.ruan+V.qing-V.xi-V.mi;
  return { need: socialNeed>18?'人群充电':socialNeed<-5?'独处充电':'选择性社交',
    circle: V.jie>60?'小而精，三两人':V.qing>60?'大而热闹':'按事聚散',
    intimate: V.chi>55?'黏而不说，忍到极限才走':V.jie>55?'要空间，讨厌被追问':'先冷后热，越熟越真',
    conflict: V.feng>55?'正面对线，不绕':'先让，让完在心里除名',
    workplace: V.feng>50&&V.mi<40?'能扛事、不宜久居人下':'宜专业路线，不宜官场语言',
    friends: proto.same.join('／')+' 这一挂',
    note:`社交电量：${socialNeed>18?'满格':'半格'}；朋友观：${V.jie>60?'宁缺毋滥':'来者不拒、去者不留'}` };
}
function shadowOf(proto,V,m){
  const bank={
    豪士:['把「直爽」当免死金牌，伤人而不自知','不肯输，导致该止损的事拖到最贵','闲不下来，一闲就慌'],
    隐沦:['以「不在乎」遮盖想要被看见','拖延的正当理由特别多','亲近的人觉得敲不开门'],
    孤臣:['替别人扛下了本来不该你的部分','预支尚未发生的坏结果','不肯接受「已经够了」'],
    词仙:['感受力没有配刹车','把小事写成大事，然后自己先信了','对温度差极敏感，易被冷到'],
    达者:['用「想开了」绕过真正要处理的事','重要关系里显得不够痛','关键处不出力，因为觉得没必要'],
    寒儒:['过度准备，错过窗口','对自己苛刻到吝啬','把克制误当成美德'],
    游侠:['开头轰轰烈烈，收尾靠运气','听第二遍就烦','把「义气」用在不值的人身上'],
    '闺秀／清才':['话到嘴边咽回去，攒成内伤','体面成本极高','外柔内硬，冲突时不给自己退路'],
    方外:['以超脱为名抽身','情绪长期不上报','亲近者常觉「你不痛」']};
  const stress=({豪士:'被当场驳面子',隐沦:'被强塞进热闹场',孤臣:'眼见失序却无力纠正',词仙:'被说「你想太多」',
    达者:'被拖进长期的、说不清的缠夹',寒儒:'资源与时间同时被压缩',游侠:'被要求解释理由',
    '闺秀／清才':(V.feng>50?'被看轻':'被粗鲁地对待'),方外:'情绪风暴被迫旁观'}[proto.name])||'被催';
  return { traits: bank[proto.name]||['—'], stress,
    blind: m.queryRate>0.5?'你用提问代替表态，别人常常读不出你要什么。'
      : m.exclRate>0.4?'你的判断来得太快，别人来不及提供信息。'
      : m.redup.length>2?'反复是你安抚自己的方式，但对外人是消耗信号。'
      : '你写得很克制，于是所有人以为你真的没事。',
    note:'暗影一节最不好听，也最值钱。' };
}
function lexiconOf(m, text){
  text=text||'';
  const fw={};
  for(const k in PM.FUNC_WORDS){ const o={};
    for(const w of PM.FUNC_WORDS[k]){ const n=count(text,w); if(n) o[w]=n; }
    fw[k]=Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([w,n])=>({w,n})); }
  const ru=PM.SOUNDS.入声字||[];
  const ruHit=ru.filter(z=>text.includes(z));
  return { function_words:fw, color:m.colorHits, register:m.register, density:m.density,
    sound:{ rusheng:ruHit.length, chars:ruHit.slice(0,10).join('、'),
      note: ruHit.length>4?'入声字用得密（'+ruHit.slice(0,6).join('、')+'），句尾有「斩」意，收得住痛。'
                           :'入声少，句势偏于延展、留白。' },
    rhetoric: parallelNote(m),
    note:`文言虚字 ${m.wen} 处 / 语体标记 ${m.bai} 处 → 判定「${m.register}」；汉字密度 ${m.density}。` };
}
function count(text,w){ if(!w) return 0; let n=0,i=-1; while((i=text.indexOf(w,i+1))>=0) n++; return n; }
function parallelNote(m){
  const a=[];
  if(m.parallel) a.push(['偶对',`${m.parallel} 处，思维成对运行`]);
  if(m.redup.length) a.push(['叠字',`${m.redup.length} 组（${m.redup.slice(0,4).join('、')}）`]);
  if(m.topBg&&m.topBg.length) a.push(['复沓',`高频二字组 ${m.topBg.map(([g,c])=>g+'×'+c).join('、')}`]);
  if(m.query) a.push(['设问/诘问',`${m.query} 处`]);
  if(m.excl) a.push(['呼号',`${m.excl} 处`]);
  if(!a.length) a.push(['直陈','少修辞拐弯，靠事实与白描推进']);
  return a.map(([k,v])=>({k,v}));
}
function eraConf(eras){ const t=eras[0].score, s=eras[1]?eras[1].score:0;
  return Math.max(20, Math.min(90, Math.round(30+t*4+(t-s)*6))); }
function kinOf(allusions,proto,V){
  const seen=new Set(), same=[], contrast=[];
  for(const a of allusions){ if(!a.who||seen.has(a.who)) continue; seen.add(a.who);
    same.push({name:a.who, why:`你用「${a.text}」：${a.why}`}); }
  const others=Object.values(PM.ARCHETYPES).filter(x=>x.name!==proto.name);
  const c=others[Math.floor(((V.qia||30)+V.yu)%others.length)];
  contrast.push({name:c.name, why:`若少了笔下一半的${V.feng>50?'硬':'软'}，你就会是「${c.name}」那种人——${c.traits.join('、')}。`});
  if(same.length<2) same.push({name:proto.same[0]||'—', why:'气质同调，不必实证。'});
  return { same:same.slice(0,6), contrast,
    mix:`以「${proto.name}」为骨，缀以${V.ruan>50?'柔婉':V.zhi>50?'理趣':'疏野'}之肉；近于 ${proto.same.slice(0,2).join(' 与 ')}。` };
}
function portraitOf(proto,V,W,m,text){
  let wxMain=W.dominant, wx2=W.second;
  if(!wxMain || !PM.WUXING[wxMain]){
    const rk=Object.entries(W).filter(([k])=>PM.WUXING[k]).sort((a,b)=>(b[1]|0)-(a[1]|0));
    wxMain=rk[0]?rk[0][0]:'土'; wx2=rk[1]?rk[1][0]:'金';
  }
  if(!PM.WUXING[wx2]) wx2='金';
  proto = proto && proto.garment ? proto : PM.ARCHETYPES['达者'];
  const palette=[PM.WUXING[wxMain].c, PM.WUXING[wx2]?PM.WUXING[wx2].c:'#9c7a3c'];
  const sceneFromImage=(PM.IMAGERY.find(i=>i[0]&&(text.includes(i[0])&&i[5]&&i[5].bg))||[])[5];
  const scene=sceneFromImage?sceneFromImage.bg:proto.bg;
  const propFrom=(PM.IMAGERY.find(i=>i[0]&&text.includes(i[0])&&i[5]&&i[5].prop)||[])[5];
  const clothFrom=(PM.IMAGERY.find(i=>i[0]&&text.includes(i[0])&&i[5]&&i[5].garment)||[])[5];
  const ageBand = m.chars>0 && /白头|白发|暮年|迟暮|衰|老/.test(text)?'须发将白（45–60）'
    : /少年|弱冠|新凉|初/.test(text)?'青年（20–30）'
    : /半生|中年|渐老/.test(text)?'中年（35–48）':'难定龄 · 气龄约 '+(28+Math.round(V.zhi*0.25+V.mi*0.15))+' 岁';
  const gender = V.ruan+V.chi>V.feng+V.hao+12 ? '女相（或阴柔笔法）' : (V.feng+V.hao>V.ruan+V.chi+12?'男相（阳刚笔法）':'中性 · 不分男女相');
  const brush = V.xi+V.mi>110?'写意水墨':(V.ruan+V.qing>110?'工笔重彩':(V.hao+V.feng>110?'泼墨大写意':'兼工带写'));
  return {
    archetype: proto.name, era: proto.era, ageBand, gender,
    garment: clothFrom? {k:(clothFrom.garment||proto.garment.k),c:palette[0]} : {k:proto.garment.k,c:palette[0]},
    headwear: proto.head, accessory: propFrom? propFrom.prop||proto.prop : proto.prop,
    posture: proto.posture, expression: faceMood(V),
    scene, palette, paletteNames:[PM.WUXING[wxMain].tone, PM.WUXING[wx2]?PM.WUXING[wx2].tone:'赭石'],
    brush, mood:`${PM.WUXING[wxMain].mood}为主，兼${PM.WUXING[wx2]?PM.WUXING[wx2].mood:'和平'}`,
    face: proto.face, extras: extrasOf(text),
    inscription:'', seals:[], light: V.yu>60?'夜雨窗光':(V.qia>60?'清晨薄日':(V.hao>60?'正午高阳':'黄昏侧光')),
    weather: V.xi>60?'微雨':(V.mi>60?'淡云':(V.hao>60?'风':'晴'))
  };
}
function faceMood(V){
  if(V.qia>=65) return '眉目舒展，似笑未笑';
  if(V.yu>=65) return '眉尖若蹙，目光下敛';
  if(V.hao>=65) return '眉眼开张，须髯欲动';
  if(V.xi>=65) return '神定气沉，眼睑半垂';
  if(V.jie>=65) return '神情清冷，不迎不送';
  if(V.chi>=65) return '眼尾湿润，含一点未说的话';
  return '神色平正，喜怒不形';
}
function extrasOf(text){
  const out=[]; const add=(x)=>{ if(x&&!out.includes(x)) out.push(x); };
  add(/梅/.test(text)&&'折梅一枝'); add(/竹/.test(text)&&'窗前一竿竹'); add(/鹤/.test(text)&&'庭前立鹤');
  add(/鹿/.test(text)&&'鹿裘'); add(/茶|茗/.test(text)&&'石铫煮茶'); add(/酒|樽|杯/.test(text)&&'酒注一角');
  add(/琴/.test(text)&&'膝上横琴'); add(/书|卷/.test(text)&&'半卷残书'); add(/剑/.test(text)&&'倚壁古剑');
  add(/钓/.test(text)&&'一竿一蓑'); add(/菊/.test(text)&&'短篱黄菊'); add(/雪/.test(text)&&'积雪压松');
  add(/月/.test(text)&&'一轮冷月'); add(/雨/.test(text)&&'疏雨数丝'); add(/马/.test(text)&&'瘦马系柳');
  add(/灯/.test(text)&&'孤灯一点'); add(/荷|莲/.test(text)&&'盆荷'); add(/雁/.test(text)&&'远雁成行');
  return out.slice(0,7);
}
function chapters(p){
  const V=p.vector, m=p.metrics;
  return [
   { no:'零', title:'镜引', body:
     `此文 ${m.chars} 字、${p.meta.sentences} 句，${p.meta.genre}体。镜先不问好坏，只问真伪：`
     + (m.register==='语体'?'你用语体写作，反而少了格律这层护具，心迹更容易被照见。':'你用文言写作，格律与典故意在「节制」，镜中要拆的是节制背后的东西。')
     + ` 以下诸部，皆自原文有征而来，无征之语不入。`},
   { no:'一', title:'论世 · 体裁与声口', body:
     `${p.prosody.type}；${p.prosody.rhyme}。韵意：${p.prosody.mood}。`
     +` 句均 ${m.avgLen} 字，参差 ${m.lenVar}；叹号 ${m.excl}、问号 ${m.query}、省略 ${m.ellip}；虚字「之而其以乎者也」共 ${m.wen} 见。`
     +` 声口判：${p.cognition.style}。${p.cognition.logic}。`},
    { no:'二', title:'气性 · 阴阳五行', body:
      `定性与五行：${p.wuxing.dominant}气最旺（${p.wuxing[p.wuxing.dominant]}），次为${p.wuxing.second}（${p.wuxing[p.wuxing.second]}）。`
      +` ${PM.WUXING[p.wuxing.dominant].org}，其主${PM.WUXING[p.wuxing.dominant].virtue}，应${PM.WUXING[p.wuxing.dominant].season}，味${PM.WUXING[p.wuxing.dominant].taste}。`
      +` ${p.temperament.fiveNote||''}${p.temperament.surface}，${p.temperament.core}。应激模式：${p.temperament.react}。回血方式：${p.temperament.restore}。`},
   { no:'三', title:'十二气 · 向量', body:
     `最高三气：${p.vectorTop.slice(0,3).map(x=>x.name+'（'+x.v+'）').join('、')}。最低三气：${p.vectorTop.slice(-3).map(x=>x.name+'（'+x.v+'）').join('、')}。`
     +` 一言以蔽：${p.verdict.oneLiner}。`
     +` 注意最低那一项——它不是缺陷，是你自己也不许自己去用的那块肌肉。`},
   { no:'四', title:'情动 · 起伏', body:p.emotion.note+
     ` 曲线自「${p.emotion.curve[0]?p.emotion.curve[0].val:''}」行至「${p.emotion.curve.at(-1)?p.emotion.curve.at(-1).val:''}」，均值 ${p.emotion.valence}。`
     + (p.emotion.valence<-0.3?' 底色偏冷，且未见明显回升：这篇文字没有给你出口，写作本身就是硬撑。'
        : p.emotion.valence>0.4?' 底色偏暖，你写字时心里是亮的。'
        : ' 冷热相半，你在文中一直在自我调节——这本身是能力的证据。')},
   { no:'五', title:'意象 · 私藏语汇', body:
     (p.imagery.length? `取象 ${p.imagery.length} 类，最密者：${p.imagery.slice(0,6).map(i=>i.word+'×'+i.count).join('、')}。`
       : '取象稀疏，你更靠判断与叙述推进，少借景物。')
     + ` 色彩用${m.colorHits.length? m.colorHits.map(c=>c.fam+'（'+c.chars+'）').join('、') : '极少'}。`
     + ` 一个人反复写什么，就会成为什么；反复出现的字，是你的暗号。`},
   { no:'六', title:'骨法 · 句法与修辞', body:
     `偶对 ${m.parallel} 处，复沓率 ${m.repeatRate}%${m.redup.length?`，叠字 ${m.redup.length} 组`:''}。`
     +` ${p.lexicon.note}${p.lexicon.sound.note}`},
   { no:'七', title:'识度 · 思维与认知', body:
     `${p.cognition.style}，抽象度约 ${p.cognition.abstraction}%。${p.cognition.attention}。${p.cognition.logic}。${p.cognition.note}`},
   { no:'八', title:'持守 · 价值排序', body:p.values.note+
     ` 明细：${p.values.list.map(x=>x.k+' '+x.v).join(' / ')}。`},
   { no:'九', title:'交接 · 群居与亲密', body:
     `${p.social.need}；朋友圈形态：${p.social.circle}。亲密模式：${p.social.intimate}。冲突处理：${p.social.conflict}。宜：${p.social.workplace}。契友类型：${p.social.friends}。`},
   { no:'十', title:'暗影 · 盲区与承压', body:
     `盲区三条：${p.shadow.traits.map((t,i)=>(i+1)+'. '+t).join(' ')} 压力引爆点：${p.shadow.stress}。${p.shadow.blind}${p.shadow.note}`},
   { no:'十一', title:'师承 · 时世与谱系', body:
     `时世签名首推「${p.era.top}」（置信 ${p.era.conf}%），依据：${p.era.evidence.length?p.era.evidence.join('、'):'句法与语感'}；${p.era.list[0].hint}。`
     +` 通谱：${p.kinship.mix} 同调：${p.kinship.same.map(x=>x.name).join('、')||'—'}。`},
   { no:'十二', title:'写真 · 画部', body:
     `若为君写小像：${p.portrait.brush}，作${p.portrait.era}装束——${p.portrait.garment.k}、${p.portrait.headwear}，手中${p.portrait.accessory}，${p.portrait.posture}身向${p.portrait.scene}。`
     +` 面色：${p.portrait.expression}。光：${p.portrait.light}。天气：${p.portrait.weather}。设色以${p.portrait.paletteNames.join('、')}为主。`
     +` 配景：${p.portrait.extras.join('，')||'疏林一片'}。`},
   { no:'跋', title:'总断', body:
     `${p.verdict.archName}之格（${p.verdict.sub}），得分 ${p.verdict.score}。${p.title.sign}。`
     +` ${p.verdict.tail}`}
  ];
}
function evidenceOf(p){
  const out=[];
  p.imagery.slice(0,10).forEach(im=>out.push({
    claim:`${im.word}（${im.cat}·${im.emo}）×${im.count}`,
    quote:`「${im.word}」在原文出现 ${im.count} 次`,
    why:`入${im.wx}行，增益${Object.keys(im.v).map(k=>V_NAME[k]).join('、')||'气韵'}${im.kin?`；古人同调：${im.kin}`:''}。`}));
  p.allusions.slice(0,8).forEach(a=>out.push({
    claim:`用典 · ${a.text}`, quote:`原文直用「${a.text}」`, why:a.why}));
  const m=p.metrics;
  if(m.query) out.push({claim:'诘问多于常度', quote:`问号 ${m.query} 处（${p.meta.sentences} 句中）`,
    why:'凡问者，未肯置信也。哲思、怀疑之征。'});
  if(m.excl) out.push({claim:'呼号发于胸臆', quote:`叹号 ${m.excl} 处`, why:'情动于中而形于言，豪气或急痛之征。'});
  if(m.redup.length) out.push({claim:'叠字回环', quote:m.redup.slice(0,4).join('、'),
    why:'反复低旋，多在 self-soothing，古人用以写愁最密。'});
  if(m.parallel) out.push({claim:'偶对成双', quote:`相邻整饬句式 ${m.parallel} 组`, why:'成对思维，凡景必配情、古必配对。'});
  if(m.avgLen>18) out.push({claim:'长句蓄势', quote:`句均 ${m.avgLen} 字`, why:'先立大局后落细节，控制欲与耐心俱高。'});
  if(m.avgLen<9) out.push({claim:'短句取影', quote:`句均 ${m.avgLen} 字`, why:'要三言两语说完，不耐解释。'});
  if(m.register!=='文言') out.push({claim:`语体判定：${m.register}`, quote:`语体标记 ${m.bai} / 文言虚字 ${m.wen}`,
    why:'护具少，直陈处即真心处。'});
  return out;
}

/* ── 大模型输出 → 内部形状 归一 ──
   提示词里给模型的 JSON 结构与内置引擎的内部结构并不完全同形
   （function_words：模型给数组 / 内部为「类名→数组」；imagery：模型在 lexicon 下、
   内部在顶层且需 count/pos/v；sound：模型给字符串 / 内部为对象）。
   不归一就会在渲染层炸掉，且模型写的意象会被静默丢弃。 */
function clampN(x,lo,hi,dft){ const n=Number(x); if(!isFinite(n)) return dft; return Math.max(lo,Math.min(hi,n)); }
function normalizeLLM(llm, base){
  if(!llm||typeof llm!=='object') return {};
  const out=JSON.parse(JSON.stringify(llm));
  const B=base||{};
  /* 十二气：补齐 + 夹取 */
  if(out.vector&&typeof out.vector==='object'&&!Array.isArray(out.vector)){
    const v={}; for(const k of V_KEYS) v[k]=clampN(out.vector[k],0,100,(B.vector&&B.vector[k])||40);
    out.vector=v;
  } else delete out.vector;
  /* 五行：数值夹取；dominant/second 必须落在五行内，否则按数值重排 */
  if(out.wuxing&&typeof out.wuxing==='object'){
    const WX=['木','火','土','金','水']; const w={};
    for(const k of WX) w[k]=clampN(out.wuxing[k],0,100,(B.wuxing&&B.wuxing[k])||50);
    const rank=WX.slice().sort((a,b)=>w[b]-w[a]);
    w.dominant=WX.includes(out.wuxing.dominant)?out.wuxing.dominant:rank[0];
    w.second=WX.includes(out.wuxing.second)?out.wuxing.second:rank[1];
    if(w.second===w.dominant) w.second=rank[1];
    if(out.wuxing.note!=null) w.note=String(out.wuxing.note);
    out.wuxing=w;
  }
  /* 情绪曲线：pos 0–100 / val −1–1，按 pos 排序 */
  if(Array.isArray(out.emotion&&out.emotion.curve)){
    out.emotion.curve=out.emotion.curve.filter(Boolean).map(c=>({
      pos:clampN(c.pos,0,100,0), val:clampN(c.val,-1,1,0),
      label:String(c.label||''), at:String(c.at||'')})).sort((a,b)=>a.pos-b.pos);
    if(!out.emotion.curve.length) delete out.emotion.curve;
  }
  if(out.emotion&&out.emotion.valence!=null) out.emotion.valence=clampN(out.emotion.valence,-1,1,0);
  if(out.emotion&&Array.isArray(out.emotion.dominant))
    out.emotion.dominant=out.emotion.dominant.filter(Boolean).map(d=>({name:String(d.name||''),pct:clampN(d.pct,0,100,0),why:String(d.why||'')}));
  /* function_words：数组 → 类名→数组 */
  const L=out.lexicon||(out.lexicon={});
  if(Array.isArray(L.function_words)){
    const g={};
    for(const it of L.function_words){ if(!it) continue;
      const cat=String(it.cat||it.type||'大模型所举'); (g[cat]||(g[cat]=[])).push({w:String(it.w||it.word||''),n:clampN(it.n,0,9999,1)}); }
    L.function_words=g;
  } else if(!L.function_words||typeof L.function_words!=='object') delete L.function_words;
  if(L.function_words) for(const k in L.function_words){
    const arr=L.function_words[k];
    L.function_words[k]=Array.isArray(arr)? arr.filter(Boolean).map(o=>({w:String(o.w||o.word||''),n:clampN(o.n,0,9999,1)})) : [];
    if(!L.function_words[k].length) delete L.function_words[k];
  }
  /* sound：字符串 → 对象 */
  if(typeof L.sound==='string'){ const s=L.sound;
    L.sound={ rusheng:(B.lexicon&&B.lexicon.sound?B.lexicon.sound.rusheng:0)||0,
      chars:(B.lexicon&&B.lexicon.sound?B.lexicon.sound.chars:'')||'', note:s }; }
  /* 意象：模型的 lexicon.imagery 提到顶层（渲染层读 p.imagery），并回填内部引擎的 pos/v 以便划线与散点 */
  if(Array.isArray(L.imagery)&&L.imagery.length){
    const byWord={}; for(const im of (B.imagery||[])) byWord[im.word]=im;
    out.imagery=L.imagery.filter(Boolean).slice(0,40).map(i=>{
      const word=String(i.word||'').trim(); const ref=byWord[word]||{};
      const cnt=clampN(i.n!=null?i.n:i.count,0,9999, ref.count||1);
      return { word, cat:String(i.cat||ref.cat||'未分类'), emo:String(i.emo||ref.emo||''),
        wx:PM.WUXING[i.wx]?i.wx:(ref.wx||'土'), count:cnt, why:String(i.why||''),
        kin:i.kin||ref.kin||'', v:(ref.v&&typeof ref.v==='object')?ref.v:{}, pos:Array.isArray(ref.pos)?ref.pos:[] };
    }).filter(i=>i.word);
    if(!out.imagery.length) delete out.imagery;
    delete L.imagery;
  }
  /* 其余数组：剔空 */
  for(const k of ['allusions','evidence','chapters'])
    if(Array.isArray(out[k])) out[k]=out[k].filter(Boolean);
  if(out.values&&Array.isArray(out.values.list))
    out.values.list=out.values.list.filter(Boolean).map(x=>({k:String(x.k||''),v:clampN(x.v,0,100,50)}));
  /* 衣冠：色值兜底 */
  const P2=out.portrait;
  if(P2){ if(P2.garment&&typeof P2.garment==='string') P2.garment={k:P2.garment,c:(B.portrait&&B.portrait.garment&&B.portrait.garment.c)||'#6b6b6b'};
    if(P2.garment&&!/^#[0-9a-fA-F]{3,8}$/.test(P2.garment.c||'')) P2.garment.c=(B.portrait&&B.portrait.garment&&B.portrait.garment.c)||'#6b6b6b';
    if(Array.isArray(P2.palette)) P2.palette=P2.palette.filter(c=>/^#[0-9a-fA-F]{3,8}$/.test(String(c))).slice(0,4);
    if(!P2.palette||!P2.palette.length) delete P2.palette; }
  return out;
}

/* ── 与 LLM 结果合并：LLM 为准，缺失字段用 rules 补 ── */
function merge(base, llm){
  if(!llm) return base;
  const out=JSON.parse(JSON.stringify(base));
  const src=normalizeLLM(llm, base);
  const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  (function fill(a,b){ for(const k in b){ if(b[k]==null||b[k]==='') continue;
    if(isObj(b[k])&&isObj(a[k])) fill(a[k],b[k]); else if(Array.isArray(b[k])&&b[k].length) a[k]=b[k]; else if(!isObj(b[k])) a[k]=b[k]; } })(out,src);
  out.meta=out.meta||{}; out.meta.engine='llm';
  /* 向量被改写后，排名与依赖向量的派生字段必须重算，否则图表与判词各说各话 */
  out.vectorTop=V_KEYS.map(k=>({k,name:V_NAME[k],v:out.vector[k]})).sort((a,b)=>b.v-a.v);
  if(out.shadow&&!Array.isArray(out.shadow.traits)) out.shadow.traits=(base.shadow&&base.shadow.traits)||[];
  return out;
}
return { analyze, merge, normalizeLLM, V_KEYS, V_NAME };
})();
