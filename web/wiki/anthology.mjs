// 面向初访读者的六个分馆。每个专题仍通过 archive 的统一入口生成、索引与反查。
import {esc, cut, GITHUB_REPO} from './static-shell.mjs';
import {actionRows} from './extra.mjs';
import {writeNetwork} from './network.mjs';
import {writeEssays} from './essays.mjs';

export const halls = [
  ['landscape','江湖世界','从一间客栈看山川与生灵','towns architecture roads almanac world atlasbook buildings wildlife sky stone'],
  ['characters','人物春秋','沿人物、门派与作品读故事','lives parallel adaptations scenes people network relations portraits tales novels encounters'],
  ['martial','武学典藏','一招一式，兵器与方书','lineages weapons arts imagery museum medicine blades injury'],
  ['customs','风物人情','市集、称谓与玩家社会','trades prices kitchen society merchant language emotes manners curios'],
  ['past','旧梦考古','旧服遗迹和代码里的世界','primer terminal slang makers jokes community fragments history versions mechanics design relics evidence signs welcome'],
  ['bookshelf','藏书楼','精选文章、原文与数字典藏','volumes gloss allusions essays prose poem numbers library'],
];
export const titles = {
  buildings:'建筑与场景图鉴',wildlife:'江湖生物志',network:'江湖关系图',imagery:'招式里的意象',
  medicine:'医药与毒物大典',language:'江湖语言与称谓',merchant:'戚老板的生意经',manners:'旧服社会档案',
  versions:'版本异文录',mechanics:'程序原理馆',essays:'精选文章',
  portraits:'人物小榜',encounters:'人物支线',sky:'一日与四时',stone:'碑刻与题字',blades:'两把倚天剑',
  injury:'一剑之后',design:'江湖如何运转',signs:'署名索引',welcome:'欢迎画面',poem:'二十四石室',
};
const list=xs=>'<ul>'+xs.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
const sourceText=s=>s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
const region=(d,f)=>d.regions[f.split('/')[2]]?.name||'';
const digits=n=>n.toLocaleString('zh-CN');
const group=(xs,key)=>{
  const m=new Map();
  for(const x of xs){const k=key(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x);}
  return [...m];
};

function language({d,page,entry,row,a,src,read,link,quote}){
  const words=[...read('/data/e2c_dict.o').matchAll(/"([^"]+)":"([^"]+)"/g)].sort((x,y)=>x[1].localeCompare(y[1]));
  page('dictionary','江湖双语词典',words.length+' 条存档映射。英文标识按原样保留，能对应到现有技能的可直接打开。',row('词表来源',src('/data/e2c_dict.o'))+words.map(([,id,t])=>row(esc(id),link('skill',id,t))).join(''));
  const names=Object.entries(d.npcs).filter(([,n])=>n.nick&&!n.rand);
  page('nicknames','人物绰号簿','同一绰号可以有多份脚本，按人物记录逐一列出。',names.map(([f,n])=>row(esc(n.nick),link('npc',f)+' · '+esc(n.title||n.fam?.n||n.id))).join(''));
  const manual=d.help.find(x=>x.k==='channels');
  page('language',titles.language,'同一位出家人，年纪和身份一变，自称与别人对他的敬称就不同。试着把年龄从十七改成十八。',entry('面对面怎么称呼',
    '<div data-salute hidden><label>角色 <select><option>男性</option><option>女性</option></select></label> <label>身份 <select><option>百姓</option><option>佛门</option><option>道门</option><option>侠客</option></select></label> <label>年龄 <input type="number" min="1" max="150" value="17"></label><p><output></output></p><details><summary>查看旧服蔑称（含粗话）</summary><output></output></details></div>'+
    '<p>按默认分支演示。侠客合并 fighter 与 swordsman；自设称谓、特殊天赋可能覆盖结果。保留脚本中「老纳」的写法。</p>'+src('/adm/daemons/rankd.c',470))+
    row(a('dictionary.html','双语词典'),words.length+' 条标识')+row(a('nicknames.html','绰号簿'),names.length+' 份记录')+
    row('师门与名号',a('relations.html','从师父读到同门')+' · '+a('../tool/rank.html','名号阶梯'))+
    entry('泥潭里的话',quote(manual.x.slice(0,450))+src('/help/channels'))+
    entry('动作里的暗号','<p>$N 是发起者姓名，$n 是动作对象。$P 与 $p 会换成人称，$R 和 $r 决定是敬称还是蔑称。</p>'+a('emotes.html','试读不同视角')+' · '+src('/adm/daemons/emoted.c',160)));
}

