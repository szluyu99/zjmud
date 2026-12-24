import {actionRows} from './extra.mjs';
import {esc,cut} from './static-shell.mjs';
import {novels,storySequence} from './collections.mjs';

const entries=Object.entries;
const paragraph=t=>'<p>'+t+'</p>';
const section=t=>'<h2>'+esc(t)+'</h2>';
const groups=(rows,key)=>{
  const map=new Map();
  for(const x of rows){
    const k=key(x);
    if(!map.has(k))map.set(k,[]);
    map.get(k).push(x);
  }
  return [...map];
};

function lives({d,entry,page,quote,link,a,src,ties}){
  const people=entries(d.npcs).filter(([,n])=>!n.rand);
  const names=groups(people,([,n])=>n.name).sort(([x],[y])=>x.localeCompare(y,'zh'));
  const readings=new Map([
    ['张翠山','一处写清癯少年，一处写干净道袍。王盘山看他的神态，解剑岩看他的辈分。'],
    ['任盈盈','沿黑木崖和华山两处目录读圣姑。先看哪一份有固定住所，再看其余版本留给剧情的对白。'],
    ['韦小宝','进京以前先遇见谁？在这里，两个开场目录都给韦小宝留了位置。'],
    ['黄蓉','把桃花岛的卧房和襄阳的花园放在一起看，便能读到同一位人物在两地的生活。'],
    ['洪七公','这位老叫化一开口先惦记吃。再问打狗棒，话锋便转到了丐帮的规矩。'],
    ['风清扬','从独孤九剑往旁边看，刀、拳、掌也写进了这位华山老人的本领。'],
    ['戚长发','扬州客店里的奸商。人物的讨价还价本领和他给每件货物另开的价钱，正好可以对读。'],
  ]);
  const books=name=>novels.filter(x=>x[5].split(' ').includes(name));
  const profile=([f,n])=>{
    const kin=(ties.get(f)||[]).map(e=>esc(e.label)+' · '+link('npc',e.to));
    const skills=entries(n.sk).filter(([k])=>d.skills[k]).sort((x,y)=>y[1]-x[1]);
    const q=n.qa?.find(x=>x.a);
    const speech=n.chat[0]||q?.a||n.story?.[0]?.lines?.[0];
    const where=n.at.map(k=>link('room',k));
    return '<h4>'+link('npc',f)+'　'+esc([n.nick,n.fam?.n,n.fam?.t||n.title].filter(Boolean).join(' · '))+'</h4>'+
      (n.long?quote(n.long):'')+paragraph((where.length?'常驻 '+where.join('、'):'未列固定位置')+(kin.length?'　'+kin.join('、'):''))+
      (skills.length?paragraph('本领选录　'+skills.slice(0,6).map(([k,v])=>link('skill',k)+' '+v).join('、')):'')+
      (speech?quote(speech):'')+(n.story?.length?a('encounters.html#'+n.pageSlug,'读人物支线')+' · ':'')+src(f+'.c');
  };
  const spread=([name,list])=>entry(esc(name)+' · '+list.length+' 份记录',
    (readings.has(name)?paragraph(readings.get(name)):'')+list.map(profile).join('')+
    paragraph(books(name).map(([k,t])=>a('novels.html#'+k,'《'+t+'》')).join('　')),'bio-'+list[0][1].pageSlug);
  const variants=names.filter(([,xs])=>xs.length>1);
  page('parallel','同名人物合传','把同名脚本放在一起读。职业称谓可能指不同的人，位置和武功分别列出，不把不同版本拼成一生。',variants.map(spread).join(''));
  const featured=names.filter(([name])=>books(name).length||readings.has(name)||name==='张三丰');
  page('lives','江湖人物小传','从外貌、行踪、师友与片言只语认识 '+featured.length+' 个名字。武功按脚本等级选列，地点顺序不表示先后。',featured.map(spread).join(''));
  const cases=[
    ['shediao','黄蓉','一人两地','同一份黄蓉脚本连着两间房。洪七公口中的「蓉儿」又把远在扬州的饭桌和桃花岛连了起来。','kitchen'],
    ['xiaoao','风清扬','传剑人也练刀','看他的反两仪刀法和独孤九剑，再看剑招里借来的各派名字。脚本列出的本领不能反推小说里有过同样的比试。','lineages'],
    ['luding','韦小宝','迎接新人的角色','两个开场各用一份脚本。对照他们的住处，便能看出书里的人物如何被安排到游戏入口。','parallel'],
    ['liancheng','狄云','同一名字的不同落点','把两份人物档案与神照经的文字分开读。技能存在和人物实际掌握是两件事。','parallel'],
    ['yitian','张翠山','两次出场','游戏把事件里的少年和门派里的五弟子分别留下。两处出场文字关注的细节各不相同。','parallel'],
  ];
  page('adaptations','从书页到脚本','左边沿用作品卷的情节提要，右边对读游戏记录。编者只解释当前版本的安排，不推断原著未写过什么。',cases.map(([id,name,t,note,to])=>{
    const [,title,,book]=novels.find(x=>x[0]===id);
    const list=people.filter(([,n])=>n.name===name);
    return entry(name+' · '+t,paragraph(a('novels.html#'+id,'《'+title+'》故事提要')+'　'+esc(book))+paragraph('游戏改写　'+note)+
      paragraph(list.map(([f,n])=>link('npc',f)+'　'+n.at.map(k=>link('room',k)).join('、')).join(' ／ '))+
      a('lives.html#bio-'+list[0][1].pageSlug,'人物小传')+' · '+a(to+'.html','延伸对读'));
  }).join(''));
}

