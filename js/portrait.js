/* ══════════════════════════════════════════════════════════════
   诗镜 · portrait.js · 程序化古风肖像引擎
   命盘参数 → SVG「小像」：衣冠 / 面相 / 配景 / 设色 / 题跋 / 钤印
   画幅：立轴 · 团扇 · 册页 · 手卷    画法：工笔 / 写意 / 泼墨
   ══════════════════════════════════════════════════════════════ */
window.PM = window.PM || {};
PM.Portrait = (function(){
const esc=PM.esc;

const LAYOUTS={
  hanging:{w:760,h:1180,label:'立轴'},
  fan:{w:920,h:920,label:'团扇'},
  album:{w:1000,h:760,label:'册页'},
  hand:{w:1500,h:640,label:'手卷'}
};

/* ── 确定性伪随机 ── */
function seed(str,salt){ let h=2166136261^(salt|0); for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);} return h>>>0; }
function rng(s){ let x=(s||7)>>>0||7; return ()=>{x^=x<<13;x>>>=0;x^=x>>17;x^=x<<5;x>>>=0;return x/4294967296;}; }
const rr=(r,a,b)=>a+(b-a)*r();
const ri=(r,a,b)=>Math.round(rr(r,a,b));
function shade(hex,amt){
  const n=parseInt(String(hex).replace('#',''),16); if(isNaN(n)) return '#2f5d7a';
  const R=(n>>16)&255,G=(n>>8)&255,B=n&255;
  const f=v=>Math.max(0,Math.min(255,Math.round(amt<0? v*(1+amt) : v+(255-v)*amt)));
  return '#'+[f(R),f(G),f(B)].map(v=>v.toString(16).padStart(2,'0')).join('');
}

/* ══════════ defs ══════════ */
function defs(seedN){
  const s=seedN%90;
  return `<defs>
 <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1">
   <stop offset="0" stop-color="#f8efdb"/><stop offset=".55" stop-color="#f3e8d0"/><stop offset="1" stop-color="#e9dabc"/></linearGradient>
 <radialGradient id="vig" cx=".5" cy=".44" r=".8">
   <stop offset=".58" stop-color="rgba(0,0,0,0)"/><stop offset="1" stop-color="rgba(90,66,30,.20)"/></radialGradient>
 <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
   <stop offset="0" stop-color="rgba(212,196,160,.55)"/><stop offset="1" stop-color="rgba(246,236,214,0)"/></linearGradient>
 <filter id="wash" x="-30%" y="-30%" width="160%" height="160%">
   <feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="3" seed="${s}" result="n"/>
   <feDisplacementMap in="SourceGraphic" in2="n" scale="13" xChannelSelector="R" yChannelSelector="G"/>
   <feGaussianBlur stdDeviation="1.1"/></filter>
 <filter id="soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter>
 <filter id="brush" x="-14%" y="-14%" width="128%" height="128%">
   <feTurbulence type="fractalNoise" baseFrequency=".028 .042" numOctaves="2" seed="${(s*3)%70}" result="n"/>
   <feDisplacementMap in="SourceGraphic" in2="n" scale="4.5" xChannelSelector="R" yChannelSelector="G"/></filter>
 <filter id="grain" x="0" y="0" width="100%" height="100%">
   <feTurbulence type="fractalNoise" baseFrequency=".82" numOctaves="3" seed="${(s*7)%60}" result="g"/>
   <feColorMatrix in="g" type="matrix" values="0 0 0 0 .38 0 0 0 0 .31 0 0 0 0 .19 0 0 0 .05 0"/></filter>
 <pattern id="silk" width="7" height="7" patternUnits="userSpaceOnUse">
   <path d="M0 3.5H7" stroke="rgba(120,90,45,.045)" stroke-width="1"/>
   <path d="M3.5 0V7" stroke="rgba(120,90,45,.03)" stroke-width="1"/></pattern>
</defs>`;
}