function scenery({d,page,entry,row,a,link,quote,read,src}){
  const categories=[
    ['inn','天下客栈',/客栈|客店|旅店/],['temple','寺观庵堂',/寺|庙|庵|道观|佛塔|禅房|藏经/],
    ['shop','街市店堂',/馆|当铺|茶楼|酒楼|酒家|店|铺|钱庄|市集/],['court','宫苑衙署',/衙门|皇宫|御|大牢|军营|兵营|监狱|朝房/],
    ['school','山门与演武场',/山门|校场|比武|练武|演武|擂台|密室/],['nature','山水洞天',/山道|溪|潭|林|湖|洞|瀑布|峰|崖|谷/],
    ['travel','桥渡与驿路',/桥|码头|渡|马厩|驿站|港|栈道/],['ghost','冥府与幻境',/冥|鬼门|阴间|天堂|地狱|幻境|梦境/],
  ];
  const cards=categories.map(([slug,t,re])=>{
    const rooms=Object.entries(d.rooms).filter(([f,r])=>re.test(r.s)||(slug==='ghost'&&f.startsWith('/d/death/')));
    page('place-'+slug,t+' · 场景图鉴','收录 '+rooms.length+' 处。按房名归类，文字保留游戏中的说法。可按地域、景物或人物查找。',rooms.map(([f,r])=>{
      const people=r.n.filter(k=>d.npcs[k]&&!d.npcs[k].randAt?.includes(f));
      const goods=[...new Set(people.flatMap(k=>d.npcs[k].sell))];
      return entry(esc(region(d,f))+' · '+link('room',f),quote(r.lg)+(people.length?'<p>人物　'+people.map(k=>link('npc',k)).join('、')+'</p>':'')+
        (goods.length?'<p>货架　'+goods.map(k=>link('item',k)).join('、')+'</p>':'')+src(f+'.c'),r.pageSlug);
    }).join(''));
    return row(a('place-'+slug+'.html',t),rooms.length+' 处 · '+esc([...new Set(rooms.map(([f])=>region(d,f)))].slice(0,5).join('、')));
  });
  page('buildings',titles.buildings,'换一种走法，按场景跨城阅读。同一间房可以进入多个专题。',entry('先在两家客栈落脚',quote(d.rooms['/d/city/kedian'].lg)+link('room','/d/city/kedian')+quote(d.rooms['/d/shaolin/kedian1'].lg)+link('room','/d/shaolin/kedian1'))+cards.join(''));
  const actions=new Map([...read('/adm/daemons/race/beast.c').matchAll(/"(\w+)"\s*:\s*\(\[\s*"action"\s*:\s*"([^"]+)"/g)].map(m=>[m[1],m[2]]));
  const beasts=[];
  for(const [f,n] of Object.entries(d.npcs)){
    const raw=sourceText(read(f+'.c'));
    if(!/set\s*\(\s*"race"\s*,\s*"野兽"|inherit\s+(?:SNAKE|BEAST|HORSE)\s*;/.test(raw)&&!f.startsWith('/clone/beast/'))continue;
    const cat=/蛇|蟒|蝎|蜈蚣|蜘蛛|蜂|蝴蝶|虫|蚕|蛛/.test(n.name)?'蛇虫蛛蝎':/马|骆驼/.test(n.name)?'马与骆驼':/鹰|雀|鹤|雕|鸭|鸦|斑鸠/.test(n.name)?'飞禽':/蟾|蛙|龟|鱼/.test(n.name)?'水泽生灵':'山野走兽';
    const places=[...new Set([...n.at,...n.randAt])];
    const desc=raw.match(/set\("long",\s*@LONG\s*\n([\s\S]*?)\nLONG\b/)?.[1]||n.long;
    const verbs=raw.match(/set\("verbs",\s*\(\{([^}]+)/)?.[1];
    const skills=Object.keys(n.sk).filter(k=>d.skills[k]);
    const drops=Object.entries(d.items).filter(([,i])=>i.drop?.includes(f)||i.carried?.includes(f));
    beasts.push([cat,entry(esc(cat)+' · '+link('npc',f),'<pre class="animal">'+esc(desc||'未记外形')+'</pre>'+
      (places.length?'<p>出没　'+places.map(k=>esc(region(d,k))+' · '+link('room',k)+(n.randAt.includes(k)?'（随机）':'')).join('、')+'</p>':'<p>未列房间，可能由脚本生成。</p>')+
      (verbs?'<p>动作　'+esc(verbs.replace(/"/g,''))+'</p>'+[...verbs.matchAll(/"(\w+)"/g)].map(m=>actions.has(m[1])?quote(actions.get(m[1])):'').join(''):'')+
      (skills.length?'<p>能力　'+skills.map(k=>link('skill',k)).join('、')+'</p>':'')+
      (drops.length?'<p>携带或掉落　'+drops.map(([k])=>link('item',k)).join('、')+'</p>':'')+
      (n.chat||[]).map(quote).join('')+src(f+'.c'),n.pageSlug)]);
  }
  page('wildlife',titles.wildlife,'据种族声明、兽类继承及兽类目录收录 '+beasts.length+' 份脚本。分类依名称整理，未按姓名中的动物字收录人类。',
    row('野兽动作模板',src('/adm/daemons/race/beast.c'))+row('另见',a('case-fish.html','水产渔获')+' · '+a('legend-jindouyun.html','神话里的孙悟空')+' · '+a('novels.html#yitian','白猿与经书'))+
    group(beasts,x=>x[0]).map(([k,items])=>'<h2>'+k+'</h2>'+items.map(x=>x[1]).join('')).join(''));
}

function remedies({d,page,entry,row,link,a,src,quote,read}){
  const ingredients=new Map();
  for(const recipe of d.recipes)for(const [f] of recipe.herbs){
    if(!ingredients.has(f))ingredients.set(f,[]);
    ingredients.get(f).push(recipe.f);
  }
  const disclaimer='仅记录虚构游戏机制。等级、配方和效果都是程序设定，不可用于现实诊疗。';
  page('formulas','方书与药材',disclaimer,
    '<h2>成品查原料</h2>'+d.recipes.map(r=>entry(link('item',r.f),'<p>'+r.herbs.map(([f,n])=>link('item',f)+' × '+n).join('、')+'</p>'+
      '<p>游戏内消耗　内力 '+esc(r.neili)+' · 精 '+esc(r.jing)+'</p>'+src(r.f+'.c'))).join('')+
    '<h2>药材查方书</h2>'+[...ingredients].map(([f,arr])=>row(link('item',f),arr.map(k=>link('item',k)).join('、'))).join(''));
  const effects=d.conditions.list.filter(c=>c.poison||c.group==='drug');
  const roles={apply:'施加',check:'检查',clear:'清除',affect:'影响',config:'设定',dynamic:'动态'};
  page('ailments','毒物与异常状态',disclaimer+' 按脚本行为标明关系。检查过某种状态的物品不一定能解除它。',
    d.poison.items.slice().sort((x,y)=>y.level-x.level).map(x=>row(link('item',x.file.replace(/\.c$/,''),x.label),'游戏毒性等级 '+x.level+' · 持续参数 '+x.duration)).join('')+
    effects.map(c=>entry(esc(c.name)+' · '+esc(c.id),'<p>通用驱散标记　'+(c.dispel?'有':'无')+'</p>'+
      list((d.conditionSources.byId[c.id]||[]).map(x=>esc(x.roles.map(r=>roles[r]||r).join('、'))+'　'+(['skill','item','npc','room'].includes(x.kind)?link(x.kind,x.key,x.label):esc(x.label))+' · '+src(x.rel))))).join(''));
  page('medicine',titles.medicine,disclaimer,row(a('formulas.html','方书与药材'),d.recipes.length+' 份配方 · '+ingredients.size+' 种原料')+
    row(a('ailments.html','毒物与异常状态'),effects.length+' 项药物与毒性记录')+
    entry('发作时的文字',quote(read('/inherit/condition/poison.c').split('\n').filter(t=>t.includes('发作，')).map(t=>t.trim()).join('\n'))+src('/inherit/condition/poison.c',371)+' · '+a('../rule/medicine.html','丹药效果')+' · '+a('../rule/poison.html','施毒与驱散规则'))+
    ['/d/city/npc/ping','/d/mingjiao/npc/hu','/kungfu/class/hu/cheng','/kungfu/class/xiaoyao/xuemuh'].map(f=>entry(link('npc',f),quote(d.npcs[f].long)+src(f+'.c'))).join(''));
}

function images({d,page,entry,row,link,a,read,quote}){
  const moves=Object.entries(d.skills).flatMap(([id,s])=>actionRows(read('/kungfu/skill/'+id+'.c')).filter(x=>x.a).map((x,i)=>({...x,id,i})));
  const render=({id,i,n,a:t})=>entry(a('art-'+d.skills[id].pageSlug+'.html',d.skills[id].name)+' · '+esc(n||'第 '+(i+1)+' 式'),quote(t.replace(/\\n/g,'\n')));
  const themes=[['dragon','龙与蛟',/龙|蛟/],['beast','飞禽走兽',/鹤|鹰|燕|虎|豹|蛇|雁|猿|猴|凤/],['places','山川地名',/泰山|华山|嵩山|衡山|恒山|黄河|长江|昆仑|天山|峨眉|峨嵋|西湖/],['nature','风花雪月',/风|花|雪|月/],['faith','佛道用语',/如来|菩萨|罗汉|佛|达摩|观音|金刚|太极|阴阳|八卦|无极|乾坤/],['verse','诗意与典故线索',/明月|落日|长河|桃花|春风|流水|西施|嫦娥|后羿|荆轲|霸王|昭君|贵妃/]];
  const cards=themes.map(([k,title,re])=>{
    const hits=moves.filter(x=>re.test(x.n+x.a));
    page('motif-'+k,title+' · 招式选读','按招式名或描写中的字面线索选录。保留人物、武器和部位占位符。命中词语不代表已证实典故来源。',hits.map(render).join(''));
    return row(a('motif-'+k+'.html',title),hits.length+' 则，涉及 '+new Set(hits.map(x=>x.id)).size+' 门武功');
  });
  const same=group(moves.filter(x=>x.n),x=>x.n).filter(([,xs])=>new Set(xs.map(x=>x.id)).size>1);
  page('homonyms','同名招式对读','招名相同的两段描写，究竟是同一句话、借用旧名，还是不同写法？',same.map(([name,xs])=>entry(esc(name),xs.map(x=>link('skill',x.id)+quote(x.a)).join(''))).join(''));
  const ordered=moves.slice().sort((x,y)=>x.a.length-y.a.length);
  page('imagery',titles.imagery,'从 '+moves.length+' 则出招文字里按词语选读。各组允许重叠，长短按模板字符数排列。',cards.join('')+
    row(a('homonyms.html','同名招式对读'),same.length+' 组')+
    entry('同一句剑诀如何走过五岳','独孤九剑的第一式只点一招「来鹤清泉」，第二式却一口气串起五个名字。前者写落点，后者用密集的地名让人读出连绵之势。'+a('art-lonely-sword.html','并读原文'))+
    entry('三个开场动作，一双手的写法','<p>降龙十八掌先停在胸前，读者等那一掌推出去。太极拳先画半圈，带人看手臂经过的地方。蛤蟆功一开始就倒过身来，一手撑地，另一只手才是要留意的那只。</p>'+
      ['dragon-strike','taiji-quan','hamagong'].map(id=>link('skill',id)+quote(d.skills[id].st.act[0].a)).join(''))+
    '<h2>短句与长卷</h2>'+[...ordered.slice(0,3),...ordered.slice(-3)].map(render).join(''));
}

function culture({d,page,entry,row,a,quote,src,link,read}){
  const qi='/d/city/npc/qi', shop=d.npcs[qi];
  page('merchant','戚老板的生意经','扬州客店茶房里有位躺尸剑门传人。翻开货单，就知道他的绰号从何而来。',entry(link('npc',qi)+' · '+esc(shop.nick),quote(shop.long)+
    '<p>他自己把讨价还价练到了 '+shop.sk.higgling+' 级。以下比较物件的 value 与商贩单独写入的 vendor_goods，均折成铜；不推算还价后的成交额。</p>'+
    link('room',shop.at[0])+' · '+src(qi+'.c',39))+
    Object.entries(shop.sellPrice).map(([f,cost])=>{
      const item=d.items[f];
      return entry(link('item',f),quote(item.long)+'<p>原值 '+digits(item.value)+' 铜　→　戚老板开价 <b>'+digits(cost)+' 铜</b>，是原值的 '+ +(cost/item.value).toFixed(2)+' 倍。</p>'+src(f+'.c'));
    }).join('')+row('再看寻常物价',a('society.html','一只包子的购买力')));
  const subjects=[
    ['在泥潭里聊天','channels','频道把同屋交谈和全服广播分开。闲聊之外，还有专门传递江湖消息的地方。','../rule/chat'],
    ['盖房还要先画画','system/room','先画下当地风景，再给每个房间写描述。帮助文档甚至交代了定金和审批。','buildings'],
    ['一枚可以召回的戒指','system/marry','证婚人的出现，改变了婚姻仪式留下的物件。','../rule/marry'],
    ['门派是怎样分的','system/intro','旧说明把门派分成正、邪和亦正亦邪。对照人物名录，留意两种分类标准。','people'],
    ['玩家组织','system/league','帮会与结义各自需要名目。旧文中的规则可以和当前系统互相参照。','../rule/org'],
    ['谁来写这座城','wiz_rules','这里的巫师是建设者和管理者，分工包括写区域、维护门派和验收新内容。','signs'],
    ['平衡争论','update','更新计划把意见是否附有设计思路也列入排期考量。','history'],
  ];
  page('manners',titles.manners,'选读公开帮助文件，保留旧称和行文。不收录玩家账号或私人通信。文中制度可能仅属于当时的服务器。',
    subjects.map(([title,file,intro,slug])=>{
      const excerpt=read('/help/'+file).replace(/\$[A-Z]+\$/g,'').split('\n').filter(t=>!/@|https?:|[0-9]{7,}|群号|官方群/.test(t)).slice(0,26).join('\n');
      return entry(title,'<p>'+intro+'</p>'+quote(excerpt)+src('/help/'+file)+' · '+a(slug+'.html','继续对读'));
    }).join('')+row('另读',a('history.html','公告与活动')+' · '+a('../rule/gift.html','节庆')+' · '+a('../tool/penalty.html','悬赏与通缉')));
  const examples=[
    ['一座城怎样连成路','/d/city/guangchang.c',/set\("short"|dongdajie1|nandajie1|xidajie1|beidajie1/,'玩家读到的是中央广场，程序保存的是四周的房间文件。一个方向配一个目的地。把许多份出口表接起来，才有了可以走的城。','world-city'],
    ['一只老虎如何出场','/d/baituo/npc/tiger.c',/set_name|set\("race"|set\("verbs"|set\("attitude", "peace"/,'名字、种族和动作各占一行。能咬能抓与见人就扑由不同字段决定。老虎的画像则直接写在长描述里。','wildlife'],
    ['为什么鸡腿能打人','/clone/food/jitui.c',/^inherit|init_hammer|set\("food_supply"|new\("/,'inherit 让同一个物件取得两类行为。鸡腿既能当锤，又可以吃，吃完还会造出一根骨头。','curios'],
    ['独孤九剑如何抽招','/kungfu/skill/lonely-sword.c',/query_action|return action\[random/,'读到普通招式表的随机分支时，程序先数清表里有多少项，再用随机下标取出一项。其他分支另有判断。','art-lonely-sword'],
    ['一击怎样变成文字','/adm/daemons/combatd.c',/case "刺伤"|刺破|刺出一个创口|result \+= damage_msg/,'先分伤害类型，再分数值区间。两个相邻区间能让同一次出剑在文字里显得轻重不同。','injury'],
    ['天气如何变换','/adm/daemons/natured.c',/switch\(random\(3\)\)|spring_rain|spring_sun|spring_wind/,'季节决定候选文本，随机分支决定具体天气。相同的时刻，春天也能有几种不同的开场。','sky'],
    ['一扇五秒钟的门','/d/xiakedao/dating.c',/exits\/south|call_out\("close"/,'推开屏风会给房间添一条向南的路。定时回调删除出口，屋内的所有人同时失去这条路。','relics'],
    ['江湖如何留在浏览器','/adm/daemons/websaved.c',/save_all|->save\(|call_out/,'浏览器运行移植后的驱动和游戏文件。存档程序负责保存人物状态。网页重开时，还要由物件加载逻辑决定哪些东西随人回来。','versions'],
  ];
  page('mechanics',titles.mechanics,'MUD 把人物、房间和物件作为对象。下面从八个例子读游戏使用的 LPC 代码。set 记录属性，inherit 复用行为，call_out 安排稍后发生的事。',
    examples.map(([t,f,re,intro,k])=>{
      const matched=read(f).split('\n').map((s,i)=>[s.trim(),i+1]).filter(([s])=>!s.startsWith('//')&&re.test(s));
      return entry(t,'<p>'+intro+'</p><pre>'+matched.map(([s,i])=>i+'　'+esc(s)).join('\n')+'</pre>'+src(f,matched[0]?.[1])+' · '+a(k+'.html','回到游戏文字'));
    }).join(''));
  const changes=[
    ['ce84c83c236f4b35dddb260f2d29893e3d8513c5','仓库导入','这一版已经包含 UTF-8 和 FluffOS 移植，不能当成原服最早的代码。'],
    ['34e7f471f55151aeba53986c1ef0683e51243447','帮助显示','修复单行帮助空白，表情菜单改为只列频道可用的动作。'],
    ['fc67d9823f8b403fa5bc5059776085041039f2d8','保存时机','增加定时保存，并在若干重要操作后立即保存。'],
    ['f752955f574224d0a811e99e99d612996ec989e3','随身物品','普通兵器、衣物和剩余食物等可以跨登录保留，任务或特殊物品另有例外。'],
  ];
  const odd=Object.entries(d.items).filter(([,i])=>i.unit==='Щ');
  page('versions',titles.versions,'并排阅读旧帮助、当前脚本与公开提交记录。区分文字差异、同名脚本和确有提交可查的版本变化。',
    entry('玛瑙的量词为什么是 Щ？','<p>'+odd.length+' 份物品记录继承或带有这个单位。合并物品的底层文件用 Щ 作缺省值，显示数量时还会另取 base_unit。玛瑙明确写了「块」。无法仅凭这个字符判定发生过哪种转码。</p>'+
      src('/inherit/item/combined.c',14)+' · '+src('/inherit/item/combined2.c',14)+' · '+src('/clone/baoshi/agate.c',15))+
    entry('一张脸，两份脚本',Object.entries(d.npcs).filter(([,n])=>n.name==='张翠山').map(([f,n])=>link('npc',f,f)+quote(n.long)).join(''))+
    entry('三组异文',list([a('blades.html','两份倚天剑记录'),a('people.html','同名张翠山的两种写法'),a('world.html','地图上的南北两山')]))+
    entry('旧说明与现行代码',quote(read('/help/system/transport').replace(/\$[A-Z]+\$/g,'').split('\n').slice(2,10).join('\n'))+
      '<p>旧文写「十四岁玩家」，马车脚本判断年龄小于或等于十四。段氏皇族和巫师还有各自的免车费分支。余下的乘客具备三十级讨价还价才进入折扣分支。</p>'+src('/help/system/transport')+' · '+src('/inherit/room/trans.c',119)+' · '+src('/adm/daemons/mapd.c'))+
    '<h2>浏览器移植中的几次变化</h2>'+changes.map(([id,t,desc])=>row(a(GITHUB_REPO+'/commit/'+id,t+' · '+id.slice(0,7)),desc)).join('')+
    '<h2>异常单位逐件核对</h2>'+odd.map(([f,i])=>row(link('item',f),'原字段 Щ　·　基础单位 '+esc(i.baseUnit||'未列明')+'　'+src(f+'.c'))).join(''));
}

export function writeAnthology(ctx){
  language(ctx); scenery(ctx); remedies(ctx); images(ctx); culture(ctx);
  writeNetwork(ctx); ctx.essayIndex=writeEssays(ctx);
  for(const [key,title,intro,chapters] of halls){
    ctx.page('hall-'+key,title,intro,chapters.split(' ').map(k=>{
      const meta=ctx.index.find(x=>x.p==='archive/'+k+'.html');
      return meta?ctx.entry(ctx.a(k+'.html',meta.n),esc(cut(meta.d,90))):'';
    }).join(''));
  }
}