function fragments({d,page,link,entry,quote,a}){
  const faults=d.audit.checks.filter(c=>c.bad);
  const rows=faults.map(c=>section(c.name+' · '+c.bad)+c.samples.map(line=>{
    const f=line.split(' ')[0];
    return entry(link('room',f),quote(line)+(/运行时生成/.test(line)?'对象在运行中生成，静态名册没有对应条目。':'核对原记录与目标路径。缺少文件时保留原名，不补造目的地。'));
  }).join('')).join('');
  const lost=[['npc','人物',d.deadNpc],['item','物件',d.deadReview],['skill','武功',{}]].map(([kind,t,review])=>{
    const xs=d.gap[kind+'s'].dead;
    return section(t+' · '+xs.length)+xs.map(x=>{
      const f=x.f||x.id, alts=review.alts?.[f]||[];
      const note=d.deadNotes?.[kind]?.[f]||d.deadBookNotes?.[f];
      return entry(link(kind,f)+' · '+esc(f),(typeof note==='string'?paragraph(esc(note)):'')+
        (alts.length?'另有同名记录　'+alts.map(k=>link(kind,k,k)).join('、'):'尚未找到引用，保留独立档案。'));
    }).join('');
  }).join('');
  page('fragments','断路与遗物','按本版引用检查整理。零引用只表示没有查到静态线索，不能据此给作品断代或判定已废弃。',
    paragraph(a('../health.html','查看统计口径'))+rows+section('没有静态入口的场景')+
    entries(d.roomEntry).filter(([,r])=>r.cat==='none').map(([f,r])=>entry(link('room',f),esc(r.short||r.label)+' · '+esc(f))).join('')+lost);
}

