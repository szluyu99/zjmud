import {fieldGuide} from './field.mjs';
import {writeGazette} from './gazette.mjs';
import {volumes as makeVolumes} from './volumes.mjs';
// 阅读专题只使用本次导出的世界数据。源码摘录单独生成，避免把整本原文塞进首屏数据。
import { halls, writeAnthology } from './anthology.mjs';
import { editions, writeCollections, novels } from './collections.mjs';
import { writeExhibits, exhibits } from './exhibits.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { esc, cut, layout, absUrl, GITHUB_REPO } from './static-shell.mjs';
import { actionRows } from './extra.mjs';

const a = (href, label) => '<a href="' + esc(href) + '">' + esc(label) + '</a>';
const revision = (() => {
  if (/^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA || '')) return process.env.GITHUB_SHA;
  try { return execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim(); }
  catch { return 'main'; }
})();
const src = (file, line) => a(GITHUB_REPO + '/blob/'+revision+'/games/zjmud/mudlib' + file + (line ? '#L'+line : ''), file + (line ? ' · '+line : ''));
const quote = t => '<blockquote class="ink-text">' + esc(t) + '</blockquote>';
const entry = (head, body, id='') => '<section class="folio"' + (id ? ' id="'+esc(id)+'"' : '') + '><h3>'+head+'</h3>'+body+'</section>';
const group = (list, key) => {
  const groups = new Map();
  for (const row of list) {
    const k = key(row);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(row);
  }
  return [...groups].sort(([x],[y]) => x.localeCompare(y,'zh'));
};
const routes = { index:'江湖藏书阁', people:'人物志', arts:'武学大典', relics:'源码考古', prose:'原文选集', ...Object.fromEntries(Object.entries({...editions,...exhibits}).map(([k,[title]])=>[k,title])) };
const volumes = [a('index.html','总目'),a('field.html','江湖行旅'),...halls.map(([k,t])=>a('hall-'+k+'.html',t)),a('essays.html','精选文章')].join('　');
const clean = t => t.replace(/\\n/g,'\n').replace(/\\t/g,' ').replace(/\$[A-Z]+\$/g,'').trim();

// 仅将明确写在外貌描述里的师承列为事实。重名不猜。
export function portraits(d) {
  const names = new Map(group(Object.entries(d.npcs).filter(([,n])=>!n.rand), ([,n])=>n.name));
  const edges = new Map();
  const add = (f,to,label,evidence) => {
    if (!edges.has(f)) edges.set(f,[]);
    edges.get(f).push({to,label,evidence});
  };
  for (const [f,n] of Object.entries(d.npcs)) {
    if (n.rand) continue;
    const line = (n.long || '').split('。')[0].replace(/\s/g,'');
    const m = line.match(/([\u4e00-\u9fff]{2,6})的([大二三四五六七八九十小关门亲传入室]{0,3}弟子)/);
    if (!m) continue;
    const master = [...names.keys()].filter(k => k.length >= 2 && m[1].endsWith(k)).sort((x,y)=>y.length-x.length)[0];
    if (!master || names.get(master).length !== 1) continue;
    const id = names.get(master)[0][0];
    if (id === f) continue;
    add(id,f,m[2],line); add(f,id,'师父',line);
  }
  // 对应到明确的脚本，不将同名的其他版本自动合并。
  const family = [
    ['/kungfu/class/taohua/huang','/kungfu/class/taohua/rong','女儿','父亲','桃花岛主的独生女儿'],
    ['/kungfu/class/wudang/song','/kungfu/class/wudang/xiaosong','儿子','父亲','宋远桥的儿子'],
    ['/d/henshan/npc/liu','/d/henshan/npc/liufuren','夫人','丈夫','刘正风的夫人'],
    ['/d/henshan/npc/liu','/d/henshan/npc/liujing','女儿','父亲','刘正风的女儿'],
    ['/d/henshan/npc/liu','/d/henshan/npc/liuqin','儿子','父亲','刘正风的最宠爱的小儿子'],
  ];
  for (const [f,to,forward,back,phrase] of family) {
    const line=d.npcs[to]?.long?.split('。')[0];
    if(!d.npcs[f] || !line?.includes(phrase)) continue;
    add(f,to,forward,line); add(to,f,back,line);
  }
  return edges;
}