/* ══════════ 景 ══════════ */
function mountains(r,W,H,baseY,palette,count){
  let s='';
  for(let i=0;i<count;i++){
    const t=i/Math.max(count-1,1);
    const y=baseY-i*rr(r,40,72)-rr(r,8,36);
    const c=palette[i%palette.length], op=(0.34-t*0.17).toFixed(2);
    let d=`M0 ${y.toFixed(1)}`;
    const peaks=ri(r,2,4), pw=W/peaks;
    for(let p=0;p<peaks;p++){
      const x0=W*(p/peaks)+rr(r,-24,24), apex=y-rr(r,46,150)*(1-t*.3);
      d+=` Q ${(x0+pw*.22).toFixed(0)} ${(apex+rr(r,10,40)).toFixed(0)} ${(x0+pw*.48).toFixed(0)} ${apex.toFixed(0)}`
       + ` Q ${(x0+pw*.78).toFixed(0)} ${(apex+rr(r,26,90)).toFixed(0)} ${(x0+pw).toFixed(0)} ${(y+rr(r,-12,16)).toFixed(0)}`;
    }
    const ridge=d; d+=` L ${W} ${H} L 0 ${H} Z`;
    s+=`<path d="${d}" fill="${c}" opacity="${op}" filter="url(#wash)"/>`;
    s+=`<path d="${ridge}" fill="none" stroke="rgba(43,38,32,.30)" stroke-width="1.6" filter="url(#brush)"/>`;
  }
  return s;
}
function clouds(r,W,y,n,animate){
  let s='';
  for(let i=0;i<n;i++){
    const x=rr(r,-30,W), cy=y+rr(r,-40,40), w=rr(r,120,330);
    s+=`<g opacity="${rr(r,.3,.62).toFixed(2)}">`;
    if(animate) s+=`<animateTransform attributeName="transform" type="translate" values="0 0;${ri(r,16,40)} ${ri(r,-4,4)};0 0" dur="${ri(r,16,32)}s" repeatCount="indefinite"/>`;
    s+=`<path d="M${x.toFixed(0)} ${cy.toFixed(0)} q ${(w*.2).toFixed(0)} ${ri(r,-26,-10)} ${(w*.42).toFixed(0)} ${ri(r,-6,4)} q ${(w*.28).toFixed(0)} ${ri(r,4,16)} ${(w*.58).toFixed(0)} ${ri(r,-4,6)}" fill="none" stroke="rgba(255,252,242,.9)" stroke-width="${ri(r,10,26)}" stroke-linecap="round" filter="url(#soft)"/>`;
    s+=`<path d="M${(x+18).toFixed(0)} ${(cy+7).toFixed(0)} q ${(w*.3).toFixed(0)} ${ri(r,-16,-2)} ${(w*.64).toFixed(0)} ${ri(r,-2,8)}" fill="none" stroke="rgba(60,48,28,.2)" stroke-width="1.4" stroke-linecap="round"/></g>`;
  }
  return s;
}
function water(r,W,H,topY,animate){
  let s=`<rect x="0" y="${topY.toFixed(0)}" width="${W}" height="${(H-topY).toFixed(0)}" fill="rgba(206,218,220,.3)"/>`;
  for(let i=0;i<9;i++){
    const y=topY+rr(r,14,Math.max(20,H-topY-10)), x=rr(r,10,W-170), w=rr(r,60,220);
    s+=`<path d="M${x.toFixed(0)} ${y.toFixed(0)} q ${(w*.3).toFixed(0)} ${ri(r,-6,6)} ${w.toFixed(0)} 0" fill="none" stroke="rgba(47,93,122,${rr(r,.16,.44).toFixed(2)})" stroke-width="${rr(r,1,2.4).toFixed(1)}" stroke-linecap="round"`;
    s+= animate? `><animate attributeName="opacity" values=".35;.9;.35" dur="${ri(r,5,11)}s" repeatCount="indefinite"/></path>` : '/>';
  }
  return s;
}
function moon(x,y,R){
  return `<g><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${R+18}" fill="rgba(255,250,232,.32)" filter="url(#soft)"/>
   <circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${R}" fill="#fbf4e0" stroke="rgba(150,120,60,.4)" stroke-width="1.2"/>
   <path d="M${(x-R*.35).toFixed(0)} ${(y-R*.2).toFixed(0)} a ${(R*.45).toFixed(0)} ${(R*.4).toFixed(0)} 0 0 1 ${(R*.7).toFixed(0)} ${(R*.1).toFixed(0)}" fill="none" stroke="rgba(150,125,70,.35)" stroke-width="1.2"/>
   <path d="M${(x-R*.1).toFixed(0)} ${(y+R*.35).toFixed(0)} a ${(R*.24).toFixed(0)} ${(R*.2).toFixed(0)} 0 0 0 ${(R*.42).toFixed(0)} 0" fill="none" stroke="rgba(150,125,70,.28)" stroke-width="1"/></g>`;
}
function pines(r,x,baseY,h,pal,n){
  let s='';
  for(let i=0;i<n;i++){
    const px=x+i*rr(r,34,70)*(i%2?-1:1), hh=h*rr(r,.7,1.1), lean=rr(r,-14,14);
    s+=`<g filter="url(#brush)"><path d="M${px.toFixed(0)} ${baseY.toFixed(0)} q ${(lean*.4).toFixed(0)} ${(-hh*.45).toFixed(0)} ${lean.toFixed(0)} ${(-hh).toFixed(0)}" fill="none" stroke="#3d3122" stroke-width="${rr(r,5,9).toFixed(1)}" stroke-linecap="round"/>`;
    for(let b=0;b<4;b++){
      const t=.32+b*.17, cy=baseY-hh*t, cx=px+lean*t*1.1, sw=rr(r,38,84);
      s+=`<path d="${(cx-sw).toFixed(0)} ${(cy+rr(r,4,14)).toFixed(0)} q ${(sw*.5).toFixed(0)} ${ri(r,-30,-12)} ${sw.toFixed(0)} ${ri(r,-6,8)}" fill="none" stroke="${pal[0]}" stroke-width="${rr(r,3.2,7).toFixed(1)}" stroke-linecap="round" opacity=".82"/>`;
    }
    s+=`</g>`;
  }
  return s;
}
function bamboo(r,x,baseY,h){
  let s='';
  for(let i=0;i<3;i++){
    const px=x+i*rr(r,16,30), hh=h*rr(r,.8,1.1);
    s+='<g opacity=".85">';
    for(let k=0;k<5;k++){ s+=`<path d="M${(px+rr(r,-2,2)).toFixed(0)} ${(baseY-hh*(k/5)).toFixed(0)} V ${(baseY-hh*((k+1)/5)).toFixed(0)}" stroke="#42552f" stroke-width="${rr(r,3,5.5).toFixed(1)}" stroke-linecap="round"/>`; }
    for(let l=0;l<7;l++){ const ly=baseY-hh*rr(r,.3,1), lx=px+rr(r,-6,6), dir=r()>.5?1:-1, ln=rr(r,20,46);
      s+=`<path d="${lx.toFixed(0)} ${ly.toFixed(0)} q ${(dir*ln*.6).toFixed(0)} ${ri(r,-10,4)} ${(dir*ln).toFixed(0)} ${ri(r,4,18)}" fill="none" stroke="#3d5230" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>`; }
    s+='</g>';
  }
  return s;
}
function plum(r,x,baseY,h,flower){
  let s=`<g filter="url(#brush)"><path d="M${x.toFixed(0)} ${baseY.toFixed(0)} q ${ri(r,-30,-6)} ${ri(r,-60,-90)} ${ri(r,10,60)} ${ri(r,-120,-190)}" fill="none" stroke="#33291c" stroke-width="${rr(r,6,10).toFixed(1)}" stroke-linecap="round"/>`;
  for(let i=0;i<5;i++){
    const bx=x+rr(r,-16,26), by=baseY-rr(r,70,180);
    s+=`<path d="${bx.toFixed(0)} ${by.toFixed(0)} q ${ri(r,20,70)} ${ri(r,-30,-6)} ${ri(r,50,120)} ${ri(r,-24,10)}" fill="none" stroke="#33291c" stroke-width="${rr(r,2,4.5).toFixed(1)}" stroke-linecap="round" opacity=".9"/>`;
    if(flower) for(let f=0;f<3;f++){
      const fx=bx+rr(r,16,104), fy=by+rr(r,-24,10);
      s+='<g opacity=".9">';
      for(let a=0;a<5;a++) s+=`<ellipse cx="${(fx+Math.cos(a*72*Math.PI/180)*4.6).toFixed(1)}" cy="${(fy+Math.sin(a*72*Math.PI/180)*4.6).toFixed(1)}" rx="4.4" ry="3.6" fill="#c9606d" opacity=".8"/>`;
      s+=`<circle cx="${fx.toFixed(1)}" cy="${fy.toFixed(1)}" r="1.6" fill="#7d3b44"/></g>`;
    }
  }
  return s+'</g>';
}
function willow(r,x,baseY,h){
  let s=`<path d="M${x} ${baseY} q ${ri(r,-8,8)} ${(-h*.5).toFixed(0)} ${ri(r,-6,10)} ${(-h).toFixed(0)}" stroke="#3d3122" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  for(let i=0;i<9;i++){ const sx=x+rr(r,-16,20), sy=baseY-h*rr(r,.6,.98);
    s+=`<path d="${sx.toFixed(0)} ${sy.toFixed(0)} q ${ri(r,-30,30)} ${(h*.28).toFixed(0)} ${ri(r,-40,26)} ${(h*.55).toFixed(0)}" fill="none" stroke="#6c8a4a" stroke-width="${rr(r,1.4,2.8).toFixed(1)}" opacity=".8" stroke-linecap="round"/>`; }
  return s;
}
function rocks(r,x,baseY,pal){
  return `<g filter="url(#wash)"><path d="M${x} ${baseY} q ${ri(r,-40,-10)} ${ri(r,-60,-120)} ${ri(r,20,70)} ${ri(r,-90,-150)} q ${ri(r,30,80)} ${ri(r,-10,40)} ${ri(r,50,110)} ${ri(r,30,80)} q ${ri(r,20,60)} ${ri(r,10,50)} ${ri(r,40,90)} 40" fill="${pal[1]||'#8a857c'}" opacity=".45" stroke="rgba(43,38,32,.5)" stroke-width="1.6"/></g>`;
}
function birds(r,x,y,n){
  let s='';
  for(let i=0;i<n;i++){ const bx=x+i*rr(r,18,34), by=y+rr(r,-16,16), w=rr(r,9,17);
    s+=`<path d="M${bx.toFixed(0)} ${by.toFixed(0)} q ${(w*.5).toFixed(1)} ${(-w*.5).toFixed(1)} ${w.toFixed(0)} 0 q ${(w*.5).toFixed(1)} ${(-w*.5).toFixed(1)} ${w.toFixed(0)} 0" fill="none" stroke="#2b2620" stroke-width="1.6" opacity=".72" stroke-linecap="round"/>`; }
  return s;
}
function boat(r,x,y,sc){
  return `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) scale(${sc})" opacity=".85">
   <path d="M-46 0 q 46 20 92 0 q -14 16 -46 16 q -32 0 -46 -16 Z" fill="#4a3d2a" opacity=".8"/>
   <path d="M-2 -2 V -40 M-2 -38 q 24 6 26 26" stroke="#33291c" stroke-width="2" fill="none"/>
   <path d="M-16 -22 h 30 q 0 10 -15 10 q -15 0 -15 -10 Z" fill="#6b5a3c"/></g>`;
}
function pavilion(r,x,y,sc){
  return `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) scale(${sc})" opacity=".85" stroke="#33291c" fill="none" stroke-width="2">
   <path d="M-52 -34 q 52 -22 104 0" stroke-width="3"/>
   <path d="M-56 -34 q 6 -8 0 -12 M56 -34 q -6 -8 0 -12"/>
   <path d="M-38 -32 V 6 M38 -32 V 6 M-38 6 h76"/>
   <path d="M-30 6 v-16 h60 v16" opacity=".5"/></g>`;
}
function lantern(x,y,c){
  return `<g><path d="M${x} ${y-26} V ${y-6}" stroke="#33291c" stroke-width="1.4"/>
   <circle cx="${x}" cy="${y+8}" r="26" fill="rgba(255,214,150,.3)" filter="url(#soft)"/>
   <ellipse cx="${x}" cy="${y+8}" rx="15" ry="18" fill="${c||'#c9564e'}" opacity=".82"/>
   <path d="M${x-15} ${y+2} h30 M${x-15} ${y+14} h30" stroke="#7d3b2c" stroke-width="1.2"/></g>`;
}
function snow(r,W,H){ let s='';
  for(let i=0;i<44;i++) s+=`<circle cx="${rr(r,0,W).toFixed(0)}" cy="${rr(r,0,H).toFixed(0)}" r="${rr(r,1.2,3.4).toFixed(1)}" fill="rgba(255,255,252,.72)"/>`;
  return `<g>${s}</g>`; }
function rain(r,W,H){ let s='';
  for(let i=0;i<40;i++){ const x=rr(r,-30,W), y=rr(r,-20,H-40), l=rr(r,16,42);
    s+=`<path d="${x.toFixed(0)} ${y.toFixed(0)} l ${(l*.28).toFixed(1)} ${l.toFixed(1)}" stroke="rgba(70,86,96,.28)" stroke-width="1.1"/>`; }
  return s; }

/* ══════════ 衣冠 ══════════ */
const GTYPE={ '圆领缺胯衫':'round','青衫角带':'round','公子衣':'round','青衫':'round','直裰大袖':'wide','蓝衫补袜':'wide',
  '大袖':'wide','儒巾':'wide','直裰':'wide','宽衫':'wide','背子':'beizi','褙子长裙':'skirt','窄袖短后':'short','缁衣/道袍':'daopao',
  '道袍':'daopao','蓑笠芒鞋':'soue','缁衣':'daopao','蓑笠':'soue' };
const HTYPE={ '幞头·垂脚':'futou','幞头':'futou','幅巾':'fu','巾帻':'jin','方巾':'fang','东坡巾':'dongpo',
  '斗笠':'doushi','笼冠 / 缠头':'wrap','缠头':'wrap','僧帽 / 莲花冠':'lotus','莲花冠':'lotus',
  '包头 / 垂髻':'bun','垂髻':'bun' };

function facePath(kind,cx,cy,s){
  const P={
   brow:{ '斜飞':-4,'平':0,'锁':2,'新月':-3,'入鬓':-6,'清':-1,'舒展':-2,'长':-2 },
   eye:{'阔':-4,'垂':3.6,'湿':-3,'流':-3.4,'锐':-2.6,'定':-3.2,'闭三分':1.6,'笑':-4.4},
   mouth:{'敞':5,'抿':0,'覆':-2.6,'小':2,'樱':2.4,'直':0,'端':1,'平':0,'开':4.4}
  };
  return P;
}
function head(r,cx,cy,s,P,gender,ageBand){
  const skin='#e8cfb0', hair='#241f1a';
  const female=/女/.test(gender||''), neutral=/中性/.test(gender||'');
  const wide= female?0.84: neutral?0.92:1;
  let g='<g>';
  g+=`<path d="M${(cx-7*s).toFixed(1)} ${(cy+15*s).toFixed(1)} v ${(15*s).toFixed(1)} h ${(14*s).toFixed(1)} v ${(-15*s).toFixed(1)}" fill="${skin}" stroke="rgba(80,60,40,.5)" stroke-width="1.2"/>`;
  g+=`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(20*s*wide).toFixed(1)}" ry="${(24*s).toFixed(1)}" fill="${skin}" stroke="rgba(70,52,34,.6)" stroke-width="1.5"/>`;
  // 侧面晕
  g+=`<path d="M${(cx-20*s*wide).toFixed(1)} ${(cy-2*s).toFixed(1)} q ${(6*s).toFixed(1)} ${(18*s).toFixed(1)} ${(20*s*wide).toFixed(1)} ${(22*s).toFixed(1)} q ${(-14*s*wide).toFixed(1)} ${(-4*s).toFixed(1)} ${(-20*s*wide).toFixed(1)} ${(-22*s).toFixed(1)}" fill="rgba(120,80,50,.1)"/>`;
  const F=P.face||{};
  const bo=(facePath().brow[F.brow]!==undefined?facePath().brow[F.brow]:0)*s;
  const by=cy-6*s, len=10*s;
  [cx-13*s, cx+3*s].forEach(ex=>{
    g+=`<path d="M${ex.toFixed(1)} ${(by+2*s).toFixed(1)} q ${(len*.5).toFixed(1)} ${bo.toFixed(1)} ${(len).toFixed(1)} ${(bo*.7).toFixed(1)}" fill="none" stroke="#2b2620" stroke-width="${(1.9*s).toFixed(1)}" stroke-linecap="round"/>`; });
  const ev=(facePath().eye[F.eye]!==undefined?facePath().eye[F.eye]:-3.2)*s;
  const closed= F.eye==='闭三分';
  [cx-13*s, cx+4*s].forEach(ex=>{
    if(closed) g+=`<path d="M${ex.toFixed(1)} ${(cy+1*s).toFixed(1)} q ${(5*s).toFixed(1)} ${(-1.4*s).toFixed(1)} ${(10*s).toFixed(1)} 0" fill="none" stroke="#2b2620" stroke-width="${(1.7*s).toFixed(1)}" stroke-linecap="round"/>`;
    else g+=`<path d="M${ex.toFixed(1)} ${(cy+.6*s).toFixed(1)} q ${(5*s).toFixed(1)} ${ev.toFixed(1)} ${(10*s).toFixed(1)} 0" fill="none" stroke="#2b2620" stroke-width="${(1.7*s).toFixed(1)}" stroke-linecap="round"/>`;
    g+=`<circle cx="${(ex+5*s).toFixed(1)}" cy="${(cy+1.4*s).toFixed(1)}" r="${(1.5*s).toFixed(1)}" fill="#2b2620" opacity="${closed?'.3':'.85'}"/>`; });
  g+=`<path d="M${(cx-1*s).toFixed(1)} ${(cy+1*s).toFixed(1)} q ${(-2.4*s).toFixed(1)} ${(7*s).toFixed(1)} ${(2*s).toFixed(1)} ${(9*s).toFixed(1)}" fill="none" stroke="rgba(70,52,34,.6)" stroke-width="${(1.3*s).toFixed(1)}" stroke-linecap="round"/>`;
  const mv=(facePath().mouth[F.mouth]!==undefined?facePath().mouth[F.mouth]:0)*s;
  g+=`<path d="M${(cx-5*s).toFixed(1)} ${(cy+15*s).toFixed(1)} q ${(5*s).toFixed(1)} ${mv.toFixed(1)} ${(10*s).toFixed(1)} 0" fill="none" stroke="#8c4b42" stroke-width="${(2*s).toFixed(1)}" stroke-linecap="round"/>`;
  if(female){ g+=`<circle cx="${(cx-15*s).toFixed(1)}" cy="${(cy+18*s).toFixed(1)}" r="${(1.8*s).toFixed(1)}" fill="#c9606d" opacity=".5"/>`; }
  // 须
  if(!female && /将白|45|60/.test(ageBand||''))
    g+=`<path d="M${(cx-12*s).toFixed(1)} ${(cy+12*s).toFixed(1)} q ${(-4*s).toFixed(1)} ${(18*s).toFixed(1)} ${(2*s).toFixed(1)} ${(30*s).toFixed(1)} M${cx.toFixed(1)} ${(cy+20*s).toFixed(1)} v ${(24*s).toFixed(1)} M${(cx+12*s).toFixed(1)} ${(cy+12*s).toFixed(1)} q ${(4*s).toFixed(1)} ${(18*s).toFixed(1)} ${(-2*s).toFixed(1)} ${(30*s).toFixed(1)}" fill="none" stroke="#6d6a64" stroke-width="${(1.5*s).toFixed(1)}" opacity=".85"/>`;
  else if(!female && !/青年/.test(ageBand||''))
    g+=`<path d="M${(cx-6*s).toFixed(1)} ${(cy+12.6*s).toFixed(1)} q ${(6*s).toFixed(1)} ${(-1.6*s).toFixed(1)} ${(12*s).toFixed(1)} 0" fill="none" stroke="#3b3128" stroke-width="${(1.3*s).toFixed(1)}" opacity=".6"/>`;
  // 发
  g+=`<path d="M${(cx-19*s*wide).toFixed(1)} ${(cy-5*s).toFixed(1)} q ${(-2*s).toFixed(1)} ${(-23*s).toFixed(1)} ${(19*s*wide).toFixed(1)} ${(-23*s).toFixed(1)} q ${(21*s*wide).toFixed(1)} 0 ${(19*s*wide).toFixed(1)} ${(23*s).toFixed(1)} q ${(-8*s).toFixed(1)} ${(-13*s).toFixed(1)} ${(-19*s*wide).toFixed(1)} ${(-12*s).toFixed(1)} q ${(-11*s).toFixed(1)} ${(-1*s).toFixed(1)} ${(-19*s*wide).toFixed(1)} ${(12*s).toFixed(1)} Z" fill="${hair}"/>`;
  const H=HTYPE[P.headwear]||'jin';
  if(H==='futou'){
    g+=`<path d="M${(cx-20*s).toFixed(1)} ${(cy-15*s).toFixed(1)} q ${(20*s).toFixed(1)} ${(-18*s).toFixed(1)} ${(40*s).toFixed(1)} 0 q ${(-4*s).toFixed(1)} ${(-7*s).toFixed(1)} ${(-20*s).toFixed(1)} ${(-7*s).toFixed(1)} q ${(-16*s).toFixed(1)} 0 ${(-20*s).toFixed(1)} ${(7*s).toFixed(1)} Z" fill="#2c2a26"/>
      <rect x="${(cx-11*s).toFixed(1)}" y="${(cy-34*s).toFixed(1)}" width="${(22*s).toFixed(1)}" height="${(12*s).toFixed(1)}" rx="3" fill="#2c2a26"/>
      <path d="M${(cx-11*s).toFixed(1)} ${(cy-22*s).toFixed(1)} q ${(-20*s).toFixed(1)} ${(6*s).toFixed(1)} ${(-26*s).toFixed(1)} ${(16*s).toFixed(1)} M${(cx+11*s).toFixed(1)} ${(cy-22*s).toFixed(1)} q ${(20*s).toFixed(1)} ${(6*s).toFixed(1)} ${(26*s).toFixed(1)} ${(16*s).toFixed(1)}" stroke="#2c2a26" stroke-width="${(2.2*s).toFixed(1)}" fill="none"/>`;
  } else if(H==='dongpo'){
    g+=`<path d="M${(cx-16*s).toFixed(1)} ${(cy-19*s).toFixed(1)} h ${(32*s).toFixed(1)} l ${(-3*s).toFixed(1)} ${(-20*s).toFixed(1)} h ${(-26*s).toFixed(1)} Z" fill="#3a3733"/>
      <rect x="${(cx-9*s).toFixed(1)}" y="${(cy-46*s).toFixed(1)}" width="${(18*s).toFixed(1)}" height="${(8*s).toFixed(1)}" rx="2" fill="#3a3733"/>`;
  } else if(H==='doushi'){
    g+=`<path d="M${(cx-34*s).toFixed(1)} ${(cy-9*s).toFixed(1)} q ${(34*s).toFixed(1)} ${(-14*s).toFixed(1)} ${(68*s).toFixed(1)} 0 q ${(-34*s).toFixed(1)} ${(-32*s).toFixed(1)} ${(-68*s).toFixed(1)} 0 Z" fill="#9a8459" stroke="#6a5a35" stroke-width="1.4"/>`;
  } else if(H==='wrap'){
    g+=`<path d="M${(cx-19*s).toFixed(1)} ${(cy-9*s).toFixed(1)} q ${(19*s).toFixed(1)} ${(-24*s).toFixed(1)} ${(38*s).toFixed(1)} 0 l ${(-4*s).toFixed(1)} ${(-8*s).toFixed(1)} q ${(-15*s).toFixed(1)} ${(-8*s).toFixed(1)} ${(-30*s).toFixed(1)} 0 Z" fill="#8c272e"/>`;
  } else if(H==='lotus'){
    g+=`<path d="M${(cx-12*s).toFixed(1)} ${(cy-23*s).toFixed(1)} q ${(12*s).toFixed(1)} ${(-18*s).toFixed(1)} ${(24*s).toFixed(1)} 0 q ${(-12*s).toFixed(1)} ${(-4*s).toFixed(1)} ${(-24*s).toFixed(1)} 0 Z" fill="#4a4a52"/>`;
  } else if(H==='bun'){
    g+=`<ellipse cx="${cx.toFixed(1)}" cy="${(cy-26*s).toFixed(1)}" rx="${(13*s).toFixed(1)}" ry="${(9*s).toFixed(1)}" fill="${hair}"/>
      <path d="M${(cx+9*s).toFixed(1)} ${(cy-30*s).toFixed(1)} l ${(9*s).toFixed(1)} ${(-9*s).toFixed(1)}" stroke="#9c7a3c" stroke-width="${(2*s).toFixed(1)}"/>
      <circle cx="${(cx+19*s).toFixed(1)}" cy="${(cy-40*s).toFixed(1)}" r="${(2.6*s).toFixed(1)}" fill="#c9606d"/>`;
  } else { // fu / jin / fang
    g+=`<path d="M${(cx-17*s).toFixed(1)} ${(cy-17*s).toFixed(1)} q ${(17*s).toFixed(1)} ${(-20*s).toFixed(1)} ${(34*s).toFixed(1)} 0 q ${(-4*s).toFixed(1)} ${(-10*s).toFixed(1)} ${(-17*s).toFixed(1)} ${(-10*s).toFixed(1)} q ${(-13*s).toFixed(1)} 0 ${(-17*s).toFixed(1)} ${(10*s).toFixed(1)} Z" fill="#3d3a34"/>
      <path d="M${(cx+13*s).toFixed(1)} ${(cy-21*s).toFixed(1)} q ${(6*s).toFixed(1)} ${(10*s).toFixed(1)} ${(2*s).toFixed(1)} ${(18*s).toFixed(1)}" stroke="#3d3a34" stroke-width="${(2*s).toFixed(1)}" fill="none"/>`;
    if(H==='fang') g+=`<rect x="${(cx-12*s).toFixed(1)}" y="${(cy-30*s).toFixed(1)}" width="${(24*s).toFixed(1)}" height="${(9*s).toFixed(1)}" rx="2" fill="#464239"/>`;
  }
  return g+'</g>';
}