const cities=[
  ['city','大榕树下的生意','扬州把热闹和秘密放在了一棵树上。抬头是老树，低头却能看见一个洞。沿北街走到客栈，城里的故事又从一块牌子开了头。',[
    ['中央广场','树龄用传说交代，树洞却可以细看。这座城把过去藏在一句「据传」里，把眼前的路留在树根下。'],
    ['宝昌客栈','小二忙着招呼南腔北调的客人，主人始终不露面。看罢大厅再读楼上的陈设，比较牌子上的「雅房」与小木床。'],
    ['客房','把简陋的床铺同房钱对读，能读出客栈另一面。'],['春来茶馆','客房的鼾声到了这里换成两种音量。高声谈笑的和交头接耳的坐在一起，名为喝茶，实则连江湖消息也一道买了。']]],
  ['beijing','大道背后的鳌府','先在长街上找方向，再穿过鳌府。城里用东西南北分街，府里靠厅、院、书房和密室把来客一层层隔开。',[
    ['长安街广场','广场是辨认街道方位的好地方。'],['鳌府大门','同是通道，府门比长街多了一层身份的界限。'],['鳌拜书房','书房里偏偏没有书。作者先把整间屋子写空，好让目光落到唯一可疑的东西上。虎皮太师椅后面还特意留了英文名字，告诉读者这把椅子值得再看。'],['鳌府密室','书房里缺书，密室里又缺宝贝。把两处连起来读，第二次落空有点像主人留给闯入者的玩笑。']]],
  ['changan','包子铺与镖局','一座城的买卖有几种尺度？包子按个卖，钱庄收的是银钱，镖局照看的却是跨出城门以后的路。',[
    ['长安北城门','从城外看长安，先看守门的地方。'],['包子铺','包子铺里一句也没写包子的滋味。桌椅放得零乱，伙计懒得动弹，生意的冷清就这样落在了人和家具身上。'],['四海钱庄','从柜台前回望刚才的街市。'],['河洛镖局大厅','记得包子铺的长条椅么？这里换成了虎皮交椅。连遮挡视线的屏风都用宝玉镶出八仙，镖局的财力在主人开口前已经交代清楚了。']]],
  ['dali','山城和花事','大理的地名里有山、有部族，也有一连串同名的茶花园。记不住路时，花木的品种和房间出口都可以拿来辨认方位。',[
    ['苍山','先看山势。'],['摆夷民居','石块垒墙，盆花堆山。一处民居同时写下日常的房子和节庆时短暂出现的街景。朝花节过后，门前那些「山」也就散了。'],['茶花园门','一道门把山野与园中景物分开。'],['茶花园','同名的园子还有好几处，可以循出口换一幅景。']]],
  ['hangzhou','从湖堤到江潮','杭州有两种读水的方式。西湖边的文字让人慢慢走，钱塘江的文字却在等一年里特定的一天。',[
    ['白堤','堤是水面上的一条线。'],['断桥','这座桥得看两回。傍晚有渔歌，雪后又是另一幅光景。文字把时节嵌进同一间房，读者不用真的等到冬天。'],['孤山','若把东南西北从这段文字里拿掉，便只剩丹红的石刻和一条林荫道。方位词把分散的景点接到一起，这段游记也就成了一张小地图。'],['钱塘江','静态风景之外，涨潮还另有一份事件脚本。']]],
  ['suzhou','桥、寺与园林','苏州有些地名读起来就像诗。把桥边与寺里并排看，再走进园亭，会发现同样写水，远近和声响却不同。',[
    ['枫桥','先看桥孔的形状与两岸的关隘。'],['寒山寺','桥和寺在文字地图上各有自己的位置。'],['沧浪亭','目光先掠过整片草坪，才慢慢收进檐口和匾额。读到最后，仿佛刚才在亭外散步的人也随你走进了亭里。'],['荷花厅','站在厅里，往前是荷池和平台，回头却又有花台、庭院和叠石。只用一个「后」字，写景的人给读者添了一次转身。']]],
];

