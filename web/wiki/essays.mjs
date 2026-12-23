// 导读中的引文从本次导出读取，避免用后写的文字冒充当年对白。
export function writeEssays({d,page,a,quote,entry,link,src}){
  const entries=[];
  const room=f=>quote(d.rooms[f].lg)+link('room',f);
  const person=f=>quote(d.npcs[f].long)+link('npc',f);
  const object=f=>quote(d.items[f].long)+link('item',f);
  const shelf=(k,t)=>a(k+'.html',t);
  const essay=(slug,title,intro,one,x,two,y,after)=>entries.push({slug:'essay-'+slug,title,intro,
    body:entry(one,x)+entry(two,y)+entry('循线再读',after)});
  essay('yangzhou','一个普通人在扬州城的一天','沿城中三处景物虚拟一次散步。一天的顺序是编者安排，场景取自房间原文。',
    '清早，看树','走到城中心，八个方向的路一起摆在眼前。偏偏描写把视线往下引，停在榕树根的一个洞口。要不要钻进去，成了这趟散步的第一道选择。'+room('/d/city/guangchang'),
    '午后，听闲话','春来茶馆的客人有远有近。高声谈笑的人谁都听得见，交头接耳的人却让人想凑过去。天晚再回客栈，掌柜从没露面，连住处也带着一个谜。'+room('/d/city/chaguan')+room('/d/city/kedian'),
    shelf('merchant','去茶房会会戚老板'));
  essay('flowers','从江南到大理，文字里的一次远行','两座城相隔很远。把两段风景接起来，只需翻一页。',
    '钱塘，赶一次潮','杭州的江岸给出一个日期。潮水还没来，读者已经在心里给眼前的江面添上了一层声音。'+room('/d/hangzhou/qiantang'),
    '大理，停在园门','到了王府茶花园，叙述忽然很近。人的脸朝东，库房和厢房还在视野里。一个「进」字，春色就从远景变成了一扇门。'+room('/d/dali/chahua1'),
    shelf('world-hangzhou','杭州卷')+' · '+shelf('world-dali','大理卷'));
  essay('peaks','天下名山，怎样把高写出来','峨嵋与华山都有一个很高的峰顶，作者给了两种看法。',
    '站在云上','金顶先借诗写天，再把人的眼睛带到山下。读到群峰时，方才仰头看山的人已经站在群山之上。'+room('/d/emei/jinding'),
    '把天刻在石头上','落雁峰上先遇见的是前人题字。抬袖就能拂到星星，山有多高便不必再量。'+room('/d/huashan/luoyan'),
    shelf('stone','各处题刻')+' · '+shelf('sky','天气与时辰'));
  essay('shaolin','少林寺的书架之间','少林目录有 '+d.regions.shaolin.rooms.length+' 处地点。只读一座楼的上下两层，也能看出空间的变化。',
    '一楼，只容一人','一排排书架逼到头顶，书桌又长达数丈。房间没有标尺寸，作者拿一个人的肩宽当尺。'+room('/d/shaolin/cjlou'),
    '二楼，终于开窗','楼上的书架数得过来，矮几、风和闭目的老僧让紧张的步子慢下来。这个地方终于让人坐得住了。'+room('/d/shaolin/cjlou1'),
    shelf('land-shaolin','少林全卷')+' · '+shelf('legend-jiuyang','另一个藏经阁故事'));
  essay('below','藏在地下的江湖','同样走进地道，有时读见几代人的工夫，有时只想快点出去。',
    '短短一句话','这段暗道没有尺寸。几代人挖出来的路压在一句话里，读者只能从时间猜它的长度。'+room('/d/gaibang/bjandao1'),
    '两根火把','梅庄的地道多给了两点亮光。火把照亮了画，叙述者偏偏嫌画难看，还替你决定要加快脚步。'+room('/d/meizhuang/didao3'),
    shelf('world-gaibang','丐帮的出口')+' · '+shelf('land-meizhuang','梅庄密道'));
  essay('robes','张三丰和他的七个弟子','师徒都穿灰道袍。写衣服的人，先用干净与否把他们分开。',
    '一件污秽的道袍','先报开山鼻祖的身份，再让人看那身不讲究的衣服，最后才写满脸红光。读者一眼就记住了这位百岁老人。'+person('/kungfu/class/wudang/zhang'),
    '一件干净的灰袍','宋远桥也满脸红光，出场白却在末尾收住，落在「沉默寡言」上。并排读七个人，才发现相似的句式里每人都留了一点不同。'+person('/kungfu/class/wudang/song'),
    shelf('people','七侠出场白')+' · '+shelf('network','展开师承'));
  const feng='/kungfu/class/huashan/feng';
  essay('feng','风清扬究竟会多少种武功','他的脚本里有 '+Object.keys(d.npcs[feng].sk).length+' 条技能记录，里面还有读书写字。',
    '先看一张脸','他一露面，描写先带出华山的往事。人物表里的数字解释不了这份神色。'+person(feng),
    '再看三项并列的数字','基本剑法、华山剑法和独孤九剑都记为 280 级。一个是基本功，另两个有各自的出招表。同一个数字无法回答他愿意教谁。<p>'+Object.keys(d.npcs[feng].sk).map(id=>link('skill',id)).join('、')+'</p>',
    shelf('art-lonely-sword','独孤九剑的招式原文'));
  essay('chicken','洪七公惦记的那只鸡','在这个江湖里，一道菜能从丐帮的闲话走到知府师爷的问答里。',
    '他先想起谁','老爷子先叹口气，接着才说出做菜人的名字。光看物品目录，读不出这个「再」字里藏的那一顿饭。'+quote(d.npcs['/kungfu/class/gaibang/hong'].chat.find(t=>t.includes('叫化鸡')))+link('npc','/kungfu/class/gaibang/hong'),
    '有人开始谈天气','拿同样三个字去问谭友纪，脚本备下的回答之一却绕到了天气上。至于菜本身，留下了下面几份同名记录。'+quote(d.npcs['/d/city/npc/shiye'].qa.find(q=>q.k==='叫化鸡').a)+link('npc','/d/city/npc/shiye')+
    Object.entries(d.items).filter(([,i])=>i.name==='叫化鸡').map(([f])=>'<p>'+link('item',f,f)+'</p>').join(''),
    shelf('voices','街头闲话'));
  essay('zhang','江湖里为什么有两个张翠山','同一个名字在剧情和门派中各占一份文件，出场要交代的事情也不同。',
    '先看年纪','扬刀立威会场里的青年，作者用一个转折把清瘦和剽悍写在同一句里。'+person('/d/tulong/tulong/npc/zhang'),
    '先看师父','到了武当，第一句话就报上排行。两份脚本各自承担一个场景，不能直接拿来排人物年表。'+person('/kungfu/class/wudang/shan'),
    shelf('tales','扬刀立威')+' · '+a('novels.html#yitian','小说对照'));
  essay('absent','没有固定位置的人，怎样留在江湖','一个人写好了容貌，未必就能在街上遇见。要分清一份人物文件和一个真实的出场机会。',
    '一位精明的掌柜','北京当铺老板的文件只有一笔简短的肖像。静态扫描没找到让这份脚本出场的常规入口。'+person('/d/beijing/npc/dangpuzhang'),
    '在别人嘴里找人','另一些人物可能只在某段问话中被叫到。名字会重，外号也会重。先读说话人的原句，再判断他指的究竟是谁。'+quote(d.npcs['/kungfu/class/gaibang/hong'].chat[0]),
    shelf('lost-npc','未接通人物')+' · '+shelf('relations','谁提到了谁'));
  essay('missile','武侠游戏为什么会出现核子飞弹','物品文件里的小玩笑，给两种相距很远的时代搭了座桥。',
    '新版本','这里有个程序员很熟悉的说法。它把一种现代物品认作江湖暗器的下一次更新。'+object('/clone/gift/feidan'),
    '另一种推销词','第二份说明煞有介事地谈起价格和购买人群。文件能证明这些玩笑存在，至于哪一年为何写入，现有证据说不清。'+object('/clone/gift/feimao'),
    shelf('curios','奇闻录'));
  essay('code','程序员怎样写出一个江湖','只需要留意两种动词，写下一个出口，以及把出口删掉。',
    '写下','中央广场把几条大街长期列在出口表。每当读者选择一个方向，程序便知道下一个地点要从哪里读。'+room('/d/city/guangchang'),
    '删掉','侠客岛的一条南路却只有五秒寿命。屏风开时增加一个出口，定时函数又删掉它。一个房间因此有了两种读法。'+room('/d/xiakedao/dating')+src('/d/xiakedao/dating.c',55),
    shelf('mechanics','程序原理馆'));
  essay('lost','一本失去师门线索的剑谱','如果一门剑法留下了完整的出招描写，却查不到传授入口，它还算不算江湖的一部分？',
    '情投意合','痴心情长剑的第一招，落在一个微笑和一抖手腕上。'+quote(d.skills['chixin-jian'].st.act[0].a)+link('skill','chixin-jian'),
    '空白也是记录','未接通清单说的是本次扫描能追到哪里。它不能证明开发者删掉了某个门派，也不能用来杜撰一段失传史。把招式和缺失的入口放在同一页，两边的证据都留下了。',
    shelf('art-chixin-jian','读全套招式')+' · '+shelf('lost-skill','其他未接通武功'));
  essay('map','从字符地图到网页地图','一个地名错了，应该相信地图标题，还是相信山里的路？',
    '两张旧图','打开两幅图，一幅写衡山，一幅写恒山。地图脚本的名称表却给两个目录都填了恒山。<p>'+shelf('map-ss','南岳旧图')+' · '+shelf('map-ns','北岳旧图')+'</p>',
    '回到现场','衡阳城和北岳殿分别留在两组脚本里。地名、建筑和旧图放在一起，才有理由在今天的网页上把两山分开。'+room('/d/henshan/hengyang'),
    shelf('atlasbook','古地图收藏馆'));
  essay('time','一个不会结束的文字世界','人物下线后，下一次还会遇到暮色、潮水与一场不知何时才能轮到自己的奇遇。',
    '江岸等潮','房间说明里的潮水年年都在同一个日子。真正让水动起来的，是另一份专管事件的文件。'+room('/d/hangzhou/qiantang')+src('/adm/daemons/event/qiantang.c'),
    '原地重读','再回同一处，天色已经变了。游戏写下的句子有限，读者每次碰到它们的次序却各不相同。'+quote(d.nature.phases.map(x=>x.msg).join('　')),
    shelf('sky','从午夜再读一遍'));
  const series=['江湖漫游','人物故事','游戏考古'];
  const nav=i=>a(entries[i].slug+'.html',entries[i].title);
  entries.forEach(({slug,title,intro,body},i)=>page(slug,title,series[Math.floor(i/5)]+' · '+(i%5+1)+'　'+intro,body+
    '<p class="essay-nav">'+(i?'上一篇　'+nav(i-1):'')+'　'+shelf('essays','全目')+'　'+(i+1<entries.length?'下一篇　'+nav(i+1):'')+'</p>'));
  page('essays','精选文章','三辑十五篇。引文来自游戏记录，散步顺序、人物对读与赏析为编者撰写。',series.map((t,j)=>'<h2>'+t+'</h2>'+entries.slice(j*5,j*5+5).map((e,i)=>entry(nav(j*5+i),e.intro)).join('')).join(''));
  return entries.map(e=>[e.slug,e.title]);
}
