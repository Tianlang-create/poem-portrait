/* ══════════ 文体辨识引擎 ══════════
   六体：诗 / 词 / 曲 / 赋 / 文 / 语体文
   三路并判，取分最高者：
   ① 题面（只看首行：调名、体式之名最可靠的证据；绝不扫正文）
   ② 词牌·曲牌定格匹配（句字数序列 + 总字数 + 片数）
   ③ 形态评分（齐言度、句式参差、领字、虚词密度、语汇、章法）
   输出 {genre, conf, alt, tune, why, shape}。
   自知之明：诗与杂言歌行、词与自度曲，古人亦须凭调名辨，故必附置信与次选，
   并把「题材」手动指定放在撰页第一位 —— 不假称必准。
   定格表取常见正体之简化参照（一句 = 一逗；| = 片界），非考据全帙。
   ══════════════════════════════ */
PM.Genre = (function(){

/* 词牌定格：逗号 = 通行刻本的一句（一逗）；'|' = 片界。
   本表逐条以名篇正文量得（见 .tmp/probe-tune2.mjs），非凭记忆写就；
   匹配用「句断累计位」比对（见 cumMatch），容得下今人标点差异。
   未亲验之牌（桂枝香／望海潮／扬州慢等）不录 —— 宁缺毋滥，误收比漏收更坏。 */
const TUNE={
  '忆江南':'3,5,7,7,5', '渔歌子':'7,7,3,3,7', '捣练子':'3,3,7,7,7',
  /* 齐言牌（浣溪沙／生查子／玉楼春）与齐言诗同形，只据片数句数取词，置信必压低 */
  '浣溪沙':'7,7,7 | 7,7,7', '菩萨蛮':'7,7,5,5 | 5,5,5,5', '生查子':'5,5,5,5 | 5,5,5,5',
  '如梦令':'6,6,5,6,2,2,6', '长相思':'3,3,7,5 | 3,3,7,5',
  '卜算子':'5,5,7,5 | 5,5,7,5', '减字木兰花':'4,7,4,7 | 4,7,4,7',
  '西江月':'6,6,7,6 | 6,6,7,6', '鹧鸪天':'7,7,7,7 | 3,3,7,7,7',
  '临江仙':'7,6,7,5,5 | 7,6,7,5,5', '定风波':'7,7,7,2,7 | 7,2,7,7,2,7',
  '蝶恋花':'7,4,5,7,7 | 7,4,5,7,7', '渔家傲':'7,7,7,3,7 | 7,7,7,3,7',
  '破阵子':'6,6,7,7,5 | 6,6,7,7,5', '青玉案':'7,3,3,7,4,4,5 | 7,7,7,4,4,5',
  '鹊桥仙':'4,4,6,7,7 | 4,4,6,7,7', '玉楼春':'7,7,7,7 | 7,7,7,7', '踏莎行':'4,4,7,7,7 | 4,4,7,7,7',
  '浪淘沙':'5,4,7,7,4 | 5,4,7,7,4',
  '满江红':'4,3,4,3,4,4,7,7,3,5,3 | 3,3,3,3,5,4,7,7,3,5,3',
  '念奴娇':'4,3,6,4,3,6,4,4,5,4,6 | 6,5,4,4,3,6,4,5,4,4,6',
  '水调歌头':'5,5,6,5,6,6,5,5,5 | 3,3,3,4,7,6,6,5,5,5',
  '永遇乐':'4,4,4,4,4,5,4,4,6,3,4,6 | 4,4,6,4,4,5,4,4,6,3,4,4',
  '雨霖铃':'4,4,4,6,3,4,6,5,3,4,7 | 7,3,5,6,3,4,4,8,3,4,5',
  '八声甘州':'8,5,5,4,4,6,5,5,4,6,5,4 | 5,5,3,4,3,5,3,4,4',
  '声声慢':'4,4,6,6,4,6,3,4,3,3,6 | 6,3,6,4,6,6,3,4,3,7',
  '沁园春':'4,4,4,5,4,4,4,4,4,7,3,5,4 | 6,8,5,4,4,4,4,4,7,3,5,4'
};
/* 曲牌定格（小令）。曲有衬字，字数出入本大，故定格于曲只算弱证，
   仍以题面宫调、口吻语汇为主 —— 未量之牌一律不录。 */
const QUTUNE={
  '天净沙':'6,6,6,4,6', '山坡羊':'4,4,7,3,3,7,8,1,3,1,3',
  '四块玉':'3,3,7,7,3,3,3', '落梅风':'3,3,7,7,7', '寿阳曲':'3,3,7,8,7'
};
const QUPAI=Object.keys(QUTUNE).concat(['醉太平','普天乐','满庭芳','快活三','骂玉郎','楚江秋','一枝花','梁州第七','煞尾','马嵬坡','雁儿落','得胜令','水仙子','殿前欢','清江引','得胜乐','朝天子','红绣鞋','凭栏人','拨不断','沉醉东风','庆东原','骂玉郎过感皇恩采茶歌']);
/* 现代语汇（只取文言罕遇者，免误伤古作） */
const MODERN_FN=/电话|手机|电脑|微信|短信|邮件|地铁|汽车|火车|电影|照片|沙发|台灯|窗户|公司|同事|同学|老板|工资|工作|因为|所以|但是|已经|就是|还是|觉得|希望|决定|失眠|路灯|一个人|朋友圈|机票|医院|病房|房租|简历|会议|报告|超市|商场|键盘|屏幕/;
/* 曲家口吻（剔去「出的／生的」等与白话同形者，免误伤语体文） */
const QU_MARK=/也么哥|也波哥|则个|俺每|俺只|俺|咱家|咱|你须|兀的不|兀的|甚的是|甚么|甚的|甚的么|哪里|那答儿|端的|葫芦提|眼巴巴|赤紧的|索是|畅好|到晚来|投至|早则是|我可也|可怎生|怎生是|直恁|恁地|恁般|只落得|争奈|须不是|哎也|哎|也波|也么|糊突|错勘|怕硬欺软|顺水推船|官船|唢呐|军听了|民听了|则他|他每|我每/i;
const FU_TAIL=/乱曰|乱辞|系曰|歌曰|倡曰|赋曰|遂为(?:之)?赋|乃为(?:之)?赋|其辞曰|其诗曰|其铭曰/;
const FU_TURN=/^\s*(?:于是|于是乎|已而|既而|少焉|俄而|方其|当是时|若夫|至若|尔乃|嗟乎|客曰|苏子|余乃|予乃)/m;
/* 词家一字逗 */
const LINGZI=['正','但','更','况','望','念','看','叹','奈','怕','纵','便','任','乍','渐','恰','早','喜','恐','料','问','道','记','忆','对','待','总','莫','且','只','尽','又','想','被','算','有','是','当','须','殊','幸','怅'];

function units(t){
  const raw=String(t).split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const us=[];
  for(const line of raw) for(const u of line.split(/[，。！？；：、\n]/)){ const s=u.trim(); if(s) us.push(s) }
  /* 字数只算汉字：引号括号等不计（今人标点不成字数） */
  return {us, u:us.map(x=>CJK(x)||x.length), stanzas:raw.length, lines:raw};
}
function stats(a){
  const n=a.length, mu=n? a.reduce((x,y)=>x+y,0)/n : 0;
  const sd=n? Math.sqrt(a.reduce((s,v)=>s+(v-mu)*(v-mu),0)/n) : 0;
  const hist={}; for(const v of a) hist[v]=(hist[v]||0)+1;
  const mode=Object.entries(hist).sort((x,y)=>y[1]-x[1])[0];
  return {n, mu, sd, hist, modeLen:mode?+mode[0]:0, modeRatio:mode?mode[1]/(n||1):0};
}
const c=(t,re)=>{ const m=t.match(new RegExp(re,'g')); return m?m.length:0 }
const nAt=(t,re)=>{ const m=t.match(new RegExp(re,'gm')); return m?m.length:0 }

/* ① 题面：只看首行（短、无句读）——绝不扫正文 */
function titleLine(text){
  const first=String(text).split(/\n/)[0].trim();
  if(!first || first.length>30) return '';
  /* 括注（自注、版本说明）里可有逗号，先去括注再验句读 */
  const bare=first.replace(/[（(][^）)]*[）)]/g,'').replace(/[《》『』「」]/g,'').trim();
  if(!bare || /[。！？；]/.test(bare) || (bare.length>18 && /[，]/.test(bare))) return '';
  return first;
}
function titleHint(text){
  const head=titleLine(text); if(!head) return null;
  const inner=(head.match(/[《『「]([^》』」]{1,18})[》』」]/)||[])[1]||'';
  const scan=head+' '+inner;
  for(const name in TUNE) if(scan.includes(name)) return {g:'词', name, s:68, why:'题面见词牌「'+name+'」'};
  for(const name in QUTUNE) if(scan.includes(name)) return {g:'曲', name, s:68, why:'题面见曲牌「'+name+'」'};
  if(/[《『「]?\S{0,12}(赋|赋并序)[》』」]?$/.test(head)||/赋$/.test(inner)) return {g:'赋', name:'', s:42, why:'题面标赋体'};
  if(/(引|行|吟|歌行|操|弄|词|曲|辞|篇|叹|怨|怀|咏|歌)$|乐府|古风|古体|近体|律诗|律绝|排律|五律|七律|五绝|七绝|竹枝|杨柳枝|浣溪沙?曲/.test(head))
    return {g:'诗', name:'', s:44, why:'题面标诗体（'+(/律|绝/.test(head)?'近体':'古乐府')+'）'};
  if(/[记序跋书论说表疏铭祭碑志传诔赋]$|词集|文集/.test(head)||/[记序跋论说表疏铭碑志]$/.test(inner))
    return {g:'文', name:'', s:46, why:'题面标文类（'+(inner||head).slice(-1)+'）'};
  if(/套数|小令|散曲|杂剧|传奇|院本/.test(head)) return {g:'曲', name:'', s:36, why:'题面标曲体'};
  return null;
}
/* ② 定格匹配 */
function seqsOf(str){ return str.split('|').map(seg=>seg.split(',').map(Number)) }
/* 字数只算汉字：今人标点（逗号、句号、引号）不成字数，混入则每篇虚增一成半 */
const CJK=t=>((String(t).match(/[㐀-䶿一-鿿豈-頻]/g)||[]).length);
/* 累计断句位：以「第几字处断」为指纹。
   词牌以总字数为最坚之证（蝶恋花六十、水调歌头九十五…皆定数），
   断句位次之（容得下今人标点分合之异），片数又次之。 */
const cumOf=arr=>{ const o=[]; let s=0; for(const v of arr){ s+=v; o.push(s) } return o };
function cumScore(ref, act, tol){
  let hit=0;
  for(const p of ref){ if(act.some(q=>Math.abs(q-p)<=tol)) hit++; }
  return ref.length? hit/ref.length : 0;
}
function bestTune(tables, u, stanzas, chars){
  let best=null;
  const uniformA = u.length>1 && u.every(v=>v===u[0]);
  for(const tb of tables) for(const name in tb){
    const seq=seqsOf(tb[name]), flat=seq.flat(), tchars=flat.reduce((a,b)=>a+b,0);
    const uniformT = flat.every(v=>v===flat[0]);
    /* 齐言之体不配长短句之牌（五古八句 ≠ 菩萨蛮），反之亦然 —— 形似而实非 */
    if(uniformA !== uniformT) continue;
    /* 齐言牌与齐言诗同形：片数不合则只算疑似（七律之与浣溪沙，古人亦须凭调名辨） */
    const weak = uniformT && seq.length!==stanzas;
    const isQu = tb===QUTUNE;
    const dc=Math.abs(tchars-chars)/Math.max(tchars,chars,1);
    /* 词牌字数乃定数，出入只许校勘之微；曲有衬字，故宽 */
    if(dc > (isQu?0.12:0.05)) continue;
    if(!isQu && Math.abs(tchars-chars)>2) continue;   /* 小令字字有定，一二字之差即非此牌 */
    /* 曲虽衬字无定，短篇亦不容多出一半 —— 离骚三十九字不得配四十四字之山坡羊 */
    if(isQu && Math.abs(tchars-chars)>Math.max(3,Math.round(tchars*0.07))) continue;
    const dn=Math.abs(flat.length-u.length)/Math.max(flat.length,u.length,1);
    /* 句数不容多寡：衬字长于句中，不断成另句。曲牌句数差过二成即非此格
       （离骚六句不得配十一句之山坡羊，字数虽偶合，其节全异） */
    if(isQu && Math.abs(flat.length-u.length) > Math.max(1, Math.round(flat.length*0.2))) continue;
    if(!isQu && Math.abs(flat.length-u.length) > 3) continue;
    const ds=Math.abs(seq.length-stanzas)/Math.max(seq.length,stanzas,1);
    const dp=cumScore(cumOf(flat).slice(0,-1), cumOf(u), isQu?2:1);
    /* 断句位须大体吻合：天净沙(6,6,6,4,6,28字)与渔歌子(7,7,3,3,7,27字)字数虽邻，
       断句全左，不可混。山坡羊(44字)与菩萨蛮(44字)同理 —— 数同而节异，非一格也。 */
    if(!isQu && dp<0.74) continue;
    /* 逐句实数之比：累计断句位可容标点分合之异，故须再看逐句是否真的对得上。
       骈散之文句长信手，偶与令词同位（岳阳楼记四十七字之与西江月五十二字，累计位竟多巧合），
       逐句全左者不得言定格。 */
    let eq=0; const cmp=Math.min(flat.length,u.length);
    for(let i=0;i<cmp;i++) if(flat[i]===u[i]) eq++;
    const dpX = cmp? eq/cmp : 0;
    if(!isQu && dpX<0.34) continue;
    if(!isQu && dpX<0.55 && u.length<20) continue;   /* 短篇非逐句合者，不配言定格 */
    const s=Math.max(0, 1-(dc*(isQu?0.34:0.52) + dn*(isQu?0.06:0.12)
                          + ds*0.10 + (1-dp)*(isQu?0.12:0.26)));
    /* 曲无定数而词有定数：形同者让词（捣练子与落梅风同形，终须凭调名辨） */
    const sc = (weak? s*0.5 : s) * (isQu?0.90:1);
    if(!best || sc>best.s) best={name, s:sc, raw:s, dp, dc, weak, flat};
  }
  return best;
}
/* ③ 形态评分 */
function shapeScore(text, st, S){
  const sc={诗:0,词:0,曲:0,赋:0,文:0,语体文:0}, why=[];
  const chars=text.replace(/\s/g,'').length, per=100/Math.max(chars,1);
  const {n, mu, sd, hist, modeLen, modeRatio}=S;
  const dash=(hist[2]||0)+(hist[3]||0);
  const shortRatio=dash/(n||1);
  /* 骈偶：四六对 / 一二四句同尾（骈文与赋同属骈俪之文 → 文、赋并扶，不偏赋） */
  let para=0; const U=st.u;
  for(let i=0;i+1<U.length;i++){
    const A=U[i],B=U[i+1];
    if((A===4&&B===4&&U[i+2]===6&&U[i+3]===6)||(A===6&&B===6&&U[i+2]===4&&U[i+3]===4)) para++;
  }
  for(let i=0;i+3<U.length;i++){ const A=st.us[i],B=st.us[i+1],D=st.us[i+3];
    if(A.length===B.length&&A.length>=4&&A.slice(-1)===B.slice(-1)&&A.slice(-1)!==D.slice(-1)) para++; }
  const pr=para*per;
  /* 文言虚词密度（一切白话判定的刹车） */
  const zhi=(c(text,'之')+c(text,'乎')+c(text,'也')+c(text,'而')+c(text,'焉')+c(text,'矣')+c(text,'盖')+c(text,'夫')
            +c(text,'其')+c(text,'则')+c(text,'者'))*per;
  /* ── 语体文 ── */
  const ded=c(text,'的')+c(text,'了')+c(text,'吗')+c(text,'呢')+c(text,'啊')+c(text,'吧');
  const pron=c(text,'[我你她它们]');
  const mods=(text.match(new RegExp(MODERN_FN.source,'g'))||[]).length;
  const bwN=(ded*1.7+pron*0.8+mods*2.6)*per;
  const veto=Math.min(zhi*3.4,34) + (modeRatio>=0.9 && modeLen>=4 && modeLen<=7 ? 20 : 0);
  /* 「的了你」三字白话亦多、元曲亦多，不足以独断 —— 须兼有今事物名，或句读修长（文气是散的不是唱的） */
  const baihuaReady = mu>=7.5 || mods>0;
  if(bwN-veto>7 && baihuaReady){ sc.语体文+=48; why.push('语汇全属今言（今语密度 '+bwN.toFixed(1)+'/百字，文言虚词仅 '+zhi.toFixed(1)+'）') }
  else if(bwN-veto>7){ sc.语体文+=18; why.push('语语白话而句读促促，似曲之白而非文之白') }
  else if(bwN-veto>3.4){ sc.语体文+=baihuaReady?22:10; sc.文+=4 }
  if(mu>=9 && modeRatio<0.34 && (n/Math.max(chars,1))*100<2.7 && zhi<4){ sc.语体文+=16; why.push('句读修长散漫，非韵文之节') }
  /* ── 赋 ── */
  const xi=c(text,'兮');
  const fuMark = xi>=2 || FU_TAIL.test(text) || /客有|对曰|对云|主人答|答客问|客难|苏子|客曰/.test(text);
  if(xi>=2){ sc.赋+=30+Math.min(xi,12); why.push('兮字 '+xi+' 见（骚赋之筋）') }
  if(FU_TAIL.test(text)){ sc.赋+=26; why.push('有乱辞／系辞（赋章收束之法）') }
  if(FU_TURN.test(text)&&zhi>3){ sc.赋+=14; why.push('赋体转语（于是／少焉／客曰之属）') }
  if(zhi>5.0 && sd>1.3 && mu>=4 && mu<=9){
    /* 虚词流转是赋与文所同有：有赋之专证（兮／乱／主客问答）方归于赋，
       无专证而但有骈偶排比者，书札论说之文也（报任安书即此），归于文。 */
    if(fuMark){ sc.赋+=16; sc.文+=4 }
    else { sc.文+=18; sc.赋+=5 }
  }
  if(c(text,'，')*per>9 && c(text,'；')>=2 && zhi>3 && mu<=8){ sc.赋+=8 }
  if(/对曰|对云|客有|客感|主人答|答客问/.test(text)&&zhi>3){ sc.赋+=10 }
  if(pr>1.6){ sc.文+=12+Math.min(pr,8)*1.5; sc.赋+=10+Math.min(pr,8)*1.2;
    if(pr>2.6) why.push('骈偶之迹 '+para+' 组（四六对／同尾隔句对）') }
  if(zhi>6.0 && mu>=5.5 && modeRatio<0.62 && sd>=1.0){ sc.文+=14; why.push('虚词盛而句式散行（文而非韵）') }
  /* ── 文（古文／骈文）── */
  const semi=c(text,'；');
  if(semi>=3 && sd>=1.9 && mu>=6){ sc.文+=20; why.push('分号成组、修短不一（古文之章段）') }
  /* 散行度：长章而无齐言、无定格、句末不撞韵 —— 文之骨（赋为韵文，句末多同韵） */
  const tails=st.us.map(u=>u.slice(-1)), tailDup=1-new Set(tails).size/Math.max(tails.length,1);
  if(n>=11 && modeRatio<0.56 && sd>=1.35 && xi<2 && !FU_TAIL.test(text)){
    sc.文+=18; why.push('句式参差、无齐言之节（古文之散行）') }
  if(n>=10 && tailDup<=0.10 && mu>=5.5){ sc.文+=8; sc.赋-=4 }
  if(/^[^，。\n]{0,12}年[^，。\n]{0,4}[，、]/m.test(text)){ sc.文+=12; why.push('纪年叙事起笔（记体之常）') }
  if((text.match(/者[，、]/g)||[]).length>=2 && /也[。；]/.test(text)){ sc.文+=8 }
  if(/盖|夫|然则|是故|故曰|而况|且夫|虽然|然则/.test(text) && mu>=7 && modeRatio<0.5){ sc.文+=14 }
  if(zhi>4 && mu>=7 && modeRatio<0.45){ sc.文+=14; why.push('虚词盛而句式散行（文而非韵）') }
  if(zhi>3 && /年|月|曰|云|谓|故|以|为/.test(text.slice(0,12)) && n/Math.max(chars,1)*100>1.6 && modeLen>=6 && modeRatio<0.5){ sc.文+=8 }
  /* ── 曲 ── */
  const qm=(text.match(new RegExp(QU_MARK.source,'g'))||[]).length;
  if(qm){ sc.曲+=26+Math.min(qm,9)*2.4; why.push('曲家口吻（衬字兜栏甲 '+qm+' 处）') }
  const hasGui=/【[^】]{1,12}】|〔[^〕]{1,12}〕/.test(text);
  if(hasGui){ sc.曲+=34; why.push('见曲牌宫调标记') }
  /* 句末语气词密度：曲之「蒜酪」 */
  const endPart=st.us.filter(u=>/(也|呵|哎|波|么|哩|那|咱|矣|哩)$/.test(u)).length;
  if(endPart>=3 && zhi<8){ sc.曲+=8+Math.min(endPart,7)*2; why.push('句末助词 '+endPart+' 处（曲之口吻）') }
  if(shortRatio>=0.30 && mu<=5 && modeRatio<0.5 && zhi<4){ sc.曲+=8 }
  /* ── 诗 ── */
  let gehang=false;
  if(modeRatio>=0.92 && modeLen>=4 && modeLen<=7){
    sc.诗+=30+Math.round(modeRatio*12); why.push(modeLen+' 言齐言占 '+Math.round(modeRatio*100)+'%（诗之骨干）') }
  else if(modeRatio>=0.78 && (modeLen===4||modeLen===5||modeLen===7)){ sc.诗+=16 }
  if(modeLen===4 && modeRatio>0.72){ sc.诗+=10; why.push('四言为体（雅颂乐府之遗）') }
  let pair=0; const L=st.u;
  for(let i=0;i+1<L.length;i+=2) if(L[i]===L[i+1]&&L[i]>=5) pair++;
  if(pair>=2 && modeRatio>=0.74){ sc.诗+=12; why.push('等句成偶 '+pair+' 组（对仗之迹）') }
  /* 杂言歌行：七言为骨 + 三言逗 + 复沓叫啸 */
  if(modeLen===7 && modeRatio>=0.58 && dash>=3){
    const dup=st.lines.some(l=>/^(\S{2,7})[，。！？；、]\1/.test(l)||/(.{3,6})[，。！？；]\1/.test(l));
    const call=/^君不见|行路难|将进酒|归去来|蜀道难|琵琶行|长恨歌|茅屋为|兵车行|丽人行|走马川|白雪歌|轮台歌/.test(text.slice(0,60));
    if(dup||call){ gehang=true; sc.诗+=34; why.push('杂言歌行（复沓叫啸，古诗之变）') }
    else { sc.词+=8 }
  }
  /* ── 词（调式长短 + 领字 + 双片）── */
  let ling=0; for(const z of LINGZI) for(const u of st.us) if(u.length>=5 && u[0]===z) ling++;
  /* 长短句只算半个证据：无调名／无定格／无领字／无双片者，不能仅以此定词 */
  const ciCore=(ling>=3)||(st.stanzas===2);
  const w=ciCore?1:0.45;
  if(dash>=2 && modeLen>=6 && sd>=0.9 && modeRatio<=0.80){ sc.词+=15*w; if(ciCore) why.push('长句为干而间以短逗（词之顿挫）') }
  if(dash>=2 && modeLen<=5 && sd>=0.7 && modeRatio<=0.80 && mu>=4){ sc.词+=11*w }
  if(ling>=3){ sc.词+=Math.min(ling,7)*1.7; why.push('一字逗领起 '+ling+' 处（词家领字）') }
  if(st.stanzas===2 && sd>=0.6 && modeLen>=4){ sc.词+=8 }
  if(st.stanzas<=1 && n>=12 && mu>=6){ sc.词-=12 }   /* 单片长章多非小令 */
  if(gehang) sc.词-=16;                    /* 复沓叫啸非词家法 */
  if(st.stanzas>=3 && st.stanzas<=4 && modeRatio>=0.9){ sc.诗+=6 }
  /* 赋文之争：赋为韵文而有专证（兮／乱曰／主客问答），文无此而但有散行。
     两者胶着时，有专证者胜 —— 文赋（赤壁、阿房）貌散而实赋，古人亦凭问答乱辞辨之。*/
  if(fuMark && sc.赋>6 && sc.文>0 && sc.文-sc.赋<=14){ sc.赋+=12; if(sc.赋>sc.文) why.push('主客问答／乱辞之证，从赋不从文') }
  return {sc, why, gehang, qm, hasGui, zhi:+zhi.toFixed(1)};
}

function classify(text){
  text=String(text||'').trim();
  if(!text) return {genre:'文',conf:0,alt:[],tune:'',why:[],shape:{}};
  /* 题面行不参与定格与句式统计（否则「蝶恋花·阅微」会被当作一句，句字数序列全体错位） */
  const tl=titleLine(text);
  const body = tl && tl.length<=18 ? text.slice(text.indexOf(tl)+tl.length).trim() : text;
  const work = body.length>=12 ? body : text;
  const st=units(work), S=stats(st.u);
  const chars=CJK(work);
  const sc={诗:0,词:0,曲:0,赋:0,文:0,语体文:0}, why=[];
  /* ① 题面 */
  const th=titleHint(text);
  if(th){ sc[th.g]+=th.s; why.push(th.why) }
  /* ② 定格 */
  const tw=bestTune([TUNE], st.u, st.stanzas, chars);
  const qw=bestTune([QUTUNE], st.u, st.stanzas, chars);
  const tuneHit = tw && tw.s>=0.80, quHit = qw && qw.s>=0.80;
  /* 两表皆命中（小令与令词同形者众：落梅风即捣练子，寿阳曲类忆江南）：
     此时形不足证，须兼有曲家口吻或宫调标记方敢言曲；词牌本无伦比者（天净沙），形即确证。 */
  const twin = tuneHit && quHit;
  const qVoice = (text.match(new RegExp(QU_MARK.source,'g'))||[]).length>0
                 || /【[^】]{1,12}】|〔[^〕]{1,12}〕/.test(text);
  let winQu = quHit && (!tuneHit || qw.s > tw.s + 0.02) && !(twin && !qVoice);
  if(tuneHit && !winQu){ sc.词 += tw.weak? 20 : 30+Math.round((tw.s-0.80)*60);
    why.push('总字句与词牌「'+tw.name+'」定格相合（'+Math.round(tw.s*100)+'%'+(tw.weak?'，然齐言之牌，或即齐言之诗':'')+'）') }
  else if(tw && tw.s>=0.62){ sc.词+=8 }
  if(winQu){ sc.曲 += qw.weak? 12 : 24+Math.round((qw.s-0.80)*60);
    why.push('总字句与曲牌「'+qw.name+'」定格相合（'+Math.round(qw.s*100)+'%）') }
  else if(qw && qw.s>=0.62){ sc.曲+=6;
    if(twin && !qVoice) why.push('形兼词曲（词近'+tw.name+'、曲近'+qw.name+'），无曲家口吻，断为词') }
  /* ③ 形态 */
  const sh=shapeScore(text,st,S);
  for(const k in sh.sc) sc[k]+=sh.sc[k];
  why.push.apply(why, sh.why);
  /* 归一与置信 */
  const alt=Object.entries(sc).sort((a,b)=>b[1]-a[1]);
  const top=alt[0], snd=alt[1]||['',0];
  const margin=top[1]-snd[1];
  let conf=Math.round(Math.min(96, 30 + (margin/Math.max(top[1],1))*42 + Math.min(top[1],50)/50*24));
  if(th && th.g===top[0]) conf=Math.max(conf,90);
  if(tuneHit && top[0]==='词') conf=Math.max(conf,90);
  if(quHit && top[0]==='曲') conf=Math.max(conf,90);
  if(top[1]<12) conf=Math.min(conf,56);
  if(margin<6) conf=Math.min(conf,62);
  let tune = top[0]==='词' && tuneHit ? tw.name : (top[0]==='曲' && quHit ? qw.name : '');
  /* 齐言之牌与齐言之诗本同形（浣溪沙即六言七字、玉楼春即七言八句）：
     断为诗而仍举其牌，二者并存 —— 古人亦只凭调名辨之，不可强断。 */
  if(!tune && top[0]==='诗' && tw && tw.s>=0.80){ tune=tw.name;
    why.push('句字全与词牌「'+tw.name+'」同，然此形即是齐言之诗，未知孰是，两存之') }
  return { genre:top[0], conf:Math.max(18,conf), score:Math.round(top[1]),
    alt:alt.slice(0,3).map(e=>({g:e[0], score:Math.round(e[1])})),
    scores:Object.fromEntries(alt.map(e=>[e[0],Math.round(e[1]*10)/10])),
    tune, why:why.slice(0,6),
    shape:{ modeLen:S.modeLen, modeRatio:+S.modeRatio.toFixed(2), sd:+S.sd.toFixed(2),
      avg:+S.mu.toFixed(1), units:S.n, stanzas:st.stanzas, chars, zhi:sh.zhi,
      seq: st.u.slice(0,120).join(',') } };
}
const G2K={诗:'shi',词:'ci',曲:'qu',赋:'fu',文:'wen',语体文:'baihua'};
const K2G={shi:'诗',ci:'词',qu:'曲',fu:'赋',wen:'文',baihua:'语体文'};
return { classify, TUNE, QUTUNE, G2K, K2G, units, stats, titleLine };
})();