function towns({d,page,entry,quote,a,src,link,read}){
  const rooms=entries(d.rooms);
  const area=f=>d.regions[f.split('/')[2]]?.name||'';
  const doorways=r=>entries(r.e).filter(([,f])=>d.rooms[f]).map(([dir,f])=>esc(dir)+' → '+link('room',f)).join('　');
  const view=([f,r],note='')=>entry(esc(area(f))+' · '+link('room',f),paragraph(note)+quote(r.lg)+
    (r.d?.length?'<details><summary>近看陈设</summary>'+r.d.map(([k,t])=>esc(k)+quote(t)).join('')+'</details>':'')+
    paragraph(r.n.filter(k=>d.npcs[k]).map(k=>link('npc',k)).join('、'))+paragraph(doorways(r)),r.pageSlug);
  const chapters=cities.map(([key,title,intro,places])=>{
    const region=d.regions[key], local=region.rooms.map(f=>[f,d.rooms[f]]);
    const slug='town-'+key;
    const body=places.map(([name,note])=>{
      const place=local.find(([,r])=>r.s===name)||local.find(([,r])=>r.s.startsWith(name));
      return place?view(place,note):'';
    }).join('');
    const shops=entries(d.npcs).filter(([,n])=>n.sell.length&&n.at.some(f=>region.rooms.includes(f)));
    page(slug,region.name+'志 · '+title,intro,body+(shops.length?section('沿街铺面'):'')+
      shops.map(([f,n])=>entry(link('npc',f)+' · '+n.at.map(k=>link('room',k)).join('、'),n.sell.map(k=>link('item',k)).join('、'))).join('')+
      paragraph(a('world-'+key+'.html','全境风物')+' · '+a('land-'+key+'.html','逐间读景')+' · '+a('prices.html','逛市集')));
    return entry(a(slug+'.html',region.name+' · '+title),intro);
  });
  page('towns','六城地方志','在同一座城里选取四个落脚点，顺着原文读街道、买卖与住屋。各站是选景，沿途方向另见出口。',chapters.join(''));
  const themes=[
    ['寺院',/大雄宝殿|罗汉堂|山门|藏经阁/,'从山门到殿堂，看看哪里藏书，哪里礼佛。'],
    ['道观',/三清殿|紫霄宫|道观|玉皇殿/,'同名的殿堂分属不同山头，殿外的路往往比匾额更好辨认。'],
    ['宫苑',/太和殿|御花园|乾清宫|御书房/,'看正殿、书房和园子怎样把公事与起居分开。'],
    ['民居',/民居|农舍|茅屋|竹屋/,'一扇门外就是生活所依的街道或田地。'],
    ['客栈',/客店|客栈|客房/,'比较大堂和楼上的出口，再看谁守在通道上。'],
  ];
  const atlas=themes.map(([t,re,note])=>section(t)+paragraph(note)+rooms.filter(([,r])=>r.lg&&re.test(r.s)).map(x=>view(x)).join('')).join('');
  page('architecture','门里门外 · 江湖建筑志','循方向读平面布局。图中只取能落到现有房间的固定出口，临时开启的密道请对照原条目。',atlas);
  const paths=[['渡船',/渡船|渡口|码头|船坞/],['车马',/驿站|马厩|马车|车马行/],['山道',/栈道|山路|山道/],['暗道',/地道|密道|暗道|隧道/],['飞越',/轻功|飞越|跃过|纵身跃/]];
  page('roads','水陆交通志','看路名，也看过路的动词。飞越按文字线索选录，未必有实际可走的出口。',
    entry('一张旧车票',quote(read('/help/system/transport').split('\n').slice(4,10).join(''))+src('/help/system/transport')+' · '+a('versions.html','旧帮助与马车收费规则')+' · '+src('/inherit/room/trans.c',119))+
    paths.map(([t,re])=>section(t)+rooms.filter(([,r])=>r.lg&&re.test(t==='飞越'?r.lg+JSON.stringify(r.d):r.s)).map(x=>view(x)).join('')).join(''));
  const craft=[['炉火与铁砧',/铁匠|铸剑|打铁|铸造/],['悬壶',/郎中|大夫|药铺|药商|医师/],['押镖',/镖师|镖头|趟子手/],['摆渡',/船夫|艄公|船家|渔夫/],['市井买卖',/货郎|小贩|掌柜|商人|伙计|店小二|菜贩|李阿婆/],['巡街',/捕快|捕头|巡捕|衙役/],['灶间',/厨娘|厨师|大厨/]];
  page('trades','江湖百业图鉴','按姓名和头衔选录。先读人，再到他做活的地方看一眼。随机姓名以本次导出为例。',
    craft.map(([t,re])=>section(t)+entries(d.npcs).filter(([,n])=>re.test(n.name+' '+n.title)).map(([f,n])=>entry(link('npc',f)+'　'+esc(n.title||''),(n.long?quote(n.long):'')+
      paragraph(n.at.map(k=>link('room',k)).join('、'))+(n.chat[0]?quote(n.chat[0]):'')+n.sell.slice(0,6).map(k=>link('item',k)).join('、'))).join('')).join(''));
  const nature=d.nature;
  page('almanac','江湖岁时记','自然时序与事件脚本分别编排。这里是游戏中的时刻，不能据此推算现实日期。',section('一天的光线')+
    nature.phases.map(x=>entry(x.hour+' 时 · '+esc(x.msg),quote(x.desc))).join('')+
    section('四季天气')+nature.seasonTitles.map((t,i)=>entry('春夏秋冬'[i],quote(t)+nature.weather.filter(w=>w.season==='春夏秋冬'[i]).map(w=>quote(w.desc)).join(''))).join('')+
    section('山川有约')+d.myth.events.map(x=>entry(esc(x.name),paragraph(esc(x.when))+
      link('room',x.room)+quote(d.rooms[x.room]?.lg||'')+paragraph(x.tiers.map(t=>esc(t.title)).join('、'))+src(x.source))).join(''));
}