function body(r,cx,hipY,s,P,cloth,posture){
  const c=cloth.c||'#2f5d7a', dark=shade(c,-.34), light=shade(c,.28);
  const type=GTYPE[cloth.k]||'wide';
  const shoulder=hipY-118*s;
  const lean={'仰':-10*s,'俯':14*s,'行':7*s,'倚':-16*s}[posture]||0;
  const sx=cx+lean;
  const sw=(type==='short'?30:38)*s;
  const hem=hipY+96*s;
  const spread=(type==='wide'?56:type==='short'?34:46)*s;
  const arm=posture==='行'?12*s: posture==='仰'?-10*s:0;
  let g='';
  g+=`<ellipse cx="${(cx+6*s).toFixed(1)}" cy="${(hem+6*s).toFixed(1)}" rx="${(spread+16*s).toFixed(1)}" ry="${(9*s).toFixed(1)}" fill="rgba(60,45,20,.16)" filter="url(#soft)"/>`;
  g+=`<path d="M${(sx-sw).toFixed(1)} ${(shoulder+6*s).toFixed(1)} q ${(-40*s).toFixed(1)} ${(40*s+arm).toFixed(1)} ${(-26*s).toFixed(1)} ${(108*s).toFixed(1)} q ${(18*s).toFixed(1)} ${(10*s).toFixed(1)} ${(34*s).toFixed(1)} ${(2*s).toFixed(1)}" fill="${dark}" stroke="rgba(43,38,32,.5)" stroke-width="1.6" filter="url(#brush)"/>`;
  let d=`M${(sx-sw).toFixed(1)} ${shoulder.toFixed(1)} C ${(sx-sw-10*s).toFixed(1)} ${(hipY-30*s).toFixed(1)} ${(cx-spread).toFixed(1)} ${(hipY+20*s).toFixed(1)} ${(cx-spread-6*s).toFixed(1)} ${hem.toFixed(1)}`;
  d+=` Q ${cx.toFixed(1)} ${(hem+12*s).toFixed(1)} ${(cx+spread+6*s).toFixed(1)} ${hem.toFixed(1)}`;
  d+=` C ${(cx+spread+10*s).toFixed(1)} ${(hipY+20*s).toFixed(1)} ${(sx+sw+10*s).toFixed(1)} ${(hipY-30*s).toFixed(1)} ${(sx+sw).toFixed(1)} ${shoulder.toFixed(1)} Z`;
  g+=`<path d="${d}" fill="${c}" stroke="rgba(43,38,32,.62)" stroke-width="2" filter="url(#brush)"/>`;
  g+=`<path d="M${(sx+sw).toFixed(1)} ${(shoulder+4*s).toFixed(1)} q ${(46*s).toFixed(1)} ${(38*s+arm).toFixed(1)} ${(30*s).toFixed(1)} ${(110*s).toFixed(1)} q ${(-20*s).toFixed(1)} ${(12*s).toFixed(1)} ${(-38*s).toFixed(1)} ${(2*s).toFixed(1)}" fill="${light}" stroke="rgba(43,38,32,.5)" stroke-width="1.7" filter="url(#brush)"/>`;
  if(type==='round'){
    g+=`<path d="M${(sx-12*s).toFixed(1)} ${(shoulder-6*s).toFixed(1)} q ${(12*s).toFixed(1)} ${(22*s).toFixed(1)} ${(24*s).toFixed(1)} ${(2*s).toFixed(1)}" fill="none" stroke="#f3e8d0" stroke-width="${(5*s).toFixed(1)}"/>
      <circle cx="${sx.toFixed(1)}" cy="${(shoulder+9*s).toFixed(1)}" r="${(4*s).toFixed(1)}" fill="#f3e8d0" stroke="rgba(43,38,32,.5)"/>`;
  } else if(type==='skirt'||type==='beizi'){
    g+=`<path d="M${(sx-9*s).toFixed(1)} ${(shoulder-8*s).toFixed(1)} L${(sx+2*s).toFixed(1)} ${(shoulder+40*s).toFixed(1)} L${(sx+13*s).toFixed(1)} ${(shoulder-8*s).toFixed(1)}" fill="none" stroke="#f6ecd6" stroke-width="${(6*s).toFixed(1)}"/>
      <path d="M${(cx-6*s).toFixed(1)} ${(hipY-6*s).toFixed(1)} V ${hem.toFixed(1)}" stroke="rgba(43,38,32,.2)" stroke-width="1.4"/>`;
  } else if(type==='soue'){
    for(let i=0;i<6;i++){ const yy=shoulder+8*s+i*16*s;
      g+=`<path d="M${(sx-sw-4*s).toFixed(1)} ${yy.toFixed(1)} q ${sw.toFixed(1)} ${(12*s).toFixed(1)} ${(sw*2+4*s).toFixed(1)} 0" fill="none" stroke="#6a5a35" stroke-width="${(5*s).toFixed(1)}" opacity="${(.85-i*.08).toFixed(2)}"/>`; }
    g+=`<path d="M${(sx-sw).toFixed(1)} ${shoulder.toFixed(1)} C ${(sx-sw).toFixed(1)} ${hipY.toFixed(1)} ${(cx-spread*.7).toFixed(1)} ${(hipY+30*s).toFixed(1)} ${(cx-spread*.6).toFixed(1)} ${hem.toFixed(1)} L ${(cx+spread*.6).toFixed(1)} ${hem.toFixed(1)} C ${(cx+spread*.7).toFixed(1)} ${(hipY+30*s).toFixed(1)} ${(sx+sw).toFixed(1)} ${hipY.toFixed(1)} ${(sx+sw).toFixed(1)} ${shoulder.toFixed(1)} Z" fill="#8a7a4e" opacity=".5" stroke="rgba(43,38,32,.4)" stroke-width="1.4"/>`;
  } else {
    g+=`<path d="M${(sx-10*s).toFixed(1)} ${(shoulder-8*s).toFixed(1)} L${(sx+1*s).toFixed(1)} ${(shoulder+44*s).toFixed(1)} L${(sx+12*s).toFixed(1)} ${(shoulder-8*s).toFixed(1)}" fill="none" stroke="#f3e8d0" stroke-width="${(5.5*s).toFixed(1)}"/>`;
  }
  g+=`<path d="M${(cx-spread*.6).toFixed(1)} ${(hipY-8*s).toFixed(1)} q ${spread.toFixed(1)} ${(9*s).toFixed(1)} ${(spread*1.2).toFixed(1)} 0" fill="none" stroke="${shade(c,-.42)}" stroke-width="${(5*s).toFixed(1)}" opacity=".9"/>`;
  for(let i=0;i<5;i++){
    const x0=cx+rr(r,-spread*.7,spread*.7);
    g+=`<path d="${x0.toFixed(1)} ${(hipY-40*s+rr(r,-14,14)).toFixed(1)} q ${rr(r,-14,14).toFixed(1)} ${(60*s).toFixed(1)} ${rr(r,-20,20).toFixed(1)} ${(120*s).toFixed(1)}" fill="none" stroke="rgba(30,26,20,${rr(r,.14,.38).toFixed(2)})" stroke-width="${rr(r,1.2,2.6).toFixed(1)}"/>`;
  }
  if(posture==='坐'||posture==='趺')
    g+=`<path d="M${(cx-spread*.5).toFixed(1)} ${(hem-6*s).toFixed(1)} q ${(spread*.5).toFixed(1)} ${(18*s).toFixed(1)} ${spread.toFixed(1)} 0" fill="${dark}" stroke="rgba(43,38,32,.5)" stroke-width="1.4"/>`;
  else
    g+=`<path d="M${(cx-14*s).toFixed(1)} ${hem.toFixed(1)} q ${(4*s).toFixed(1)} ${(10*s).toFixed(1)} ${(-4*s).toFixed(1)} ${(12*s).toFixed(1)} M${(cx+12*s).toFixed(1)} ${hem.toFixed(1)} q ${(4*s).toFixed(1)} ${(10*s).toFixed(1)} ${(-4*s).toFixed(1)} ${(12*s).toFixed(1)}" stroke="#2f2a22" stroke-width="${(5*s).toFixed(1)}" stroke-linecap="round" fill="none"/>`;
  return { g, hand:{x:sx+sw+22*s, y:shoulder+96*s+arm} };
}