export function writeArchive(d, gameId, out, mudlib) {
  const dir = path.join(out,'wiki/archive');
  fs.mkdirSync(dir,{recursive:true});
  const books=makeVolumes(dir);
  const urls=[], docs=[], index=[], picks=[];
  const read = f => fs.readFileSync(path.join(mudlib,f),'utf8');
  const link = (type,k,label) => {
    const obj = d[type+'s'][k];
    return obj?.pageSlug ? a('../p/'+gameId+'/'+type+'/'+obj.pageSlug+'.html',label || obj.name || obj.s) : esc(label || k);
  };
  const npc = f => link('npc',f);
  const backlinks=new Map(), facets=new Map(), names=new Map(), subjects=new Map();
  for (const [kind,block] of Object.entries({room:d.rooms,npc:d.npcs,skill:d.skills,item:d.items})) {
    for (const [f,obj] of Object.entries(block)) {
      const tags=new Set();
      if(kind==='npc' && obj.fam?.n && !obj.randFam && !obj.rand)tags.add('门派 · '+obj.fam.n);
      const places=kind==='room'?[f]:kind==='npc'?obj.at:kind==='item'?obj.found:[];
      for(const loc of places){
        const rg=d.regions[loc.split('/')[2]];
        if(rg)tags.add('地域 · '+rg.name);
      }
      for(const [,title,,,,names,skills] of novels){
        if((kind==='npc'&&!obj.rand&&names.split(' ').includes(obj.name))||(kind==='skill'&&skills.split(' ').includes(f)))tags.add('作品 · '+title);
      }
      names.set('p/'+gameId+'/'+kind+'/'+obj.pageSlug+'.html',obj.name||obj.s);
      facets.set('p/'+gameId+'/'+kind+'/'+obj.pageSlug+'.html',[...tags]);
    }
  }
  const textOf = html=>html.replace(/<[^>]*>/g,' ').replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
  const page = (slug,title,desc,body,filter=true) => {
    const p = 'archive/'+slug+'.html';
    // 沿每则档案定位，不再只索引整卷开头。已有锚点保持原样。
    let order=0;
    body=body.replace(/<(section|div) class="folio"(?: id="([^"]+)")?>/g,(_,tag,id)=>
      '<'+tag+' class="folio" id="'+(id||'part-'+(++order))+'">');
    for(const part of body.split(/(?=<(?:section|div) class="folio" id=")/)){
      const id=part.match(/^<(?:section|div) class="folio" id="([^"]+)"/)?.[1];
      const dest=p+(id?'#'+id:'');
      const heading=textOf(part.match(/^<[^>]*><(?:h3|b)>(.*?)<\/(?:h3|b)>/s)?.[1]||'');
      const x=textOf(part);
      const tags=new Set();
      if(slug==='novels' && heading.startsWith('《'))tags.add('作品 · '+heading.slice(1,-1));
      if(slug==='history'||slug==='signs')for(const year of x.match(/\b(?:19[89]\d|20[012]\d)\b/g)||[])tags.add('旧注年份 · '+year);
      for(const m of part.matchAll(/href="\.\.\/(p\/zjmud\/(?:npc|skill|item|room)\/[\w-]+\.html)"/g)){
        if(!subjects.has(p))subjects.set(p,new Set());
        subjects.get(p).add(names.get(m[1]));
        for(const tag of facets.get(m[1])||[])tags.add(tag);
        if(!backlinks.has(m[1]))backlinks.set(m[1],new Map());
        backlinks.get(m[1]).set(dest,title+(heading?' · '+cut(heading,22):''));
      }
      if(x)docs.push({n:title+(heading?' · '+cut(heading,42):''),k:'藏书阁',p:dest,x,tags:[...tags]});
    }
    books.collect(slug,title,desc,body);
    const tools = '<div class="folio-bar" hidden>' +
      (filter ? '<input type="search" aria-label="筛选本卷" placeholder="在本卷中查找…"><button type="button" data-pick>随机读一则</button><small aria-live="polite"></small>' : '') +
      '<button type="button" data-ink aria-pressed="false">终端配色</button></div>';
    const section=halls.find(([key,,,slugs])=>slug==='hall-'+key||slugs.split(' ').includes(slug));
    const seal=section?'<small class="book-seal">'+section[1].slice(0,2)+'</small>':'';
    const references=[...new Set([...body.matchAll(/href="(\.\.\/p\/zjmud\/(?:room|npc|item|skill)\/[\w-]+\.html)">([^<]+)<\/a>/g)].map(m=>a(m[1],m[2])))];
    const adjacent=references.length?'<h3>循文漫游</h3>本卷提到的条目　'+references.slice(0,4).join('　'):'';
    const html = '<article class="collection">'+seal+'<h1>'+esc(title)+'</h1><p class="lead">'+esc(desc)+'</p><div class="shelves">'+volumes+'</div>'+tools+body+(adjacent?'<nav class="shelves">'+adjacent+'</nav>':'')+'</article>';
    fs.writeFileSync(path.join(dir,slug+'.html'),layout({path:p,gameId,title,desc,made:d.made,body:html,
      crumbs:[{name:'书剑江湖百科',to:''},...(slug==='index'?[]:[{name:routes.index,to:'archive/index.html'}]),{name:title}]}));
    urls.push(absUrl(p));
    index.push({n:title,k:'专题',p,d:desc});
    docs.push({n:title,k:'专题',p,x:desc});
  };
  const people=Object.entries(d.npcs);
  const master='/kungfu/class/wudang/zhang';
  const ties=portraits(d);
  const pupils=(ties.get(master)||[]).sort((x,y)=>'大二三四五六七'.indexOf(x.label[0])-'大二三四五六七'.indexOf(y.label[0]));
  const row = (title,html) => '<div class="folio"><b>'+title+'</b>　'+html+'</div>';
  const wudang = '<h2>武当七侠的出场白</h2><p>七名弟子的出场白都先写师承，再各自落笔。宋远桥与张三丰同穿灰袍，一件干净，一件污秽。点开名字，细看七侠的年貌与神态。</p>' +
    entry(npc(master)+' · 师父',quote(d.npcs[master].long)) +
    pupils.map(x=>entry(x.label+' · '+npc(x.to),quote(d.npcs[x.to].long))).join('');
  const variants = group(people.filter(([,n])=>!n.rand),([,n])=>n.name).filter(([,v])=>v.length>1);
  const same = variants.find(([name])=>name==='张翠山')?.[1] || [];
  page('people',routes.people,'翻读人物原文，沿门派、师承和同名档案寻找另一面。每个名字都通往人物详页。',row(a('portraits.html','江湖人物小榜'),'从实战经验到武学与问答记录')+wudang+
    '<h2>两处张翠山</h2><p>一份在武当人物目录，另一份在扬刀立威的剧情目录。同名脚本分别保留，不能据此推断故事先后。</p>'+
    same.map(([f,n])=>entry(npc(f),quote(n.long)+src(f+'.c'))).join('')+
    '<h2>家人与师承</h2><p>沿人物描述里明写的称谓往下读。点开名字可查同场人物和问答。同门、同名或在对白中被提到，单凭这些线索无法确认亲属或师承。</p>'+
    [...ties].map(([f,edges])=>entry(npc(f),'<ul class="kin">'+edges.map(x=>'<li>'+esc(x.label)+'　'+npc(x.to)+'<br><small>'+esc(x.evidence)+'</small></li>').join('')+'</ul>')).join('')+
    '<h2>闲话里的洪七公</h2>'+entry(npc('/kungfu/class/gaibang/hong'),d.npcs['/kungfu/class/gaibang/hong'].chat.slice(0,3).map(quote).join('')+
      '<p>从「蓉儿」再读'+npc('/kungfu/class/taohua/rong')+'的出场白，和'+npc('/kungfu/class/taohua/huang')+'被问及女儿时的反应。</p>')+
    '<h2>谁在江湖中走动</h2><p>按本次导出的人物归属编排。随机生成的名字和门派单列为样本。</p>'+
    group(people,([,n])=>n.rand||n.randFam?'随机样本':n.fam?.n||'未记门派').map(([t,list])=>entry(esc(t)+' · '+list.length,
      '<div class="ink-list">'+list.map(([f,n])=>'<span>'+npc(f)+(n.nick?' · '+esc(n.nick):'')+'</span>').join('')+'</div>')).join('')+
    '<h2>同名索引</h2>'+variants.map(([t,list])=>row(esc(t),list.map(([f])=>link('npc',f,f)).join(' · '))).join(''));
  const arts=[], signatures=[];
  const weapons={sword:'长剑',blade:'单刀',staff:'铁杖',whip:'长鞭',club:'木棒',spear:'长枪',hammer:'铁锤'};
  for (const [id,s] of Object.entries(d.skills)) {
    const file='/kungfu/skill/'+id+'.c';
    const raw=fs.existsSync(path.join(mudlib,file)) ? read(file) : '';
    raw.split('\n').slice(0,10).forEach((t,i)=>{
      if (/^\s*\/\/.*(?:\bby\s+|(?:19|20)\d{2}|修改|修正)/i.test(t) && !/@|https?:/.test(t)) signatures.push(row(link('skill',id),esc(t.trim())+' · '+src(file,i+1)));
    });
    const weapon=(s.enable||[]).map(k=>weapons[k]).find(Boolean)||'兵器';
    const moves=actionRows(raw).filter(x=>x.a);
    const sample=t=>clean(t).replace(/\$[NnwlpP]/g,k=>({'$N':'甲','$n':'乙','$w':weapon,'$l':'左肩','$P':'甲','$p':'乙'})[k]);
    const verse=(label,t)=>entry(esc(label),quote(sample(t))+'<details><summary>查看文字模板</summary><pre>'+esc(t)+'</pre></details>');
    const groups=[];
    for(const m of raw.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'').matchAll(/string\s*\*\s*(\w*msg\w*)\s*=\s*\(\{([\s\S]*?)\}\)/g)) {
      const lines=[...m[2].matchAll(/"((?:[^"\\]|\\.)*)"(?:\s*(?:HI[RGBYMCW]|NOR|[A-Z]{3})?\s*"(?:[^"\\]|\\.)*")*/g)].map(x=>[...x[0].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(v=>v[1]).join('')).filter(t=>/[一-龥]/.test(t));
      if(lines.length) groups.push('<h2>'+esc(({parry_msg:'招架',dodge_msg:'闪避'})[m[1]]||'其他描写')+' · '+esc(m[1])+'</h2>'+lines.map((t,i)=>verse('第 '+(i+1)+' 则',t)).join(''));
    }
    const specials=(s.pfm||[]).map(p=>{
      const text=read(p.f+'.c');
      const lines=text.split('\n').map((t,i)=>[t.trim(),i+1]).filter(([t])=>!t.startsWith('//')&&/["][^"]*[一-龥]/.test(t)&&/notify_fail|message_vision|tell_object|\$N|\$n|\bmsg\s*\+?=/.test(t));
      return entry(esc(p.name||p.id),'<p>'+src(p.f+'.c')+'</p>'+lines.map(([t,i])=>'<pre>'+i+'　'+esc(t)+'</pre>').join(''));
    });
    const slug='art-'+s.pageSlug;
    arts.push({id,s,slug,count:moves.length});
    if(moves.length) picks.push({title:s.name,url:slug+'.html',text:sample(moves[0].a)});
    const owners=people.filter(([,n])=>n.sk?.[id]&&!n.rand);
    page(slug,s.name+' · 武学卷','甲、乙代入两人，兵器与左肩为示例。展开可读带占位符的文字模板。颜色宏已略去，动态拼接保留在源码中。',
      '<p>'+link('skill',id,'武功详页')+' · '+src(file)+'</p>'+
      (s.st?.learn?.length?entry('游戏中的学习限制',esc(s.st.learn.join('；'))):'')+
      (s.books.length?entry('相关典籍',s.books.map(f=>link('item',f)).join('、')):'')+
      (owners.length?entry('人物武学记录','<p>人物身上设有这项技能，传授资格另见详页。</p>'+owners.map(([f])=>npc(f)).join('、')):'')+
      (moves.length?'<h2>出招 · '+moves.length+' 式</h2>'+moves.map((x,i)=>verse((i+1)+'　'+(x.n||x.t||'出招'),x.a)).join(''):'<p>未提取到固定出招文字。可从武功详页查看技能设定。</p>')+
      groups.join('')+(specials.length?'<h2>绝招 · 消息与失败提示</h2><p>按脚本行摘录，可能包含条件分支与不完整的拼接语句。</p>'+specials.join(''):''));
  }
  page('arts',routes.arts,'按激发方式或技能类型分卷。一门武功可以出现在多个卷中。出招数只计能从固定招式表提取的不同文字。'+
    '共 '+arts.length+' 门，收录 '+arts.reduce((n,x)=>n+x.count,0)+' 则出招。',
    '<h2>从一招读起</h2>'+entry(a('art-lonely-sword.html','独孤九剑 · 借来的剑招'),'<p>第一式仿泰山，第二式化衡山五剑，第三式又出现华山的玉女十九剑。试读「来鹤清泉」，再展开模板看谁出剑、剑落何处。</p>')+
    group(arts.flatMap(x=>(x.s.enable?.length?x.s.enable:[x.s.type]).map(k=>[d.skills[k]?.name||({knowledge:'知识',martial:'其他武学'})[k]||k||'未分类',x])),x=>x[0])
      .map(([k,list])=>entry(esc(k),'<div class="ink-list">'+list.map(([,x])=>'<span>'+a(x.slug+'.html',x.s.name)+' · '+x.count+' 式</span>').join('')+'</div>')).join(''));
  const scenery=[];
  for (const [k,r] of Object.entries(d.regions)) {
    const rooms=r.rooms.filter(f=>d.rooms[f]?.lg);
    if(!rooms.length) continue;
    const slug='land-'+k;
    scenery.push(row(a(slug+'.html',r.name),rooms.length+' 处 · '+esc([...new Set(rooms.map(f=>d.rooms[f].s))].slice(0,4).join('、'))));
    page(slug,r.name+' · 景物志','按地点收录房间长描述和可细看的物件。换行沿用游戏文本，动态房间可能只显示一次导出的样本。',rooms.map(f=>{
      const x=d.rooms[f];
      picks.push({title:r.name+' · '+x.s,text:x.lg,url:slug+'.html#'+x.pageSlug});
      return entry(link('room',f),quote(x.lg)+(x.d||[]).map(([t,v])=>'<details><summary>'+esc(t)+'</summary>'+quote(v)+'</details>').join('')+src(f+'.c'),x.pageSlug);
    }).join(''));
  }
  const extracts = (id,title,field,desc) => {
    const list=people.filter(([,n])=>n[field]?.length);
    page(id,title,desc+' 共 '+list.length+' 份人物记录。', list.map(([f,n])=>{
      const lines=[].concat(n[field]);
      picks.push({title:n.name,text:lines[0],url:id+'.html#'+n.pageSlug});
      return entry(npc(f)+(n.rand?' · 随机样本':''),lines.map(quote).join('')+src(f+'.c'),n.pageSlug);
    }).join(''));
    return row(a(id+'.html',title),desc);
  };
  const faces=extracts('faces','人物白描','long','从道袍的颜色到脸上的神情，读人物初次露面的样子。');
  const voices=extracts('voices','闲言碎语','chat','没有人发问时，街上的人会说些什么？');
  const nature=d.nature;
  page('sky','一日与四时','从午夜开始，按游戏时辰读天色变化，再对照四季天气的不同写法。',
    nature.phases.map(t=>entry(t.hour+' 时',quote(t.msg+'\n'+t.desc)+src(nature.files.table))).join('')+
    nature.weather.map(t=>entry(esc(t.season+' · '+t.file),quote(t.desc+'\n'+t.noon)+src(nature.files.weatherDir+t.file))).join(''));
  const inscriptions=[];
  for(const [f,r] of Object.entries(d.rooms)) for(const [t,v] of r.d||[]) {
    if(/碑|匾|联|诗|刻字|题字|告示|榜文|石刻|壁画|字画/.test(t)) inscriptions.push(entry(link('room',f)+' · '+esc(t),quote(v)+src(f+'.c')));
  }
  if(inscriptions.length) page('stone','碑刻与题字','从可以细看的房间物件中，按名称选录匾额、碑文、楹联与告示。',inscriptions.join(''));
  page('prose',routes.prose,'把文字游戏当作一本游记来读。长描述与对白来自游戏导出，原始换行和异体写法尽量保留。点击终端配色，可切换深色等宽排版。',
    '<h2>人物与天时</h2>'+row(a('poem.html','一首诗的二十四间石室'),'按石室编号读侠客行')+row(a('injury.html','一剑之后'),'战斗与伤势的分档描写')+faces+voices+row(a('sky.html','一日与四时'),'午夜、晨光、正午与四季的风雨')+
    (inscriptions.length?row(a('stone.html','碑刻与题字'),inscriptions.length+' 件房间细节'):'')+
    row(a('../talk/index.html','问答全集'),'按地区读人物问答的不同分支')+row(a('arts.html','出招与招架'),'武学卷中的战斗文字模板')+
    '<h2>山川与街巷</h2><p><a href="world.html">按地方志看人物、货架与建筑</a></p>'+scenery.join(''));
  const relics=[];
  for(const [type,title,list] of [
    ['room','未找到静态入口的房间',Object.keys(d.roomEntry).filter(f=>d.roomEntry[f].cat==='none')],
    ['npc','未接通人物',d.gap.npcs.dead.map(x=>x.f)],
    ['item','未接通物品',d.gap.items.dead.map(x=>x.f)],
    ['skill','未接通武功',d.gap.skills.dead.map(x=>x.id)]]) {
    const slug='lost-'+type;
    relics.push(row(a(slug+'.html',title),list.length+' 条'));
    page(slug,title,'本卷收录本次静态扫描未找到常规入口的记录。动态创建和未识别的脚本仍有可能用到它们。同名对照仅供辨认。',list.map(f=>{
      const note=d.deadNotes[type]?.[f] || (type==='room'?d.roomEntry[f].short:d.skillAcquire[f]?.short);
      const alt=(type==='npc'?d.deadNpc:type==='item'?d.deadReview:null)?.alts[f]||[];
      return entry(link(type,f),'<p>'+esc(note || '暂无进一步说明')+'</p>'+src((type==='skill'?'/kungfu/skill/':'')+f+'.c')+
        (alt.length?'<p>另见 '+alt.map(k=>link(type,k,k)).join(' · ')+'</p>':''));
    }).join(''));
  }
  page('marks','文件开头的旧注','摘录武功文件前十行中带署名、年份或修改字样的行注释。日期是注释中的自述，不能用来断定整个游戏的年代。',signatures.join(''));
  const caseStudy=(title,file,pattern,explanation)=>{
    const lines=read(file).split('\n').map((t,i)=>[t,i+1]).filter(([t])=>pattern.test(t));
    if(!lines.length) return '';
    return entry(esc(title),'<p>'+esc(explanation)+'</p><pre>'+lines.map(([t,i])=>i+'　'+esc(t.trim())).join('\n')+'</pre>'+src(file,lines[0][1]));
  };
  const welcome='/adm/etc/welcome';
  const palette={HIR:'#ff8888',RED:'#e27272',HIY:'#ffdc80',YEL:'#c39752'};
  const screen=read(welcome).split(/(\$[A-Z]+\$)/).map((t,i,arr)=>{
    if(i%2) return '';
    const color=palette[arr[i-1]?.slice(1,-1)];
    return color?'<span style="color:'+color+'">'+esc(t)+'</span>':esc(t);
  }).join('');
  const notices=['/adm/etc/new_player','/adm/etc/motd'];
  page('welcome','欢迎画面里的旧名字','三个文本文件中保留了不同称呼。这里只展示文件内容，无法凭此判定年代、继承关系，或它们是否仍在登录时显示。',
    entry('欢迎画面 · 模拟终端','<pre class="old-screen">'+screen+'</pre>'+src(welcome)+
      '<details><summary>查看颜色标记</summary><pre>'+esc(read(welcome))+'</pre></details>')+
    notices.map((f,i)=>entry(i?'公告节选':'新玩家提示',quote(clean(read(f).split('\n').find(x=>x.includes('欢迎'))||''))+src(f))).join(''));
  page('relics',routes.relics,'对照代码和游戏文字，读一处机关、一个异名和一场奇遇。下列行号对应本次构建，仓库主分支可能继续变化。',
    row(a('design.html','江湖如何运转'),'货币、死亡、关系与时间的设计')+
    row(a('welcome.html','欢迎画面里的旧名字'),'指间 MUD、终极地狱和唐门 MUD，见三份不同的文本文件。')+
    caseStudy('屏风背后的五秒钟','/d/xiakedao/dating.c',/n >= 100|exits\/south|deletet|call_out\("close"|set\("neili"/,'屏风后的路由脚本临时添入，五秒后撤去。留意成功分支里拼作 deletet 的调用，不能仅凭参数就认定扣了内力。')+
    caseStudy('总决式，还是总诀式？','/kungfu/skill/lonely-sword/jue.c',/query_name|总诀式/,'同一个文件，名称函数与演练提示用了不同的字。武学卷按原样保留两种写法。')+
    caseStudy('九阳神功如何选中一个人','/adm/daemons/story/jiuyang.c',/combat_exp|random\(sizeof|set_skill|jiuyangid/,'奇遇先筛选经验在十万到一百五十万之间（不含上限）的候选人，还要核对武功、身份和经历。脚本先找带标记的人，后备名单才随机抽取。')+
    '<h2>开发痕迹</h2>'+row(a('marks.html','文件开头的旧注'),signatures.length+' 条署名与修改线索')+
    '<h2>未接通的江湖</h2>'+relics.join('')+row(a('../health.html','数据体检报告'),'查看引用异常与统计口径'));
  const context={d,index,dir,gameId,page,entry,row,link,a,quote,src,read,mudlib,revision,ties};
  writeCollections(context);
  writeExhibits(context);
  writeGazette(context);
  fieldGuide(context);
  fs.copyFileSync(new URL("./field.js",import.meta.url),path.join(dir,"field.js"));
  books.publish(context);
  writeAnthology(context);
  page('index',routes.index,'书剑江湖是一款用文字描绘世界的中文 MUD。选一卷，从游戏中的一句话读到写下它的代码。',
    '<p class="shelves"><a href="walk.html">从扬州出发</a>　<a href="field.html">行旅与考古全目</a>　<a href="riddles.html">猜一题</a></p><div class="hall-grid">'+halls.map(([key,t,intro])=>'<a href="hall-'+key+'.html"><b>'+t+'</b><span>'+intro+'</span></a>').join('')+'</div>'+
    '<p data-daily></p><h2>各卷直达</h2>'+
    [...Object.entries({...editions,...exhibits}).map(([k,[,intro]])=>[k,intro]),['people','武当七侠的出场白与两处张翠山'],['arts','在独孤九剑里辨认五岳剑招'],['prose','沿着街巷和山路，读一日风雨'],['relics','写在文件开头的署名与失去入口的房间']].map(([k,t])=>entry(a(k+'.html',routes[k]),'<p>'+t+'</p>')).join('')+
    '<p>人物、物件和武学以此版本的游戏设定为准。对白中的说法属于角色，未必符合原著。终端配色为阅读模拟。</p>');
  for(const [,,,keys] of halls){
    const group=keys.split(' ').map(k=>index.find(x=>x.p==='archive/'+k+'.html')).filter(Boolean);
    group.forEach(({p},i)=>{
      const file=path.join(out,'wiki',p);
      const links=[group[i-1],group[i+1]].map((x,j)=>x?a(x.p.slice(8),(j?'下一卷 · ':'上一卷 · ')+x.n):'').filter(Boolean);
      fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('</article>',()=>'<nav class="shelves">'+links.join('　')+'</nav></article>'));
    });
  }
  // Rank other chapters by shared entities, with less weight for broad catalogues.
  const relatedPages=new Map();
  for(const refs of backlinks.values()){
    const pages=[...new Set([...refs.keys()].map(x=>x.split('#')[0]))];
    for(const p of pages){
      if(!relatedPages.has(p))relatedPages.set(p,new Map());
      const scores=relatedPages.get(p);
      for(const q of pages)if(q!==p)scores.set(q,(scores.get(q)||0)+1/pages.length);
    }
  }
  const labels=new Map(index.map(x=>[x.p,x.n]));
  for(const {p} of index){
    const neighbors=[...(relatedPages.get(p)||[])].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([q])=>a(q.slice(8),labels.get(q)));
    const file=path.join(out,'wiki',p);
    const foot='<aside class="shelves">'+(neighbors.length?'同一条目还见于　'+neighbors.join('　'):'')+'<details><summary>资料依据</summary>源码原文见文件链接。统计和关联由程序推导。编者核对只覆盖注明的段落，推测与同名匹配供查找线索。'+a('evidence.html','资料校勘')+'</details></aside>';
    fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('</article>',()=>foot+'</article>'));
  }
  for (const [url,refs] of backlinks) {
    const file=path.join(out,'wiki',url);
    const choices=new Map();
    for(const [to,t] of refs)choices.set(to.split('#')[0],[to,t]);
    const more=[...choices.values()].reverse().slice(0,3).map(([to,t])=>a('../../../'+to,t)).join('　');
    const related='<aside class="shelves">循文漫游 · 以下篇章收录了本条资料<br>'+more+'</aside><details class="cited"><summary>藏书阁中提到本条的段落（'+refs.size+'）</summary><ul>'+
      [...refs].map(([to,t])=>'<li>'+a('../../../'+to,t)+'</li>').join('')+'</ul></details>';
    const html=fs.readFileSync(file,'utf8');
    fs.writeFileSync(file,html.replace('</main>',()=>related+'</main>'));
  }
  // 每次翻阅只需下载一小份，按步长分散相邻地区的记录。
  for(let i=0;i<32;i++) {
    const batch=picks.filter((_,j)=>j%32===i).map(x=>({...x,text:cut(x.text,110)}));
    fs.writeFileSync(path.join(dir,'picks-'+i+'.json'),JSON.stringify(batch));
  }
  const topics=index.map(x=>[x.p.slice(8,-5),x.n,x.d+" "+[...(subjects.get(x.p)||[])].join(" ")]);
  return {urls,docs,index,topics,essayIndex:context.essayIndex};
}
