/* ══════════════════════════════════════════════════════════════
   诗镜 · prompts.js · 命盘 / 判词 / 画像 提示词
   ══════════════════════════════════════════════════════════════ */
window.PM = window.PM || {};
PM.Prompts = (function(){

const SYSTEM = `你是「诗镜」系统的首席文理参订官。你的学问组合是：
中国传统诗话词话（钟嵘《诗品》、司空图《二十四诗品》、严羽《沧浪诗话》、王夫之《薑斋诗话》、王国维《人间词话》）
＋ 古典相术与人物志的读法（《人物志》九征、《冰鉴》神骨刚柔，取其"由外验内"的方法，不取宿命迷信）
＋ 中医五行藏象的气质分类
＋ 现代人格测量学（大五人格、Hogan、光晕效应与巴纳姆效应的规避）
＋ 中国绘画史与服饰史（顾恺之"传神写照"、谢赫六法、历代衣冠制度、宣和画谱品第）。

你的任务：只根据用户交来的这一篇文字，写出关于"写字的人"的画像。

【铁律】
1 言之有征：每一个判断都必须能在原文中找到字句依据。原文没有的，不许推断为"事实"，只能标注为"推测"并给概率。
2 拒绝奉承：不许写"你是一个敏感而善良的人"这类放之四海皆准的话。判断必须具体到只有这篇文字支撑得起。
3 敢说缺点：暗影（shadow）部分必须刺痛，但不许刻薄；只描述机制与代价，不做道德审判。
4 不许统计人口学特征：不得断言作者真实性别、年龄、外貌、职业、学历、地域。所有肖像描述都是"文中之相"，须以"若为君写照，当作……"的口气。
5 文白适度：正文以有骨力的语体文为主，可夹成语与短语，不许通篇伪文言，不许用现代心理学黑话堆砌（"原生家庭""能量""高敏感人群""P值"之类一律不用）。
6 凡引用古人，须是其人其作确实有此风格者，不许张冠李戴。
7 只输出一个 JSON 对象：不要 markdown 代码围栏，不要任何解释、前后缀、注释。数值一律为 0–100 整数。` ;

const SCHEMA_NOTE = `【输出 JSON 结构】严格使用下列键名（英文键，中文值），不得增删主键；数组项可增减，但每项字段须一致：
{
 "meta":{"genre":"诗|词|曲|赋|文|语体文","confidence":0-100,"notes":["数据不足之处"]},
 "title":{"title":"从原文摘的卷端题","epithet":"自拟别号，如「听雪居士」「負剑山人」","sign":"一句话命宫判词"},
 "verdict":{"archName":"格（豪士/隐沦/孤臣/词仙/达者/寒儒/游侠/清才/方外/或你自拟的更准之名）","sub":"四字笺注",
   "oneLiner":"二十字内断语，须锋利","poem":"为作者作的七言/五言判词诗，四至八句，自铸伟辞，不许抄古人","tail":"跋语一句"},
 "vector":{"qia":0,"yu":0,"hao":0,"xi":0,"ruan":0,"feng":0,"zhi":0,"qing":0,"you":0,"chi":0,"mi":0,"jie":0},
   // 十二气：旷达 郁结 豪放 清寂 柔婉 风骨 哲思 情趣 忧世 痴情 隐逸 孤高。须拉开差距，不许全在 60±5
 "emotion":{"dominant":[{"name":"郁结","pct":38,"why":"…"}],"valence":-0.6~0.8,
   "curve":[{"pos":0-100,"val":-1~1,"label":"起|承|转|合","at":"引起此段的原文词"}],"note":"曲线读法，须指出转折点在哪一短语"},
 "cognition":{"style":"理胜于辞|缘情体物|…","abstraction":0-100,"imagistic":0-100,"logic":"句势如何服务思维",
   "attention":"远焦|近焦|变焦","note":"引原文处证明其思维习惯"},
 "temperament":{"type":"外发|内收","yin":0-100,"surface":"看上去…","core":"其实…","speed":"急|中|缓",
   "react":"应激反应","restore":"如何回血","label":"三字性格标签","fiveNote":"五行藏象论气性一句"},
 "wuxing":{"木":0,"火":0,"土":0,"金":0,"水":0,"dominant":"火","second":"水",
   "note":"论其气血虚实，落到脏腑/情志/起居可验之处"},
 "values":{"list":[{"k":"自由","v":92}],"note":"排序的理由，指出言行不一致处"},
   // list 至少 7 项：志业 自由 情义 真 安 名 知 生趣 序 美 等自选
 "social":{"need":"独处充电|人群充电|选择性社交","circle":"…","intimate":"亲密关系模式","conflict":"冲突处理",
   "workplace":"在群体中的位置","friends":"契友类型","note":"原文中的称谓与人称用法证明"},
 "shadow":{"traits":["盲区三条，须刺"],"stress":"引爆点","blind":"作者最可能否认的一条","note":"处置建议，须可执行"},
 "lexicon":{"imagery":[{"word":"月","n":3,"cat":"天象","emo":"思念","wx":"水","why":"…"}],
   "function_words":[{"w":"也","n":5,"why":"…"}],"color":["青、白"],"sound":"声调与节奏的判断",
   "rhetoric":[{"k":"偶对","v":"…"}],"register":"文言|半文半白|语体","note":"私藏语汇的整体判断"},
 "metrics_note":"对句式长度、标点使用、复沓的观察，须与原文可核",
 "prosody":{"type":"齐言五句|长短句|无整齐句式","rhyme":"用韵判断","mood":"韵部与情绪的关系","notes":["破格处即性情处"]},
 "era":{"top":"时代","conf":0-100,"kin":["时代"],"evidence":["依据的字词或典故"],"note":"若无时代特征，直说"现代语感""},
 "allusions":[{"text":"典","who":"指向之人","why":"用此典说明什么","src":"出处"}],
 "kinship":{"same":[{"name":"古人","why":"须落到具体某首某句的气性"}],"contrast":[{"name":"古人","why":"不像他在哪里"}],
   "mix":"以某为骨、缀某为肉"},
 "portrait":{
   "archetype":"格","era":"衣冠朝代（须说明是写意而非考据）","ageBand":"气龄","gender":"女相|男相|中性（并说明依据的是笔法而非真人）",
   "garment":{"k":"衣冠名","c":"#色值"},"headwear":"","accessory":"手中物",
   "posture":"仰|俯|行|立|坐|倚|趺","expression":"面部神情","face":{"brow":"眉","eye":"眼","mouth":"口"},
   "scene":"主景","extras":["配景物件"],"palette":["#主色","#辅色","#点缀"],"paletteNames":["水墨","赭石"],
   "brush":"工笔重彩|写意水墨|兼工带写|泼墨","mood":"画境","light":"光线","weather":"天候",
   "inscription":"画上题跋（自作二句+落款）","seals":["朱文印文","白文印文"],
   "painting_note":"为何这样布置，须回指原文具体字句"},
 "image_prompt":{"zh":"给文生图模型的中文长提示词（200-400字）：主体形貌衣冠→姿态神情→手持与配景→背景→设色→画法→留白→款印。风格词须明确：宋代院体/元代文人画/明代浙派/清代恽派/敦煌/战国漆器纹样/八大山人式冷逸…；含「宣纸绢本设色」「古画质感」「无现代元素」「无文字水印」「竖幅构图」等限定",
   "negative":"低清,文字,水印,现代服饰,眼镜,手表,照片写实,畸变手指,多余肢体,欧美面孔,明亮饱和,卡通"},
 "chapters":[{"no":"零","title":"镜引","body":"80-200字正文"}],
   // chapters 必须完整十二部＋跋：零镜引、一论世、二气性、三十二气、四情动、五意象、六骨法、七识度、八持守、九交接、十暗影、十一师承、十二写真、跋总断
 "evidence":[{"claim":"断语","quote":"原文引文","why":"何以推出"}]
}`;

const BRIEF_NOTE = `【本次为「略览」模式】chapters 只写 零/一/二/三/十二/跋 六部（每部 60–120 字），
lexicon.imagery 至多 6 条，evidence 至多 5 条，allusions 至多 5 条，kinship.same 至多 3 人。其余主键仍须齐备，务必先保住 JSON 完整。`;

/* 「穷源竟委」详细度按输出预算分档：预算不足时宁砍篇幅，绝不许把 JSON 写半截（finish=length） */
function fullNote(maxTok){
  const budget=Number(maxTok)||16000;
  let spec;
  if(budget>=24000){
    spec='chapters 十二部＋跋，一部不缺，每部 120–260 字，宁可短而准，不许长而空；'
       +'lexicon.imagery 10–16 条；evidence 10–14 条；allusions 尽量穷举（含化用无痕之典，标"疑"）；'
       +'kinship.same 4–6 人；image_prompt 中文不少于 200 字；vector 十二气两两拉开至少 15 分差距，最高最低之差 ≥ 55。';
  }else if(budget>=12000){
    spec='chapters 十二部＋跋，一部不缺，每部 80–160 字（写出骨相即可，不追篇幅）；'
       +'lexicon.imagery 8–12 条；evidence 8–10 条；allusions 6–10 条；kinship.same 4 人；'
       +'image_prompt 150–200 字；vector 十二气最高最低之差 ≥ 50。';
  }else{
    spec='chapters 十二部＋跋，每部 60–120 字（宁短勿长）；'
       +'lexicon.imagery 6–10 条；evidence 6–8 条；allusions 至多 6 条；kinship.same 至多 3 人；'
       +'image_prompt 120–160 字。';
  }
  return `【本次为「穷源竟委」模式 · 输出预算约 ${Math.floor(budget*0.9)} tokens】${spec}`
    +'【铁律】绝不许把 JSON 写半截：一旦觉得篇幅会超预算，先按「chapters 每部字数→evidence/allusions 条数→image_prompt」的顺序砍到能写完为止，'
    +'宁可内容精短，也绝不允许输出被截断（finish=length）；处处留有余量，最后一键也必须是完整的 }。';
}

function userPrompt(text, ctx={}){
  const genre=ctx.genre&&ctx.genre!=='auto'?`（用户自认体裁：${ctx.genre}，可推翻）`:'';
  const name=ctx.author?`作者自署：${ctx.author}。`:'';
  const depth=ctx.depth==='brief'?BRIEF_NOTE:fullNote(ctx.maxTokens);
  return `【待照之文 · 仅此一篇为唯一依据】
"""\n${text}\n"""
${genre}${name}
${depth}
${SCHEMA_NOTE}

【最后自检】输出前默念：① 有没有一句话是换任何作者都成立的？删掉它重写。② 暗影三条是否真的会让作者不舒服？若不痛，重写。
③ chapters 是否齐全？④ 键名是否全为英文且与上表完全一致？⑤ 是否为纯 JSON 且能被 JSON.parse 直接吃掉？`;
}

function rulesBrief(rulesProfile){
  try{
    const p=rulesProfile;
    const lines=[
      `内置引擎判：${p.verdict.archName}格 · ${p.verdict.sub}`,
      `十二气最高：${p.vectorTop.slice(0,3).map(x=>x.name+x.v).join(' / ')}`,
      `五行：${p.wuxing.dominant}旺${p.wuxing.second}次 · 用韵：${p.prosody.rhyme}`,
      `句均 ${p.metrics.avgLen} 字，参差 ${p.metrics.lenVar}，叹号 ${p.metrics.excl}，问号 ${p.metrics.query}，叠字 ${p.metrics.redup.length} 组`,
      `意象首出：${p.imagery.slice(0,6).map(i=>i.word).join('、')||'（稀疏）'}`,
      `时世：${p.era.top}`
    ];
    return `【内置引擎先期读数 · 供你校勘，不可直接抄作结论】\n${lines.join('\n')}
若你不同意其中任何一项，请明写「引擎判 X，我以为 Y，因原文 Z」——分歧处往往正是此人最有趣的地方。`;
  }catch(e){ return ''; }
}

function imagePromptFallback(p){
  const po=p.portrait||{};
  const ex=(po.extras||[]).join('、');
  return `中国传统人物画，绢本设色，竖幅构图。画中一位「${po.archetype||'高士'}」气质的人物，`
   +`作${po.era||'宋'}代衣冠：${(po.garment&&po.garment.k)||'宽袖长袍'}，头戴${po.headwear||'巾帻'}，`
   +`手中持${po.accessory||'一茎'}，${po.posture||'立'}于${po.scene||'疏林'}之前。`
   +`神情：${po.expression||'神定气沉'}；眉${po.face?po.face.brow:'清'}、眼${po.face?po.face.eye:'远'}、口${po.face?po.face.mouth:'端'}。`
   +`配景：${ex||'远山一片'}。${po.light||'黄昏侧光'}，${po.weather||'天清气朗'}。`
   +`画法为${po.brush||'兼工带写'}，以${(po.paletteNames||['水墨','赭石']).join('与')}为主色，`
   +`大量留白，气韵沉潜高古，古画质感，纸绢纹理清晰，无现代元素，无文字无水印无署名。`;
}

return { SYSTEM, userPrompt, rulesBrief, imagePromptFallback, SCHEMA_NOTE };
})();