function prop(r,P,hand,s){
  const {x,y}=hand, n=String(P.accessory||'');
  if(/剑/.test(n)) return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(-24)">
     <path d="M0 0 L -22 -104" stroke="#5d5a55" stroke-width="3.4" stroke-linecap="round" fill="none"/>
     <path d="M-6 -6 h14" stroke="#9c7a3c" stroke-width="3" fill="none"/>
     <path d="M2 2 v18" stroke="#33291c" stroke-width="4" fill="none"/></g>`;
  if(/杯|樽|酒|瓯|茶/.test(n)) return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
     <path d="M-9 -4 q 9 12 18 0 Z" fill="#d8c9a4" stroke="#5b4c33" stroke-width="1.6"/>
     <ellipse cx="0" cy="-9" rx="10" ry="3.2" fill="rgba(140,60,50,.3)" stroke="#5b4c33" stroke-width="1"/></g>`;
  if(/杖/.test(n)) return `<path d="M${(x+6*s).toFixed(1)} ${(y+130*s).toFixed(1)} q ${(-2*s).toFixed(1)} ${(-140*s).toFixed(1)} ${(10*s).toFixed(1)} ${(-186*s).toFixed(1)}" stroke="#5b4a30" stroke-width="${(4.6*s).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
  if(/卷|书|笔/.test(n)) return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(8)">
     <rect x="-16" y="-8" width="32" height="15" rx="2.5" fill="#efe4c8" stroke="#6a5a35" stroke-width="1.4"/>
     <path d="M-11 -3 h22 M-11 1 h22 M-11 5 h18" stroke="rgba(60,48,28,.5)" stroke-width="1" fill="none"/></g>`;
  if(/琴/.test(n)) return `<g transform="translate(${(x-8*s).toFixed(1)},${(y+4*s).toFixed(1)}) rotate(-8)">
     <path d="M-34 0 q 34 -12 68 0 q -4 12 -68 0 Z" fill="#6b4f2e" stroke="#33291c" stroke-width="1.6"/>
     <path d="M-30 -1 h60 M-30 2 h60 M-30 5 h60" stroke="rgba(240,230,200,.55)" stroke-width=".9" fill="none"/></g>`;
  if(/扇/.test(n)) return `<g transform="translate(${(x+4*s).toFixed(1)},${(y-6*s).toFixed(1)})">
     <path d="M0 0 q -20 -24 2 -38 q 22 14 -2 38 Z" fill="#f2e7cd" stroke="#6a5a35" stroke-width="1.4"/>
     <path d="M0 0 l -2 -14" stroke="#5b4a30" stroke-width="2" fill="none"/></g>`;
  if(/箫|笛/.test(n)) return `<path d="M${(x-30*s).toFixed(1)} ${(y+6*s).toFixed(1)} L ${(x+44*s).toFixed(1)} ${(y-14*s).toFixed(1)}" stroke="#5b4a30" stroke-width="${(5*s).toFixed(1)}" stroke-linecap="round" fill="none"/>`;
  if(/菊|梅|兰|莲|荷|花|枝/.test(n)) return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
     <path d="M0 6 V -52" stroke="#4c6b3a" stroke-width="2.4" fill="none"/>
     ${[0,1,2,3,4,5].map(i=>`<ellipse cx="${(Math.cos(i)*6).toFixed(1)}" cy="${(-52+Math.sin(i)*6).toFixed(1)}" rx="6" ry="4" fill="#d1798a" opacity=".85"/>`).join('')}
     <circle cx="0" cy="-52" r="3" fill="#9c7a3c"/></g>`;
  if(/竿|钓/.test(n)) return `<path d="M${(x-4*s).toFixed(1)} ${(y+120*s).toFixed(1)} q ${(22*s).toFixed(1)} ${(-140*s).toFixed(1)} ${(96*s).toFixed(1)} ${(-196*s).toFixed(1)}" stroke="#5b4a30" stroke-width="3" fill="none"/>`;
  return `<path d="M${(x-6*s).toFixed(1)} ${y.toFixed(1)} q ${(8*s).toFixed(1)} ${(10*s).toFixed(1)} ${(16*s).toFixed(1)} 0" fill="none" stroke="rgba(43,38,32,.65)" stroke-width="${(3.4*s).toFixed(1)}" stroke-linecap="round"/>`;
}

/* ══════════ 题跋 · 钤印 ══════════ */
function inscription(x,y,lines,opts){
  opts=opts||{}; const size=opts.size||20, gap=6, colGap=opts.colGap||27;
  let s='';
  lines.forEach((ln,ci)=>{
    if(!ln) return;
    const cx=x-ci*colGap;
    const chars=[...String(ln)].slice(0,opts.maxChars||16);
    chars.forEach((ch,i)=>{
      const small=/[，。、；：]/.test(ch);
      s+=`<text x="${cx.toFixed(1)}" y="${(y+i*(size+gap)).toFixed(1)}" font-size="${small?size*.55:size}" fill="${i===0&&ci===0?'#a8323a':'#2b2620'}" text-anchor="middle" font-family="Kaiti SC,STKaiti,KaiTi,serif" ${ci>0?'opacity=".85"':''}>${esc(ch===' '?'':ch)}</text>`;
    });
  });
  return s;
}
function seal(x,y,text,opts){
  opts=opts||{}; const w=opts.w||46,h=opts.h||46,c=opts.c||'#a8323a', vert=opts.vert||1;
  const chars=[...String(text||'镜')].slice(0,vert*2);
  let s=`<g opacity="${opts.opacity||.9}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${opts.rx||4}" fill="${opts.white?'none':c}" stroke="${c}" stroke-width="${opts.white?2.6:0}"/>`;
  const per=Math.ceil(chars.length/vert)||1, cw=w/per, chh=h/vert;
  chars.forEach((t,i)=>{ const col=Math.floor(i/per), row=i%per;
    s+=`<text x="${(x+col*cw+cw/2).toFixed(1)}" y="${(y+row*chh+chh*.74).toFixed(1)}" text-anchor="middle" font-size="${(Math.min(cw,chh)*.78).toFixed(1)}" fill="${opts.white?c:'#fbf3e4'}" font-family="Kaiti SC,STKaiti,SimSun,serif" font-weight="700">${esc(t)}</text>`; });
  return s+'</g>';
}

/* ══════════ 主成图 ══════════ */
function compose(p, opts){
  opts=opts||{};
  const layout=LAYOUTS[opts.layout]||LAYOUTS.hanging;
  const W=layout.w, H=layout.h;
  const P=p.portrait||{};
  const pal=(P.palette&&P.palette.length>=2)?P.palette:['#2f5d7a','#9c7a3c'];
  const inkPal=['#3b3b34','#5c5c52','#7d7a6b'];
  const style=(opts.style&&opts.style!=='auto')? ({gongbi:'工笔重彩',xieyi:'写意水墨',poyi:'泼墨大写意'})[opts.style]||P.brush||'兼工带写' : (P.brush||'兼工带写');
  const loose=/写意|泼墨/.test(style);
  const animate=opts.animate!==false;
  const r=rng(seed(JSON.stringify([(p.verdict||{}).archName,(P.scene||''),((p.title||{}).epithet||'')]),(opts.seed||0)+1));
  const scene=String(P.scene||'远山疏林'), weather=P.weather||'晴', light=P.light||'黄昏侧光';
  const baseY=H*0.60;
  const seedN=seed(JSON.stringify([scene,(p.title||{}).epithet]),(opts.seed||0));

  let sceneLayer='';
  const re=(rx)=>rx.test(scene);
  if(/江|河|水|湖|海|渡|舟|帆|烟/.test(scene)){
    sceneLayer+=mountains(r,W,H,baseY-40,pal,3)+water(r,W,H,baseY+46,animate);
    if(/月/.test(scene)) sceneLayer+=moon(W*.74,H*.2,34);
    sceneLayer+=boat(r,W*.27,baseY+104,.95)+clouds(r,W,baseY-120,3,animate);
  } else if(/南山|田园|东篱|山居|丘/.test(scene)){
    sceneLayer+=mountains(r,W,H,baseY,pal,2)+pines(r,W*.82,baseY+80,240,pal,2)
      +`<path d="M0 ${(baseY+96).toFixed(0)} Q ${(W*.5).toFixed(0)} ${(baseY+70).toFixed(0)} ${W} ${(baseY+104).toFixed(0)}" fill="none" stroke="rgba(90,70,40,.32)" stroke-width="2" stroke-dasharray="10 8"/>`
      +clouds(r,W,baseY-140,2,animate);
  } else if(/雪|寒/.test(scene)){
    sceneLayer+=mountains(r,W,H,H*.58,['#8f9aa0','#c3ccd0'],2)+pines(r,W*.2,H*.88,300,inkPal,3)+rocks(r,W*.6,H*.9,inkPal)+snow(r,W,H);
  } else if(/小楼|庭院|帘|深院|阁/.test(scene)){
    sceneLayer+=bamboo(r,W*.14,H*.92,360)+pavilion(r,W*.78,H*.44,1.25)+plum(r,W*.88,H*.94,220,true)
      +`<path d="M${(W*.08).toFixed(0)} ${(H*.92).toFixed(0)} h ${(W*.84).toFixed(0)}" stroke="rgba(60,48,28,.22)" stroke-width="3"/>`;
  } else if(/关塞|塞北|关山|落雁|孤城|危楼|残照/.test(scene)){
    sceneLayer+=mountains(r,W,H,baseY+30,['#8a6d2f','#6b6560'],3)
      +`<circle cx="${(W*.8).toFixed(0)}" cy="${(H*.24).toFixed(0)}" r="46" fill="#c9743e" opacity=".5" filter="url(#soft)"/>`
      +birds(r,W*.3,H*.24,5)+pines(r,W*.12,H*.88,200,inkPal,1)+clouds(r,W,baseY-100,2,animate);
  } else if(/古寺|松月|禅/.test(scene)){
    sceneLayer+=pines(r,W*.16,H*.92,280,inkPal,2)+pavilion(r,W*.8,H*.5,1.1)+moon(W*.7,H*.2,30)+mountains(r,W,H,H*.56,inkPal,2);
  } else if(/桃花|江南|春/.test(scene)){
    sceneLayer+=mountains(r,W,H,baseY,['#6c8a4a','#a8b06a'],2)+willow(r,W*.14,H*.92,300)+plum(r,W*.9,H*.94,240,true)
      +water(r,W,H,baseY+74,animate)+birds(r,W*.5,H*.2,3);
  } else if(/梦|孤鸿|云/.test(scene)){
    sceneLayer+=clouds(r,W,H*.4,5,animate)+mountains(r,W,H,H*.72,pal,2)+birds(r,W*.6,H*.3,2);
  } else {
    sceneLayer+=mountains(r,W,H,baseY,pal,3)+clouds(r,W,baseY-90,3,animate)+pines(r,W*.86,H*.9,220,inkPal,1);
  }
  if(/月/.test((P.extras||[]).join('')) && !/月/.test(scene)) sceneLayer+=moon(W*.8,H*.16,26);
  if(/雨/.test(weather)) sceneLayer+=rain(r,W,H);
  if(/微雨|烟|淡云/.test(weather)) sceneLayer+=clouds(r,W,H*.34,2,animate);

  const s = layout==='hand'?1.0: layout==='fan'?0.94:1.16;
  const figX=W*(layout==='hand'?0.60: layout==='album'?0.42:0.46);
  const figY=H*(layout==='hand'?0.70: layout==='album'?0.76:0.70);
  const cloth=P.garment&&P.garment.k? P.garment : {k:'直裰大袖',c:pal[0]};
  const posture=P.posture||'立', gender=P.gender||'中性 · 不分男女相';
  const b=body(r,figX,figY,s,P,cloth,posture);
  const headCy=figY-144*s;
  const fig=`<g opacity="${loose?.82:1}"${loose?' filter="url(#brush)"':''}>${b.g}${head(r,figX+(posture==='仰'?-6*s:posture==='俯'?8*s:0),headCy,s,P,gender,P.ageBand)}${prop(r,P,b.hand,s)}</g>`;

  let extras='';
  (P.extras||[]).slice(0,6).forEach((e,i)=>{
    const x=W*(0.10+0.14*i)+(i%2?W*.56:0), y=H*(0.88+(i%2?0.03:0));
    if(/梅|花|枝|菊|荷/.test(e)) extras+=plum(r,x,y,140,true);
    else if(/鹤|鹭|雁/.test(e)) extras+=birds(r,x,y-90,2);
    else if(/茶|酒|杯|注/.test(e)) extras+=`<g transform="translate(${x.toFixed(0)},${y.toFixed(0)})"><ellipse rx="14" ry="5" fill="#d8c9a4" stroke="#5b4c33"/><path d="M-12 0 q 12 14 24 0" fill="#c9b58c" stroke="#5b4c33"/></g>`;
    else if(/琴/.test(e)) extras+=`<rect x="${(x-30).toFixed(0)}" y="${(y-6).toFixed(0)}" width="60" height="12" rx="5" fill="#6b4f2e" stroke="#33291c"/>`;
    else if(/剑/.test(e)) extras+=`<path d="M${x.toFixed(0)} ${y.toFixed(0)} l 76 -18" stroke="#5d5a55" stroke-width="4" stroke-linecap="round"/>`;
    else if(/灯/.test(e)) extras+=lantern(x,y-40,pal[0]);
    else if(/松|竹/.test(e)) extras+=bamboo(r,x,y,150);
  });

  let frame='';
  if(layout==='hanging'){
    frame=`<rect width="${W}" height="44" fill="#5a4630"/><rect y="${H-44}" width="${W}" height="44" fill="#5a4630"/>
     <rect y="44" width="${W}" height="8" fill="#8a6d2f" opacity=".65"/><rect y="${H-52}" width="${W}" height="8" fill="#8a6d2f" opacity=".65"/>
     <rect x="14" y="52" width="${W-28}" height="${H-104}" fill="none" stroke="rgba(90,70,45,.5)" stroke-width="2"/>
     <circle cx="26" cy="22" r="7" fill="#c9b58c"/><circle cx="${W-26}" cy="22" r="7" fill="#c9b58c"/>
     <circle cx="26" cy="${H-22}" r="7" fill="#c9b58c"/><circle cx="${W-26}" cy="${H-22}" r="7" fill="#c9b58c"/>`;
  } else if(layout==='fan'){
    frame=`<circle cx="${W/2}" cy="${H/2}" r="${W/2-16}" fill="none" stroke="#8a6d2f" stroke-width="16" opacity=".75"/>
     <circle cx="${W/2}" cy="${H/2}" r="${W/2-26}" fill="none" stroke="rgba(60,45,20,.45)" stroke-width="2"/>`;
  } else if(layout==='album'){
    frame=`<rect x="16" y="16" width="${W-32}" height="${H-32}" fill="none" stroke="rgba(90,70,45,.55)" stroke-width="2"/>
     <rect x="24" y="24" width="${W-48}" height="${H-48}" fill="none" stroke="rgba(90,70,45,.25)"/>`;
  } else {
    frame=`<rect width="32" height="${H}" fill="#5a4630"/><rect x="${W-32}" width="32" height="${H}" fill="#5a4630"/>
     <rect x="32" y="10" width="${W-64}" height="${H-20}" fill="none" stroke="rgba(90,70,45,.45)" stroke-width="2"/>`;
  }

  let ins='';
  if(opts.inscription!==false){
    const lines=[]; const v=p.verdict||{};
    if(v.poem){ const ls=String(v.poem).split('\n').map(x=>x.trim()).filter(Boolean);
      if(ls[0]) lines.push(ls[0]); if(ls[1]) lines.push(ls[1]); }
    if(!lines.length){ lines.push('以文观人'); lines.push('揽镜自照'); }
    lines.push(((p.title&&p.title.epithet)||'诗镜')+'小像');
    lines.push('诗镜摹');
    const ix= layout==='fan'? W*.80 : layout==='album'? W-64 : W-56;
    const iy= layout==='hand'? 54 : (layout==='album'? 52 : 88);
    const maxChars= layout==='hanging'?14:11;
    ins=inscription(ix,iy,lines.slice(0, layout==='hand'?3:4),{size:layout==='hanging'?20:17,colGap:layout==='hanging'?26:23,maxChars});
  }
  let seals='';
  if(opts.seals!==false){
    const sx= layout==='fan'? W*.62 : layout==='album'? W-70 : W-72;
    const sy= layout==='hand'? H-140 : H-(layout==='hanging'?188:126);
    seals=seal(sx,sy,((p.title&&p.title.epithet)||'诗镜').slice(0,2),{w:44,h:44});
    seals+=seal(sx,sy+(layout==='hanging'?52:52),((p.verdict&&p.verdict.archName)||'清才').slice(0,2),{w:36,h:36,white:true});
    seals+=seal(layout==='fan'?W*.14:W*.07, layout==='fan'?H*.70:H*.07,'镜心',{w:28,h:42,white:true,vert:2});
  }

  const clip = layout==='fan' ? `<clipPath id="fc"><circle cx="${W/2}" cy="${H/2}" r="${W/2-32}"/></clipPath>` : '';
  const layoutKey=Object.keys(LAYOUTS).find(k=>LAYOUTS[k]===layout)||'hanging';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="pt-${layoutKey}">
${defs(seedN)}<rect width="${W}" height="${H}" fill="url(#pg)"/><rect width="${W}" height="${H}" fill="url(#silk)"/>
${clip}<g${layout==='fan'?' clip-path="url(#fc)"':''}>
<rect width="${W}" height="${(H*.55).toFixed(0)}" fill="url(#sky)"/>
<g opacity=".96">${sceneLayer}</g>${extras}${fig}
${loose?'<rect width="'+W+'" height="'+H+'" fill="rgba(120,100,60,.05)"/>':''}</g>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".9"/>
${ins}${seals}${frame}</svg>`;
}