function market({d,page,entry,quote,link,a,src,read}){
  const offers=[];
  for(const [f,n] of entries(d.npcs)){
    for(const k of n.sell){
      const i=d.items[k];
      if(!i)continue;
      const tagged=n.sellPrice[k]!=null, amount=tagged?n.sellPrice[k]:i.value;
      if(amount==null)continue;
      const kind=i.wp?'兵器':/药|丹|丸|膏|人参/.test(i.name)||/\/(medicine|herb)\//.test(k)?'药材丹丸':i.food||i.water?'酒食':'杂货珍玩';
      offers.push({f,n,k,i,tagged,amount,kind});
    }
  }
  offers.sort((x,y)=>x.amount-y.amount);
  page('prices','一两银子能买到什么？','一两银子折一百铜。优先列店主单独标价，否则用物品基础价值作参照。购量按整数折算，未计还价、成组出售或货币限制。',
    entry('十两银子睡一晚',quote(d.rooms['/d/city/kedian'].d[0][1])+link('room','/d/city/kedian')+' · '+a('merchant.html','奸商戚长发的开价'))+
    groups(offers,x=>x.kind).map(([kind,list])=>section(kind)+list.map(({f,n,k,tagged,amount})=>entry(link('item',k)+'　'+(tagged?'标价':'基础值')+' '+amount+' 铜',
      paragraph(link('npc',f)+'　'+n.at.map(r=>link('room',r)).join('、'))+
      (amount>100?'一两银子还差 '+(amount-100)+' 铜':amount>0?'一两银子约合 '+Math.floor(100/amount)+' 份':'零值，成交条件另查'))).join('')).join(''));
  const cook='/d/city3/npc/chuniang';
  const steps=[...read(cook+'.c').matchAll(/msg\s*=\s*"([^"\n]+)"/g)].map(m=>m[1]).filter(x=>/菜|锅|洗|油/.test(x));
  page('kitchen','灶间到饭桌 · 江湖食谱','一场川菜活计和各地酒食。炒菜过程按脚本文字出现的顺序选录，同一句可能重复执行。',entry('厨娘看火候',link('npc',cook)+' · '+src(cook+'.c',210)+
    steps.map(t=>quote(t.replaceAll('$N','帮厨').replaceAll('$n','厨娘'))).join('')+'<details><summary>看原文和用字</summary>'+steps.map(quote).join('')+'</details>')+
    entry('一只叫化鸡',quote(d.npcs['/kungfu/class/gaibang/hong'].chat.find(t=>t.includes('叫化鸡')))+a('essay-chicken.html','读洪七公的心事'))+
    entries(d.items).filter(([,i])=>i.food||i.water).map(([f,i])=>entry(link('item',f)+'　'+esc(f),quote(i.long||'')+
      (i.sold.length?'店家　'+i.sold.map(k=>link('npc',k)).join('、'):'未见固定店家')+paragraph(i.found.map(k=>link('room',k)).join('、')))).join(''));
}

