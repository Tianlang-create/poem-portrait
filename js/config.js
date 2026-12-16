/* ══════════ 诗镜 · config.js · 设置 / 档案 / 古帖 ══════════ */
window.PM = window.PM || {};

/* ── 服务预设（均为 OpenAI 兼容 /chat/completions） ── */
PM.PRESETS = [
  { id:'custom',    name:'自填 / 其它兼容端点', baseUrl:'', model:'' },
  { id:'deepseek',  name:'DeepSeek',            baseUrl:'https://api.deepseek.com/v1',      model:'deepseek-chat' },
  { id:'moonshot',  name:'Kimi · 月之暗面',      baseUrl:'https://api.moonshot.cn/v1',       model:'kimi-k2-0905-preview' },
  { id:'zhipu',     name:'智谱 GLM',            baseUrl:'https://open.bigmodel.cn/api/paas/v4', model:'glm-4-plus' },
  { id:'qwen',      name:'通义千问（百炼）',      baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1', model:'qwen-plus' },
  { id:'doubao',    name:'豆包（火山方舟）',      baseUrl:'https://ark.cn-beijing.volces.com/api/v3', model:'（填接入点 ID）' },
  { id:'openai',    name:'OpenAI',              baseUrl:'https://api.openai.com/v1',        model:'gpt-4o' },
  { id:'anthropic', name:'Anthropic（兼容层）',   baseUrl:'https://api.anthropic.com/v1',     model:'claude-sonnet-4-20250514' },
  { id:'gemini',    name:'Google Gemini',       baseUrl:'https://generativelanguage.googleapis.com/v1beta/openai', model:'gemini-2.5-flash' },
  { id:'openrouter',name:'OpenRouter',          baseUrl:'https://openrouter.ai/api/v1',     model:'deepseek/deepseek-chat' },
  { id:'ollama',    name:'Ollama（本机）',       baseUrl:'http://127.0.0.1:11434/v1',        model:'qwen2.5:14b' },
  { id:'lmstudio',  name:'LM Studio（本机）',    baseUrl:'http://127.0.0.1:1234/v1',         model:'local-model' }
];

PM.DEFAULTS = {
  preset:'deepseek', baseUrl:'https://api.deepseek.com/v1', apiKey:'', model:'deepseek-chat',
  temperature:0.8, maxTokens:16000, timeoutS:180, jsonMode:false, useProxy:true,
  imageBaseUrl:'', imageApiKey:'', imageModel:''
};
PM.LS_CFG='pm.config.v1'; PM.LS_ARCHIVE='pm.archive.v1';

PM.cfg = { ...PM.DEFAULTS };
PM.loadConfig = function(){
  try{ const raw = localStorage.getItem(PM.LS_CFG); if(raw) PM.cfg = { ...PM.DEFAULTS, ...JSON.parse(raw) }; }catch(e){}
  /* 老存档 Max Tokens 偏低是出卷截断主因之一：低于 12000 一律抬到 16000 */
  if(!PM.cfg.maxTokens || Number(PM.cfg.maxTokens)<12000) PM.cfg.maxTokens = 16000;
  return PM.cfg;
};
PM.saveConfig = function(patch){
  Object.assign(PM.cfg, patch||{});
  try{ localStorage.setItem(PM.LS_CFG, JSON.stringify(PM.cfg)); }catch(e){}
  return PM.cfg;
};
PM.hasLLM = function(){ return !!(PM.cfg.baseUrl && PM.cfg.apiKey); };

/* ── 档案 ── */
PM.archive = {
  list(){ try{ const a=JSON.parse(localStorage.getItem(PM.LS_ARCHIVE)||'[]');
      return Array.isArray(a)? a : []; }catch(e){ return []; } },
  /* 存一条精简摘要 + 复原所需的完整 profile（键名与 renderArchive 的读法对齐） */
  save(profile, text){
    const a=this.list();
    const t=String(text||profile._text||'');
    const rec={
      ts: Date.now(),
      title: profile.title||{},
      verdict: profile.verdict||{},
      score: profile.verdict&&profile.verdict.score!=null ? profile.verdict.score : (profile.score!=null?profile.score:''),
      engine: (profile.meta&&profile.meta.engine)==='llm' ? ('大模型 '+((profile.meta&&profile.meta.model)||'')) : '内置引擎',
      genre: (profile.meta&&profile.meta.genre)||'',
      chars: t.length,
      excerpt: t.slice(0,200),
      profile: profile, text: t
    };
    a.unshift(rec);
    while(a.length>40) a.pop();
    try{ localStorage.setItem(PM.LS_ARCHIVE, JSON.stringify(a)); }
    catch(e){ /* 超额：折半再试一次，避免整档丢光 */
      try{ localStorage.setItem(PM.LS_ARCHIVE, JSON.stringify(a.slice(0,12))); }catch(e2){}
      toast('本机存储吃紧，只留下较近的几则。','err'); }
    return a;
  },
  remove(ts){ const a=this.list().filter(r=>r.ts!==ts); localStorage.setItem(PM.LS_ARCHIVE, JSON.stringify(a)); return a; },
  wipe(){ localStorage.removeItem(PM.LS_ARCHIVE); return []; }
};

/* ── 古帖（试镜样例，均为公版古籍） ── */
PM.SAMPLES = [
  { id:'xiangji', title:'蝶恋花 · 拟柳永', tags:'词 · 羁旅绮怀', genre:'ci',
    text:'伫倚危楼风细细，望极春愁，黯黯生天际。草色烟光残照里，无言谁会凭阑意。\n拟把疏狂图一醉，对酒当歌，强乐还无味。衣带渐宽终不悔，为伊消得人憔悴。' },
  { id:'shike', title:'短歌行 · 拟曹操', tags:'乐府 · 志士之慨', genre:'shi',
    text:'对酒当歌，人生几何！譬如朝露，去日苦多。慨当以慷，忧思难忘。何以解忧？唯有杜康。\n青青子衿，悠悠我心。但为君故，沉吟至今。呦呦鹿鸣，食野之苹。我有嘉宾，鼓瑟吹笙。\n明明如月，何时可掇？忧从中来，不可断绝。越陌度阡，枉用相存。契阔谈讌，心念旧恩。\n月明星稀，乌鹊南飞。绕树三匝，何枝可依？山不厌高，海不厌深。周公吐哺，天下归心。' },
  { id:'lingzhu', title:'定风波 · 拟苏轼', tags:'词 · 旷达', genre:'ci',
    text:'莫听穿林打叶声，何妨吟啸且徐行。竹杖芒鞋轻胜马，谁怕？一蓑烟雨任平生。\n料峭春风吹酒醒，微冷，山头斜照却相迎。回首向来萧瑟处，归去，也无风雨也无晴。' },
  { id:'sheng', title:'声声慢 · 拟李清照', tags:'词 · 深愁', genre:'ci',
    text:'寻寻觅觅，冷冷清清，凄凄惨惨戚戚。乍暖还寒时候，最难将息。三杯两盏淡酒，怎敌他、晚来风急！雁过也，正伤心，却是旧时相识。\n满地黄花堆积，憔悴损，如今有谁堪摘？守着窗儿，独自怎生得黑！梧桐更兼细雨，到黄昏、点点滴滴。这次第，怎一个愁字了得！' },
  { id:'yaoye', title:'将进酒 · 拟李白', tags:'歌行 · 豪逸', genre:'shi',
    text:'君不见黄河之水天上来，奔流到海不复回。君不见高堂明镜悲白发，朝如青丝暮成雪。人生得意须尽欢，莫使金樽空对月。天生我材必有用，千金散尽还复来。烹羊宰牛且为乐，会须一饮三百杯。\n岑夫子，丹丘生，将进酒，杯莫停。与君歌一曲，请君为我倾耳听。钟鼓馔玉不足贵，但愿长醉不愿醒。古来圣贤皆寂寞，惟有饮者留其名。陈王昔时宴平乐，斗酒十千恣欢谑。主人何为言少钱，径须沽取对君酌。五花马、千金裘，呼儿将出换美酒，与尔同销万古愁。' },
  { id:'mingyue', title:'明月几时有 · 拟苏轼', tags:'词 · 哲思', genre:'ci',
    text:'明月几时有？把酒问青天。不知天上宫阙，今夕是何年。我欲乘风归去，又恐琼楼玉宇，高处不胜寒。起舞弄清影，何似在人间。\n转朱阁，低绮户，照无眠。不应有恨，何事长向别时圆？人有悲欢离合，月有阴晴圆缺，此事古难全。但愿人长久，千里共婵娟。' },
  { id:'chushi', title:'前赤壁赋（节）· 拟苏轼', tags:'赋 · 水月之辨', genre:'fu',
    text:'壬戌之秋，七月既望，苏子与客泛舟游于赤壁之下。清风徐来，水波不兴。举酒属客，诵明月之诗，歌窈窕之章。少焉，月出于东山之上，徘徊于斗牛之间。白露横江，水光接天。纵一苇之所如，凌万顷之茫然。浩浩乎如冯虚御风，而不知其所止；飘飘乎如遗世独立，羽化而登仙。\n其声呜呜然，如怨如慕，如泣如诉，余音袅袅，不绝如缕。舞幽壑之潜蛟，泣孤舟之嫠妇。\n逝者如斯，而未尝往也；盈虚者如彼，而卒莫消长也。盖将自其变者而观之，则天地曾不能以一瞬；自其不变者而观之，则物与我皆无尽也，而又何羡乎！' },
  { id:'youbao', title:'报任安书（节）· 拟司马迁', tags:'文 · 忍辱著书', genre:'wen',
    text:'古者富贵而名摩灭，不可胜记，唯倜傥非常之人称焉。盖文王拘而演《周易》；仲尼厄而作《春秋》；屈原放逐，乃赋《离骚》；左丘失明，厥有《国语》；孙子膑脚，《兵法》修列；不韦迁蜀，世传《吕览》；韩非囚秦，《说难》《孤愤》；《诗》三百篇，大底圣贤发愤之所为作也。此人皆意有所郁结，不得通其道，故述往事、思来者。' },
  { id:'qiusheng', title:'感怀 · 语体文', tags:'语体文 · 秋夜', genre:'baihua',
    text:'我在异乡的第八个秋天。窗外梧桐又落了一次叶子，我数着，像数那些没能寄出的信。\n白天我是许多人的同事、朋友、可以指望的人；夜里我把自己折叠起来，塞进一盏灯的影子里。母亲在电话里问我吃饭没有，我说吃了。其实桌上只有半瓶冷掉的酒。\n我并不怨什么。人总要在某个年纪，学会替自己的沉默找一个体面的说法。今年我决定叫它「成熟」。' },
  { id:'shanjian', title:'行路难 · 拟李白', tags:'歌行 · 困而弥坚', genre:'shi',
    text:'金樽清酒斗十千，玉盘珍羞直万钱。停杯投箸不能食，拔剑四顾心茫然。欲渡黄河冰塞川，将登太行雪满山。闲来垂钓碧溪上，忽复乘舟梦日边。行路难，行路难，多歧路，今安在？长风破浪会有时，直挂云帆济沧海。' }
];

/* ── 小工具 ── */
function el(tag, attrs, ...kids){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs||{})){
    if(k==='class') n.className=v; else if(k==='html') n.innerHTML=v;
    else if(k.startsWith('on')) n.addEventListener(k.slice(2).toLowerCase(), v);
    else if(v!==null&&v!==undefined) n.setAttribute(k,v);
  }
  for(const kid of kids.flat()){ if(kid==null||kid===false) continue;
    n.append(kid.nodeType?kid:document.createTextNode(String(kid))); }
  return n;
}
function toast(msg, kind){
  const t=el('div',{class:'toast'+(kind==='err'?' err':'')},msg);
  document.getElementById('toasts').append(t);
  setTimeout(()=>{ t.style.transition='.4s'; t.style.opacity='0'; t.style.transform='translateY(8px)'; }, 2600);
  setTimeout(()=>t.remove(), 3100);
}
PM.esc = s => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