/* ══════════ 画部说明 & 提示词 & 导出 ══════════ */
function specTable(p){
  const P=p.portrait||{};
  const rows=[['格',P.archetype],['衣冠朝代',(P.era||'—')+'（写意取神）'],['气龄',P.ageBand],['笔法性别',P.gender],
   ['衣',(P.garment||{}).k],['首',P.headwear],['持',P.accessory],['身段',P.posture],['神情',P.expression],
   ['主景',P.scene],['配景',(P.extras||[]).join('、')||'疏林一片'],['画法',P.brush],
   ['设色',(P.palette||[]).join(' · ')],['色名',(P.paletteNames||[]).join('、')],['光线',P.light],['天候',P.weather]];
  return `<div class="spec-list">`+rows.map(([k,v])=>`<div class="sp"><b>${esc(k||'')}</b><span>${esc(v||'—')}</span></div>`).join('')+`</div>`;
}
function imagePrompt(p){
  if(p.image_prompt && (p.image_prompt.zh||typeof p.image_prompt==='string')){
    return typeof p.image_prompt==='string'
      ? {zh:p.image_prompt, negative:'低清,文字,水印,现代服饰,照片写实,多余手指'}
      : {zh:p.image_prompt.zh, negative:p.image_prompt.negative||'低清,文字,水印,现代服饰,照片写实,多余手指'};
  }
  return {zh:PM.Prompts.imagePromptFallback(p), negative:'低清,文字,水印,现代服饰,眼镜,手表,照片写实,畸变手指,多余肢体,欧美面孔,高饱和,卡通'};
}
function toPNG(svgStr, scale, cb){
  try{
    const url=URL.createObjectURL(new Blob([svgStr],{type:'image/svg+xml;charset=utf-8'}));
    const img=new Image();
    img.onload=()=>{
      try{
        const c=document.createElement('canvas');
        c.width=img.naturalWidth*scale||1200; c.height=img.naturalHeight*scale||1800;
        const ctx=c.getContext('2d'); ctx.fillStyle='#f6ecd6'; ctx.fillRect(0,0,c.width,c.height);
        ctx.drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(url);
        c.toBlob(b=>cb(b),'image/png');
      }catch(e){ URL.revokeObjectURL(url); cb(null); }
    };
    img.onerror=()=>{ URL.revokeObjectURL(url); cb(null); };
    img.src=url;
  }catch(e){ cb(null); }
}
return { compose, specTable, imagePrompt, toPNG, LAYOUTS };
})();