function martial({d,page,entry,quote,link,a,src,read}){
  const swords=[...read('/kungfu/skill/six-finger.c').matchAll(/"([a-z]+-sword)"\s*:\s*(\d+)/g)];
  page('lineages','武功源流谱','先看六剑如何合一，再沿师承、书卷和配合关系查阅。激发栏位说明用法，不能单凭栏位判定传承。',
    entry('六剑归一',swords.map(([,k,level])=>link('skill',k)+' '+level+' 级').join('、')+' → '+link('skill','six-finger')+
      paragraph('这些剑名各有一份技能记录，演练又把它们收拢到一门指法中。另有学问、佛法等条件。')+src('/kungfu/skill/six-finger.c')+' · '+src('/cmds/skill/yanlian.c'))+
    entry('剑法借招',paragraph('独孤九剑的招式依次写到泰山、衡山和华山。借用招名与学习前置要分开看。学习判断会比较基本剑法与独孤九剑的等级，前者低于后者时，脚本会拒绝继续学习。')+a('art-lonely-sword.html','读剑招原文')+' · '+src('/kungfu/skill/lonely-sword.c',307))+
    entries(d.skills).map(([k,s])=>{
      const paths=[['传授记录','npc',s.teach.filter(([f])=>d.npcs[f]?.teach).map(([f])=>f)],['秘籍','item',s.books],['激发','skill',s.enable],['互备线索','skill',d.combine.edges[k]||[]]];
      const body=paths.filter(([, ,xs])=>xs.length).map(([t,type,xs])=>paragraph(t+'　'+xs.map(f=>link(type,f)).join('、'))).join('');
      return body?entry(link('skill',k),body,'line-'+s.pageSlug):'';
    }).join(''));
  const arms=entries(d.items).filter(([,i])=>i.wp||i.skt);
  page('weapons','神兵名器列传','把同名兵器放在一处，按各自记录列出形制、携带者和出处。按兵器类别推荐招式，不断言持有人使用过某一招。',
    entry('剑断以后',a('blades.html','两把倚天剑')+' · '+a('novels.html#yitian','回到《倚天屠龙记》'))+
    groups(arms,([,i])=>i.name).map(([name,list])=>entry(esc(name),list.map(([f,i])=>{
      const related=entries(d.skills).filter(([,s])=>s.enable.includes(i.skt)).slice(0,4);
      const from=[['携带者','npc',i.carried],['售卖者','npc',i.sold],['掉落来源','npc',i.drop],['所在','room',i.found]];
      return link('item',f,f)+quote(i.long||'')+from.filter(([, ,xs])=>xs.length).map(([t,type,xs])=>paragraph(t+'　'+xs.map(k=>link(type,k)).join('、'))).join('')+
        (related.length?paragraph('同类武学　'+related.map(([k])=>link('skill',k)).join('、')):'');
    }).join(''))).join(''));
  const sample=actionRows(read('/kungfu/skill/lonely-sword.c')).find(x=>x.a).a;
  const gloss=t=>t.replace(/\$[A-Z]+\$/g,'').replace(/\$[NnwlpP]/g,x=>({'$N':'甲','$n':'乙','$w':'长剑','$l':'左肩','$P':'甲','$p':'乙'})[x]);
  page('gloss','原文旁读','剑招中的美元符号标出出招时才会填入的字词。这里用甲、乙、长剑和左肩做阅读示例，实际称呼与部位会变化。',
    entry('一句剑招的两种读法',quote(sample)+paragraph('代入示例')+quote(gloss(sample))+a('art-lonely-sword.html','展开所有剑招模板'))+
    entry('谁在说话',paragraph('$N 是动作发起者，$n 是对象。$w 和 $l 留给兵器和身体部位。$P、$p 可随视角换成人称。')+a('emotes.html','换一个视角读动作'))+
    entry('陌生的量词',paragraph('物品原字段出现 Щ 时，先看有没有另列基础单位。原字段和推读并存，避免把猜测写回原文。')+a('versions.html','逐件查量词')));
  const scenes=d.myth.stories.filter(x=>['jiuyang','shenzhao','hyshan','xiyou','baguadao'].includes(x.key));
  page('scenes','名场面连读','按各篇原数组顺序选读开场。甲代指脚本选中的人物，遇到程序分支就停下来，避免拼接互斥情节。',scenes.map(s=>{
    const seq=storySequence(read(s.source+'.c'));
    const start=seq.findIndex(x=>x.text);
    const text=[];
    for(const x of seq.slice(start)){if(!x.text||text.length===10)break;text.push(x.text);}
    return entry(esc(s.name),text.map(t=>quote(gloss(t))).join('')+'<details><summary>原始对白</summary>'+text.map(quote).join('')+'</details>'+a('legend-'+s.key+'.html','继续读完整戏文和分支')+' · '+src(s.source+'.c'));
  }).join(''));
  const poems=/明月|长风|白云|霜满天|江枫|赵客|吴钩|十步一|拂衣去|太玄经|落英|惊鸿|凌波|北冥|逍遥游|庄子|道可道|论语|易经|清风拂山岗/;
  const matches=[
    ['地景','room',entries(d.rooms).map(([k,r])=>[k,r.lg])],
    ['人物','npc',entries(d.npcs).map(([k,n])=>[k,[n.long,...n.chat,...(n.qa||[]).flatMap(q=>[q.a,...(q.ans||[])])].find(t=>t&&poems.test(t))])],
    ['招式','skill',entries(d.skills).flatMap(([k,s])=>(s.st?.act||[]).map(x=>[k,(x.n||'')+' '+(x.a||'')]))],
    ['书卷','item',entries(d.items).filter(([,i])=>i.book||/秘籍|谱|经书|图卷/.test(i.name)).map(([k,i])=>[k,i.name+' '+(i.long||'')])],
  ];
  page('allusions','诗词典故集','前两则附诗文对本。其余按字词收集，意象相近只作联读线索。',entry('一字之差 · 枫桥夜泊',quote(d.rooms['/d/suzhou/hanshansi'].lg)+
      paragraph('游戏引诗作「歌声」，下文却又写「诗韵钟声」。对本末句用「鐘聲」。原文两处都保留。')+link('room','/d/suzhou/hanshansi')+' · '+a('https://zh.wikisource.org/wiki/楓橋夜泊','张继《枫桥夜泊》'))+
    entry('从赵客到太玄经',paragraph('一首诗被拆成二十四处石室。诗中写人、写酒、写剑，石室还在字的笔画间藏下武学。')+a('poem.html','逐室看题字')+' · '+a('https://zh.wikisource.org/wiki/俠客行_(李白)','李白《侠客行》'))+
    matches.map(([t,kind,rows])=>section(t)+rows.filter(([,s])=>s&&poems.test(s)).map(([k,s])=>entry(link(kind,k),quote(s))).join('')).join(''));
}

