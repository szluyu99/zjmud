// 藏书阁第二辑。编者导读与游戏导出分开，目录和交叉链接跟随本次构建。
import { esc, cut } from './static-shell.mjs';

export const editions = {
  world: ['江湖世界志','从扬州街头走到南北两座山'],
  tales: ['剧情档案','戏中人、传闻与故事结局'],
  museum: ['器物博物馆','两把倚天剑与刀剑里的秘密'],
  novels: ['金庸作品对照','从十五部小说寻找游戏里的对应物'],
};

const cases = [
  ['books','武功秘籍',(i,f)=>i.book||/技能书|武学通解|秘笈|秘籍|真经|遗书/.test(i.name)||f.startsWith('/clone/book/')],
  ['darts','暗器与投掷物',i=>i.skt==='throwing'||/飞镖|飞针|铁蒺藜/.test(i.name)],
  ['music','琴棋书画',i=>/瑶琴|古琴|洞箫|玉箫|棋盘|棋谱|画卷|字帖|画轴/.test(i.name)],
  ['arms','兵器',i=>i.skt||(!i.at&&i.wp)],
  ['gems','珠玉宝石',(i,f)=>f.includes('/baoshi/')||i.gemMake||/翡翠|玉佩|珍珠|宝石/.test(i.name)],
  ['dress','衣冠甲胄',i=>i.at||i.arm],
  ['food','酒食茶点',i=>i.food||i.water],
  ['poison','毒物与解药',i=>/毒|断肠|砒霜/.test(i.name)],
  ['medicine','丹药草木',(i,f)=>i.recipe||/\/(drug|medicine|herb)\//.test(f)||/丹$|丸$|草$|药$|人参|灵芝/.test(i.name)],
  ['papers','书信与信物',i=>/信$|令牌|帖$|密函|书信|铁令|信物|书札|钥匙/.test(i.name)],
  ['games','棋局与赌具',i=>/棋|牌桌|骰子|色台/.test(i.name)],
  ['presents','节令与礼盒',i=>/礼包|宝箱|礼盒|祝福|礼物|充值/.test(i.name)],
  ['fish','水产与渔获',(i,f)=>i.fishAt?.length||f.startsWith('/clone/fish/')],
  ['daily','杂物与珍玩',()=>true],
];
export const cabinet = (f,i) => 'case-'+cases.find(([, ,match])=>match(i,f))[0];

const landmarks = [
  ['寺观与山门',/寺|道观|庵$|庙|禅|大雄|山门|藏经/],
  ['街市与商旅',/市集|大街|当铺|钱庄|店|铺|镖局|客栈|酒楼|茶馆|赌场/],
  ['渡口与驿路',/码头|渡口|驿站|马厩|渡船|海港|桥$|栈道|官道/],
  ['宫苑与衙署',/宫|殿|衙|牢|军营|兵营|府|御|苑/],
  ['山水与幽径',/洞|峰|潭|谷|瀑布|山道|暗道|密道|湖|江|林$/],
];
const leads = {
  city:'中央广场的榕树比城里的买卖更惹眼。循着街道读下去，一座城的轮廓从茶馆、当铺和兵营之间浮现出来。',
  henshan:'从衡阳茶馆到赤帝峰，这一组房间把城镇和南岳山路写进了同一份目录。',
  hengshan:'北岳殿、翠屏谷和见性峰都收在这里。名字只差一个字，山上的建筑和人物却换了一批。',
  gaibang:'按文件目录看，这是一片暗道。按出口看，它又与地面上的城镇相连。',
  xiakedao:'一扇屏风分开了迎客的大厅与后面的甬道。再往深处，洞中的水声和石室上的文字接替了人声。',
  death:'把离世后的去处也画成可以逐间阅读的地图，是这套文字世界的一个有趣选择。',
};

function world({d,page,entry,row,link,a,quote,src}) {
  const chapters=[];
  for (const [key,r] of Object.entries(d.regions)) {
    const rooms=r.rooms.filter(f=>d.rooms[f]);
    if(!rooms.length) continue;
    const paths=new Set(rooms);
    const residents=Object.entries(d.npcs).filter(([,n])=>n.at.some(f=>paths.has(f)));
    const sellers=residents.filter(([,n])=>n.sell?.length);
    const factions=new Set(residents.filter(([,n])=>!n.rand&&!n.randFam&&n.fam).map(([,n])=>n.fam.n));
    const connections=[];
    for(const f of rooms) for(const [dir,to] of Object.entries(d.rooms[f].e)){
      if(!paths.has(to)&&d.rooms[to]) connections.push(link('room',f)+' → '+esc(dir)+' → '+esc(d.regions[to.split('/')[2]]?.name)+' · '+link('room',to));
    }
    const sample=d.fly.find(p=>paths.has(p.room)&&d.rooms[p.room].lg)?.room ||
      rooms.find(f=>d.rooms[f].lg?.length>60)||rooms[0];
    const slug='world-'+key;
    chapters.push(row(a(slug+'.html',r.name),rooms.length+' 处 · '+residents.length+' 位有固定位置的人物 · '+sellers.length+' 位商贩'));
    page(slug,r.name+' · 地方志',leads[key]||'从「'+d.rooms[sample].s+'」读起，沿房间记录看当地建筑、往来人物与地界。',
      '<p>'+a('../region/'+key+'.html','地图与区域导览')+' · '+a('land-'+key+'.html','逐处读景物')+' · '+a('world.html','世界志总目')+'</p>'+
      entry(link('room',sample),quote(d.rooms[sample].lg||d.rooms[sample].s)+src(sample+'.c'))+
      landmarks.map(([t,re])=>{
        const hits=rooms.filter(f=>re.test(d.rooms[f].s));
        return hits.length?entry(t,hits.map(f=>link('room',f)).join('、')):'';
      }).join('')+
      (factions.size?entry('人物所属门派',[...factions].map(n=>d.famSlugs[n]?a('../fam/'+d.famSlugs[n]+'.html',n):esc(n)).join('、')):'')+
      (residents.length?entry('人物名录',residents.map(([f])=>link('npc',f)).join('、')):'')+
      sellers.map(([f,n])=>entry(link('npc',f)+' · 货架',n.sell.map(k=>link('item',k)).join('、'))).join('')+
      (connections.length?entry('跨区出口','<ul>'+connections.map(c=>'<li>'+c+'</li>').join('')+'</ul>'):'')+
      '<p>建筑按地点名称归类。区域按脚本目录划分，固定出口未包含临时打开的机关。'+esc('/d/'+key+'/')+'</p>');
  }
  page('world','江湖世界志','按游戏目录编排的 '+chapters.length+' 卷地方志。山门、城镇、海岛之外，也收录了出生场景、比武场和冥府。',
    entry('一个旧地名，两座山','<p>地图脚本把 henshan 和 hengshan 都标作恒山。对读'+a('world-henshan.html','南岳的衡阳城')+'与'+a('world-hengshan.html','北岳的见性峰')+'，本志据房间内容分别标为衡山和恒山。</p>'+src('/adm/daemons/mapd.c'))+
    entry('从茶馆到海岛',a('world-city.html','扬州街市')+' · '+a('world-hangzhou.html','杭州与红花会')+' · '+a('world-xiakedao.html','侠客岛石室'))+chapters.join(''));
}

function museum({d,page,entry,row,link,a,quote,src,read}) {
  const halls=[];
  const items=Object.entries(d.items);
  const byName=new Map();
  for(const [f,i] of items) {
    if(!byName.has(i.name)) byName.set(i.name,[]);
    byName.get(i.name).push(f);
  }
  for(const [key,title] of cases) {
    const slug='case-'+key;
    const list=items.filter(([f,i])=>cabinet(f,i)===slug);
    if(!list.length) continue;
    halls.push(row(a(slug+'.html',title),list.length+' 件 · '+esc([...new Set(list.map(([,i])=>i.name))].slice(0,4).join('、'))));
    page(slug,title+' · 器物录',list.length+' 件。编号沿用脚本路径，重量与价值保留游戏原始数值。持有、出售和放置记录只说明脚本关系。',
      '<p>'+a('museum.html','返回展厅')+'</p>'+list.map(([f,i])=>{
        const tags=[i.baseUnit?'单位 '+i.baseUnit:'',...cases.slice(0,-1).filter(([, ,match])=>match(i,f)).map(([,t])=>t),i.material,i.w!=null?'重量 '+i.w:'',i.value!=null?'价值 '+i.value:'',i.rand?'随机样本':''].filter(Boolean);
        const refs=[['持有','npc',i.carried],['出售','npc',i.sold],['放置','room',i.found],['随机出现','room',i.randFound],['同名档案','item',byName.get(i.name).filter(k=>k!==f)]];
        const msgs=[...read(f+'.c').matchAll(/^\s*set\("(wield|unwield|wear|remove|eat|drink)_msg"\s*,\s*([^;]+)\);/gm)]
          .map(m=>esc(m[1])+'　'+esc([...m[2].matchAll(/"([^"]*)"/g)].map(x=>x[1]).join('').replace(/\\n/g,'')));
        return entry(link('item',f), (i.long?quote(i.long):a('evidence.html#item-'+i.pageSlug,'未导出外观 · 查校勘'))+'<p>'+esc(tags.join(' · '))+'</p>'+
          refs.filter(([, ,ids])=>ids?.length).map(([t,k,ids])=>'<p>'+t+'　'+ids.map(id=>link(k,id,k==='item'?id:undefined)).join('、')+'</p>').join('')+
          (i.book?.s?'<p>书中武学　'+link('skill',i.book.s)+'</p>':'')+
          (msgs.length?'<details><summary>使用时的文字模板</summary>'+msgs.join('<br>')+'</details>':'')+src(f+'.c'),i.pageSlug);
      }).join(''));
  }
  const blade='/d/tulong/obj/';
  const objects=['/d/emei/obj/skysword',...['yitianjian','tulongdao','duan1','duan2','zhenjing','miji','yishu'].map(k=>blade+k)];
  page('blades','两把倚天剑','峨嵋和刀剑剧情各有一份倚天剑。对读名称、英文标识和文字，再看一对兵器怎样变成断刃与书卷。',
    objects.map((f,i)=>{
      const it=d.items[f];
      return (i===3?'<h2>对砍之后</h2><p>屠龙刀脚本检查携带的兵器，再生成断刃、取出经书。以下按脚本出现顺序排列。</p>'+src(blade+'tulongdao.c',86):'')+
        entry(link('item',f)+' · '+esc(it.ids.join(' / ')),quote(it.long||it.name)+src(f+'.c'));
    }).join('')+'<p>'+a('tales.html','回看王盘山与万安寺')+' · '+a('novels.html#yitian','对照《倚天屠龙记》')+'</p>');
  page('museum','器物博物馆','馆藏 '+items.length+' 件，按书籍字段、装备类别、用途和名称依次归入主展厅。一个脚本只计一次，同名物件保留各自的记录。',
    entry(a('blades.html','特展 · 两把倚天剑'),'从峨嵋的一柄剑，读到断刀断剑里藏的三份文字。')+halls.join(''));
}

// 将旁白、对白和程序回调分开，保留后者在故事中的发生位置。
export function storySequence(source) {
  const body=/mixed\s*\*\s*story\s*=\s*\(\{([\s\S]*?)\}\)\s*;/.exec(source)?.[1]||'';
  const sequence=[];
  let line='';
  const flush=()=>{
    if(line.trim()) sequence.push({text:line.trim()});
    line='';
  };
  for(const m of body.matchAll(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|\(:([\s\S]*?):\)|"((?:[^"\\]|\\.)*)"|,/g)){
    if(m[0]===',') flush();
    else if(m[1]!=null){flush();sequence.push({call:m[1].trim()});}
    else if(m[2]!=null) line+=m[2].replace(/\\n/g,'\n').replace(/\\"/g,'"');
  }
  flush();
  return sequence;
}

function tales({d,page,entry,row,link,a,quote,src,read}) {
  const stories=[];
  for(const s of d.myth.stories){
    const file=s.source+'.c';
    const raw=read(file);
    const slug='legend-'+s.key;
    const seq=storySequence(raw);
    const actions=seq.filter(x=>x.call);
    const text=seq.filter(x=>x.text);
    stories.push(row(a(slug+'.html',s.name),esc(cut(text[0]?.text||s.name,54))+' · '+text.length+' 段'));
    const related=s.gifts.map(g=>{
      const kind=g.k==='perform'?'skill':g.k;
      const label=['npc','item','skill'].includes(kind)?link(kind,g.v):esc(g.v);
      return label+(g.n?' · '+esc(g.n):'');
    });
    const conditions=raw.split('\n').map((t,i)=>[t,i+1]).filter(([t])=>/living\(|wizardp\(|->valid_learn\(|->query\("(?:combat_exp|story\/|character|family|jiuyangid)|ultrap\(/.test(t)&&!t.trim().startsWith('//'));
    page(slug,s.name+' · 奇遇剧场','按故事数组的顺序排印。$N 等记号会在运行时填入人物，程序节点可能分岔或提前结束。',
      '<p>'+a('tales.html','剧情总目')+' · '+src(file)+'</p>'+
      (conditions.length?entry('候选人物 · 条件摘录','<pre>'+conditions.map(([t,i])=>i+'　'+esc(t.trim())).join('\n')+'</pre>'):'')+
      (s.key==='jiuyang'?entry('夹缝里的秘密','看似平常的佛经被撕碎，秘密才显出来。游戏把发现经书的经历交给了被抽中的角色。'+a('novels.html#yitian','与张无忌的经历对读')):'')+
      '<h2>戏文</h2>'+seq.map((x,i)=>x.text?row(String(i+1),quote(x.text)):row('程序节点 '+(i+1),'<code>'+esc(x.call)+'</code>')).join('')+
      (actions.length?'<p>本篇穿插 '+actions.length+' 个程序节点，以上保留函数与参数。</p>':'')+
      (related.length?entry('结局涉及的人物、物件与武学','<p>'+related.join('、')+'</p><small>汇集各分支的脚本记录，实际结果取决于触发条件。</small>'):''));
  }
  const actors=Object.entries(d.npcs).filter(([,n])=>n.story?.length);
  page('encounters','人物支线与分岔',actors.length+' 份人物脚本。按问话或交物函数分组，同一组内可能包含互斥的不同结果。',
    actors.map(([f,n])=>entry(link('npc',f)+' · '+esc(f),n.story.map(st=>{
      const output=[...(st.gifts||[]).map(k=>link('item',k)),...(st.learn||[]).map(k=>link('skill',k))];
      return '<h4>'+esc(st.fn)+' '+(st.ob?link('item',st.ob):'')+'</h4>'+
        (st.cond?.length?'<p>'+esc(st.cond.join(' · '))+'</p>':'')+
        (st.lines||st.say||[]).map(quote).join('')+
        (output.length?'<p>涉及 '+output.join('、')+'</p>':'');
    }).join('')+src(f+'.c'),n.pageSlug)).join(''));
  page('tales','江湖剧情档案','传说、限时大事与人物支线分卷阅读。游戏把故事分给不同脚本，读者可以从戏文追到事件与实物。',
    entry('王盘山与万安寺 · 两条线如何相遇','<p>一条线从北京海港出发，另一条从黄土路进入。四轮比武过后，两件神兵才有在同一个人手中相遇的可能。</p>'+
      '<ol>'+d.journeys.blades.steps.map(([t,n,f])=>'<li><b>'+esc(t)+'</b>　'+esc(n)+(f?' · '+link('room',f):'')+'</li>').join('')+'</ol>'+a('blades.html','续读 · 断刃里的帛绢'))+
    entry('沿着人物与江湖记号读',a('encounters.html','人物支线与分岔')+' · '+a('../story/marks.html','记号与后续事件')+' · '+a('../story/quests.html','师门与随机任务')+' · '+a('../story/events.html','限时事件年历'))+
    '<h2>天地间的消息</h2>'+d.myth.events.map(x=>row(esc(x.name),esc(x.when)+' · '+link('room',x.room)+' · '+src(x.source))).join('')+
    '<h2>奇遇剧场 · '+stories.length+' 篇</h2>'+stories.join(''));
}

// 小说侧只写导读，链接至对应作品的外部梗概。人物按人工选定的名单反查，保留同名脚本。
export const novels=[
  ['feihu','飞狐外传','飛狐外傳','少年胡斐在行走江湖时结识袁紫衣和程灵素。','游戏将三人分置于不同的人物目录，胡家刀法和拳法则各自成卷。','胡斐 袁紫衣 程灵素 苗人凤','hujia-daofa hujia-quan',''],
  ['xueshan','雪山飞狐','雪山飛狐','胡一刀与苗人凤的旧事，经由山庄中不同人物的回忆逐渐拼出。','本作与《飞狐外传》共享人物。游戏留有父子两份独立记录，不按小说叙事年代分开。','胡一刀 苗人凤 胡斐 平四','hujia-daofa',''],
  ['liancheng','连城诀','連城訣','狄云身陷囹圄后结识丁典，神照功与两人的生死密切相关。','从两份狄云脚本出发，可以读到游戏以「神照经」为名的技能。','狄云 丁典 戚芳 血刀老祖','shenzhaojing xue-dao','xuedao'],
  ['tianlong','天龙八部','天龍八部_(小說)','段誉、乔峰与虚竹的不同际遇，把大理、丐帮和逍遥派串起。','游戏把六脉神剑拆为六门子剑法，再以演练合成，详见武学卷。','段誉 乔峰 萧峰 虚竹 王语嫣 慕容复 鸠摩智 阿紫 李秋水 丁春秋 天山童姥','six-finger lingbo-weibu beiming-shengong','dali tianlongsi yanziwu lingjiu xingxiu'],
  ['shediao','射雕英雄传','射鵰英雄傳','郭靖与黄蓉相遇之后，江南七怪、桃花岛和丐帮的故事逐渐交汇。','在洪七公的闲话里，蓉儿与叫化鸡一同出现。桃花岛主的问答则保留了父亲的口吻。','郭靖 黄蓉 黄药师 洪七公 欧阳锋 欧阳克 韩小莹 周伯通 丘处机 梅超风','dragon-strike dagou-bang','taohua guiyun baituo'],
  ['baima','白马啸西风','白馬嘯西風','李文秀幼年失去双亲，高昌迷宫的地图牵出大漠中的往事。','下列人名仅按明确角色检索。仅见「白马」或「大漠」不足以认定收录了这条故事。','李文秀 苏普 华辉 计老人','',''],
  ['luding','鹿鼎记','鹿鼎記','韦小宝自扬州入京，在宫廷与天地会之间周旋。','两处初始场景各留有韦小宝。由陈近南再读到神龙岛，可见不同势力如何被拆成独立地点和人物。','韦小宝 陈近南 康熙 鳌拜 洪安通 苏荃 曾柔','ningxue-shenzhao shenxing-baibian','city beijing shenlong'],
  ['xiaoao','笑傲江湖','笑傲江湖','令狐冲出身华山，风清扬传剑与他后来结识的各派人物共同改变了他的命运。','独孤九剑的固定招式里写入五岳剑法，梅庄密道则把吸星大法的线索落在桌下和牢房中。','令狐冲 任盈盈 风清扬 岳不群 左冷禅 任我行 东方不败 向问天 曲洋 刘正风','lonely-sword xixing-dafa huashan-sword','huashan meizhuang heimuya hengshan henshan songshan taishan'],
  ['shujian','书剑恩仇录','書劍恩仇錄','乾隆年间，陈家洛与红花会群雄卷入朝廷和江湖的纷争。','杭州目录下的红花会脚本保留了多位当家的姓名。骆冰的绰号也恰好是另一部小说的书名。','陈家洛 霍青桐 骆冰 文泰来 周仲英 李沅芷 陆菲青','','hangzhou'],
  ['shendiao','神雕侠侣','神鵰俠侶','杨过与小龙女的故事从古墓走向襄阳，郭靖夫妇再次出现。','查阅古墓里的玉蜂浆与玉蜂针，再对读两份同名的玉女剑法，能看见物件和武学各自的版本。','杨过 小龙女 李莫愁 郭靖 黄蓉 郭襄 金轮法王','yunu-sword yunv-jian yunv-xinjing xuantie-jian','gumu xiangyang'],
  ['xiake','侠客行','俠客行','石破天偶得玄铁令，后来又与侠客岛上的石刻结下机缘。','游戏把不识字写成石室参悟的条件。同名玄铁令在两个目录各有一份。','石破天 石中玉 谢烟客 龙岛主 木岛主','taixuan-gong','motianya xiakedao'],
  ['yitian','倚天屠龙记','倚天屠龍記','王盘山的扬刀立威、张翠山与殷素素的相遇，以及张无忌从白猿腹中得到经书，分属两代人的经历。','游戏另写了闯入藏经阁、撕碎佛经后发现九阳真经的奇遇。两条线索可以对读，不能混作同一段原著。','张翠山 殷素素 张无忌 张三丰 谢逊 周芷若 赵敏 胡青牛 杨逍 殷天正','jiuyang-shengong qiankun-danuoyi taiji-quan','wudang mingjiao emei tulong'],
  ['bixue','碧血剑','碧血劍','袁承志的身世与复仇串起华山门下和金蛇郎君的旧事。','从穆人清、归辛树的师承记录，可以转到金蛇剑、掌、锥三种武学。','袁承志 穆人清 归辛树 归钟 温青青 夏雪宜','jinshe-jian jinshe-zhang jinshe-zhui','huashan jinshe'],
  ['yuanyang','鸳鸯刀','鴛鴦刀','围绕一对宝刀的争夺，萧中慧、袁冠南等人被卷入同一场风波。','骆冰的绰号恰为「鸳鸯刀」，她属于《书剑恩仇录》的人物线。绰号不作本篇宝刀的收录证据。','萧中慧 袁冠南 林玉龙 任飞燕 卓天雄','',''],
  ['yuenu','越女剑','越女劍','吴越争衡之际，范蠡遇见剑术出众的阿青。','游戏里有越女剑术，也有绰号「越女剑」的韩小莹；后者见于《射雕英雄传》，与阿青分开辨认。','阿青 范蠡 西施','yuenv-jian',''],
];

function literature({d,page,entry,row,link,a}) {
  const links={
    shediao:[['voices.html#kungfu-class-gaibang-hong','洪七公的闲话']],
    xiaoao:[['../guide/path-plum.html','梅庄密道']],
    tianlong:[['../guide/path-six-finger.html','六剑合一']],
    xiake:[['poem.html','二十四石室'],['../guide/path-taixuan-gong.html','石室与太玄功']],
    yitian:[['legend-jiuyang.html','九阳奇遇'],['blades.html','刀剑特展'],['tales.html','王盘山与万安寺']],
    yuanyang:[['novels.html#shujian','另见骆冰']],
    yuenu:[['novels.html#shediao','另见韩小莹']],
  };
  const objects={
    shendiao:['/d/gumu/obj/fengjiang','/d/gumu/obj/yfzhen'],
    xiake:['/d/xiakedao/obj/xuantie','/d/tulong/tulong/obj/xuantie-ling'],
    yitian:['/d/tulong/obj/yitianjian','/d/tulong/obj/tulongdao','/clone/book/jiuyang-book'],
    bixue:['/d/jinshe/obj/jinshe-jian'],
  };
  const fixedPeople=Object.entries(d.npcs).filter(([,n])=>!n.rand);
  const label=(t,list)=>list.length?'<p><b>'+t+'</b>　'+list.join('、')+'</p>':'';
  const byPerson=new Map();
  const chapters=novels.map(([id,title,ref,book,game,names,skills,regions])=>{
    const people=fixedPeople.filter(([,n])=>names.split(' ').includes(n.name));
    for(const [f] of people){
      if(!byPerson.has(f)) byPerson.set(f,[]);
      byPerson.get(f).push(a('#'+id,title));
    }
    const cited=people.map(([f,n])=>link('npc',f,n.name+(people.filter(([,o])=>o.name===n.name).length>1?' · '+f.split('/')[2]:'')));
    return entry('《'+title+'》','<p><b>小说线索</b>　'+esc(book)+' '+a('https://zh.wikipedia.org/wiki/'+encodeURIComponent(ref),'作品梗概 ↗')+'</p>'+
      '<p><b>游戏对照</b>　'+esc(game)+'</p>'+
      (cited.length?label('人物',cited):'<p>所查姓名未命中固定人物表（'+esc(names)+'）。未据此判断其他脚本有无提及。</p>')+
      label('武学',skills.split(' ').filter(k=>d.skills[k]).map(k=>a('art-'+d.skills[k].pageSlug+'.html',d.skills[k].name)))+
      label('地点',regions.split(' ').filter(k=>d.regions[k]).map(k=>a('world-'+k+'.html',d.regions[k].name)))+
      label('器物',(objects[id]||[]).map(f=>link('item',f)))+label('延伸阅读',(links[id]||[]).map(([url,t])=>a(url,t))),id);
  });
  page('novels','金庸作品与游戏对照','以十五部作品为线索选读。小说侧为编者概述，各篇附中文维基百科梗概供核对，未做版本校勘。游戏侧按指定姓名与脚本路径关联；同名条目、跨书登场和仅借用名称分别标明。',
    '<p>'+novels.map(([id,t])=>a('#'+id,t)).join(' · ')+'</p><h2>同一人物，几部小说</h2>'+
    entry('各书选录的固定人物数',novels.map(([id,t,,,,names])=>{
      const count=new Set(fixedPeople.filter(([,n])=>names.split(' ').includes(n.name)).map(([,n])=>n.name)).size;
      return '<div class="stat-row">'+a('#'+id,t)+'<meter max="12" value="'+count+'"></meter>'+count+' 人</div>';
    }).join('')+'<p>按本页人工选录名单与固定姓名交集计数，同名只计一次。未覆盖整部小说。</p>')+
    [...byPerson].filter(([,v])=>v.length>1).map(([f,v])=>row(link('npc',f),v.join(' · '))).join('')+
    '<h2>逐书对读</h2>'+chapters.join(''));
}

export function writeCollections(context) {
  readings(context);
  world(context);
  tales(context);
  museum(context);
  literature(context);
}

function readings({d,page,row,entry,link,quote,src,a,read}) {
  const cliff='/d/xiakedao/shibi';
  const verse=f=>(d.rooms[f]?.d||[]).find(([t])=>t.includes('石壁'))?.[1];
  const chambers=Object.keys(d.rooms).filter(f=>/^\/d\/xiakedao\/shiroom\d\d$/.test(f)).sort();
  page('poem','侠客行 · 一首诗的二十四间石室','岛上的石壁先写全诗，每进一室，诗句又配上图画或注解。这里按房间编号排列，保留游戏中的字形和观摩提示。',
    entry(link('room',cliff),'<pre class="old-screen">'+esc(verse(cliff))+'</pre>'+src(cliff+'.c'))+
    chambers.map(f=>entry('第 '+Number(f.slice(-2))+' 室 · '+link('room',f),quote(verse(f)||d.rooms[f].lg)+src(f+'.c'))).join('')+
    '<p>'+a('novels.html#xiake','对读《侠客行》')+' · '+a('art-taixuan-gong.html','太玄功')+'</p>');

  const file='/adm/daemons/combatd.c';
  const combat=read(file).split('\n');
  const lines=pattern=>combat.map((t,i)=>[t.trim(),i+1]).filter(([t])=>pattern.test(t));
  const first=combat.findIndex(t=>t.startsWith('string damage_msg('));
  const last=combat.findIndex(t=>t.startsWith('int valid_power('));
  const groups=[];
  let chapter;
  for(let i=first;i<last;i++) {
    const t=combat[i].trim();
    const name=t.match(/^case "([^"]+)":/);
    if(name && chapter && !chapter.parts.length) chapter.title+='、'+name[1];
    else if(name||i===first||t==='default:'||t.startsWith('string eff_status_msg(')){
      chapter={title:name?.[1]||(i===first?'未造成伤害':t==='default:'?'其他伤害 · 拼接片段':'旁观者看见的伤势'),parts:[],line:i+1};
      groups.push(chapter);
    }
    if(/^(?:if|return|str\s*=)/.test(t)&&/[一-龥]/.test(t)) chapter.parts.push(t);
  }
  page('injury','一剑之后 · 伤势原文','战斗脚本把不同程度的伤害写成一系列短句。逐类保留判断和模板，按源码自上而下阅读。含受伤和死亡描写。',
    groups.map(g=>entry(esc(g.title),'<pre>'+esc(g.parts.join('\n'))+'</pre>'+src(file,g.line))).join('')+
    entry('死亡消息的动词', [...new Set(lines(/msg\s*\+=\s*".*死了"/).map(([t])=>esc(t)))].join('<br>')+'<p>'+src(file)+'</p>'));
  page('design','江湖如何运转','从三个小问题读老式文字游戏的设计。导读根据当前脚本整理，原始文件与规则页可分别查阅。',
    entry('一笔钱如何变成三种货币','<p>价钱可以只存一个铜钱数。钱庄显示一万零一百零一铜时，依次取出一金、一银，最后剩一铜。交易里的汉字写法还会在单位之间补一个「又」。</p>'+
      src('/adm/daemons/moneyd.c',6)+' · '+a('../rule/trade.html','交易与物价'))+
    entry('谁在记住一场打斗','<p>战斗程序把杀伤玩家和打倒人物分开记录，另有按日期维护的计数。死亡还会通知技能和随身物件分别处理损失。</p>'+
      src(file,12)+' · '+src(file,1883)+' · '+a('injury.html','伤势原文')+' · '+a('../guide/death.html','死亡规则'))+
    entry('一段关系怎样留在江湖里','<p>人物称谓可以写在出场白里，玩家之间的婚配、结义和师徒则有各自的指令和条件。对读三组规则，看看谁能发起、由谁见证、关系怎样解除。</p>'+
      a('../rule/marry.html','婚配')+' · '+a('../rule/swear.html','结义')+' · '+a('../rule/school.html','师徒'))+
    entry('时间与经验的限制','<p>经验制约技能等级，日常活动又按时辰开放。把技能上限、挂机指令和一天的活动排在一起，可以看到游戏怎样安排成长节奏。</p>'+
      a('../rule/exp.html','升级')+' · '+a('../rule/auto.html','挂机规则')+' · '+a('../story/events.html','活动时刻')));
  const people=Object.entries(d.npcs).filter(([,n])=>!n.rand);
  const ranking=(t,value)=>entry(t,'<ol>'+people.map(([f,n])=>[f,value(n)]).filter(([,v])=>Number.isFinite(v)&&v>0).sort((a,b)=>b[1]-a[1]).slice(0,10)
    .map(([f,v])=>'<li>'+link('npc',f)+'　'+v.toLocaleString('zh-CN')+'</li>').join('')+'</ol>');
  page('portraits','江湖人物小榜','只取本次导出中没有随机姓名标记的记录。按单项分别列前十，数值可能随脚本变化，不能据此断定胜负或身份。',
    ranking('实战经验',n=>n.exp)+ranking('气血',n=>n.qi)+ranking('武学与知识门数',n=>Object.keys(n.sk||{}).length)+
    ranking('可问话题数',n=>n.qa?.length)+ranking('货架上不同物件数',n=>new Set(n.sell).size)+
    row('脚本标记主动攻击',people.filter(([,n])=>n.hostile).map(([f])=>link('npc',f)).join('、'))+
    entry('同名与未接通的记录',a('../tool/samenpcs.html','同名人物对照')+' · '+a('lost-npc.html','未接通人物档案')));
}