function memories({d,page,entry,quote,link,a,src,read}){
  const room=d.rooms['/d/city/guangchang'], granny=d.npcs['/d/city/npc/liapo'];
  const screen=(cmd,t)=>'<pre class="old-screen"><span style="color:#ffdb84">&gt; '+esc(cmd)+'</span>\n'+esc(t)+'</pre>';
  page('primer','第一次读泥潭','一间房、一行字、一次回应。看懂这三个东西，就能读懂大半个文字江湖。',
    entry('为什么叫泥潭','MUD 原指 Multi-User Dungeon，许多人用文字共处一个世界。「泥潭」借了英文 mud 的字面意思。这里保存的是其中一座江湖的资料。')+
    entry('走一步，换一页','房间可以是一间屋，也可以是一条江。出口像书页间的链接，输入方向，服务器就把下一处景物写给你看。'+link('room','/d/city/guangchang'))+
    entry('谁在回答','同一房间里可能有真人，也有脚本扮演的 NPC。问话会触发预先写好的分支，站着不动也会听见闲谈。'+a('voices.html','听街谈'))+
    entry('谁在造世界','巫师负责写房间、人物与规矩。驱动程序读取这些脚本，把同一件事分别讲给当事人和旁观者。'+a('makers.html','读署名')+' · '+a('terminal.html','看终端')));
  page('terminal','一屏旧江湖','据欢迎文件、房间、人物和招式记录排成的模拟终端。指令、顺序和配色为演示，未使用玩家日志。',
    entry('登录',screen('连接书剑',read('/adm/etc/welcome').replace(/\$[A-Z]+\$/g,'').trim())+src('/adm/etc/welcome'))+
    entry('初见扬州',screen('look',room.s+'\n'+room.lg+'\n'+Object.keys(room.e).join('  ')+'\n'+granny.name)+'方向是出口，人名可以继续看。'+link('room','/d/city/guangchang'))+
    entry('街上的人',screen('look '+granny.id,granny.long)+link('npc','/d/city/npc/liapo'))+
    entry('另一个场景 · 观剑',screen('观看比武',d.skills['lonely-sword'].st.act.slice(0,3).map(x=>x.a.replaceAll('你','甲').replaceAll('对手','乙')).join('\n'))+'取前三式示意，实际出招次序会变化。'+a('gloss.html','模板如何变成句子')));
  const terms=[
    ['NPC','由程序扮演的人物，也包括动物。','faces'],['ID','指令里用的标识，可能与中文名不同。','terminal'],['wiz','巫师，维护和扩建世界的人。','makers'],['emote','表情动作，同一动作有几种观看视角。','emotes'],['say','同处一室的人能听见的话。','language'],['tell','给指定对象的私语。','language'],['ask','向人物打听一个话题。','encounters'],['look / l','观察所在地点或某个对象。','terminal'],['exp','经验，旧文中 1M 表示一百万。','manners'],['pfm / perform','施展一门武功的特殊招式。','arts'],['内力 / neili','与运功有关的人物数值。','portraits'],['银两 / silver','一两银子合一百铜。','prices'],['泥友','同在泥潭里生活的人。','community'],['挂机 / AFK','人离开键盘，角色可能仍在线。','manners']];
  page('slang','老泥友行话辞典','常见缩写、拼音标识和口语。释义由编者整理。',terms.map(([k,t,to])=>entry(esc(k),t+'　'+a(to+'.html','看例子'))).join('')+src('/help/cmdtalk')+' · '+src('/help/faq'));
  const wang='/kungfu/class/quanzhen/wang';
  page('jokes','造物者也会笑','有人背错口诀，有人把暗器当成新产品。笑话留在说话人的原句里。',
    entry('掌教也要翻小抄',quote(d.npcs[wang].qa.flatMap(q=>q.ans||[]).find(t=>t.includes('清风拂山岗')))+link('npc',wang))+
    entry('血滴子升级了',quote(d.items['/clone/gift/feidan'].long)+link('item','/clone/gift/feidan'))+
    entry('客官，怎么付完钱就走',quote(read('/d/city/kedian.c').split('门边拦住：')[1].split('\\n')[0])+src('/d/city/kedian.c')));
  const customs=[
    ['结婚','system/marry','戒指把两个人的关系写进一件随身物品。'],['结社','system/league','组织有了名字，成员也就有了共同的身份。'],['公告','anews','一条面向全服的消息，留下了世界改变的痕迹。'],['保释','pun','刑期可以按天折成金钱，旧规则还区分是否知情。'],['买卖','newbie/shop','随身商店把时间也列进货单。月卡的说明写下了哪些服务按天计算。'],['师徒','newbie/shengxiantang','入门意味着从此有了向谁请教的问题。'],['议事','wiz_rules','维护世界的人也有自己的规矩。']];
  page('community','一个旧服的社会生活','只读公开制度和帮助，不收录私人通信。下列规则属于旧文本，未必适用于浏览器版。',customs.map(([t,f,note])=>{
    const lines=read('/help/'+f).replace(/\$[A-Z]+\$/g,'').split('\n').filter(x=>x.trim()&&!/@|https?:|\d{6}|群号|微信|QQ|─/i.test(x));
    const start=Math.max(0,lines.findIndex(x=>({'买卖':/买|交易|buy/,'师徒':/拜师|师父|师傅/}[t]||/./).test(x)));
    return entry(t,paragraph(note)+quote(lines.slice(start,start+6).join('\n'))+src('/help/'+f));
  }).join(''));
}
export function writeGazette(ctx){
  lives(ctx); fragments(ctx); towns(ctx); market(ctx); martial(ctx); memories(ctx);
}
