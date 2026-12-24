// 第三辑：档案原件、交叉索引和按本次导出计算的专题。
import { mentions } from './network.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { esc, cut, hashSlug } from './static-shell.mjs';

export const exhibits = {
  atlasbook:['古地图收藏馆','对读字符地图与现存房间'],
  emotes:['表情动作大全','同一句动作，三个人的视角'],
  history:['版本与署名','文件注释、旧公告与移植记录'],
  relations:['人物关系谱','师承、亲属、对白、器物和同门'],
  curios:['江湖奇闻','从导弹、棋桌到龙王与财神'],
  society:['市井生活志','一笼包子能换多少铜钱'],
  numbers:['江湖数志','地图、人物与文字的统计'],
  evidence:['资料校勘','缺失的描述、同名异物和证据说明'],
  library:['阅读与典藏','全文检索、版本与离线下载'],
};

const plain = s=>s.replace(/\$[A-Z]+\$/g,'').replace(/\r/g,'').trimEnd();
const lines = s=>s.split('\n');
const list = xs=>'<ul>'+xs.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
const grid = xs=>'<div class="ink-list">'+xs.map(x=>'<span>'+x+'</span>').join('')+'</div>';

function maps({d,read,page,row,entry,a,src,link}) {
  const areas={hu:'guanwai',hy:'henshan',cd:'city3',trc:'pk',wg:'quanzhen',nh:'xiakedao'};
  const config=read('/adm/daemons/mapd.c').split('mapping map_to')[1].split(']);')[0];
  for(const line of lines(config)){
    const region=line.match(/"(\w+)"\s*:/)?.[1];
    if(d.regions[region]) for(const m of line.matchAll(/"map_(\w+)"/g)) areas[m[1]]=region;
  }
  const cards=[];
  for(const h of d.help.filter(x=>/^map_/.test(x.k))){
    const k=h.k.slice(4), region=areas[k], r=d.regions[region];
    const file='/help/'+h.k, raw=read(file), slug='map-'+k;
    const byName=new Map();
    for(const f of r?.rooms||[]){
      const name=d.rooms[f].s;
      if(name.length<2)continue;
      if(!byName.has(name))byName.set(name,[]);
      byName.get(name).push(f);
    }
    const matched=new Set();
    const diagram=esc(plain(h.x)).replace(/[一-龥]+/g,word=>{
      let result='';
      for(let i=0;i<word.length;){
        let j=word.length;
        while(j>i+1&&!byName.has(word.slice(i,j)))j--;
        const name=word.slice(i,j), ids=byName.get(name);
        if(!ids) result+=esc(name);
        else {
          matched.add(name);
          result+=ids.length===1?link('room',ids[0]):a('#'+hashSlug(name,'place'),name);
        }
        i=j;
      }
      return result;
    });
    const oldNames=[...new Set(h.x.match(/[丁-龥]{2,12}/g)||[])].filter(t=>!byName.has(t)&&!/[一丨]/.test(t));
    const title=h.t.replace(/[【】]/g,'');
    cards.push(row(a(slug+'.html',title),r?esc(r.name)+' · '+matched.size+' 个名称匹配':'独立图稿 · 未配对现存区域'));
    page(slug,title+' · 旧图','等宽排版，窄屏可横向卷动。链接按同区房间名匹配，同名地点另列。图中方位和道路沿用旧稿。',
      '<p>'+a('atlasbook.html','全部旧图')+' · '+src(file)+'</p>'+
      entry('旧图 · 可点地名','<div class="compare"><pre class="old-screen map-sheet">'+diagram+'</pre>'+(matched.size?'<div><b>现存出口 · 点地名去漫游</b>'+[...matched].flatMap(n=>byName.get(n)).map(f=>'<p>'+a('walk.html?r='+d.rooms[f].pageSlug,d.rooms[f].s+' · '+f.split('/').pop())+'<br>'+esc(Object.entries(d.rooms[f].e).map(([dir,t])=>dir+' '+(d.rooms[t]?.s||'缺失')).join('　'))+'</p>').join('')+'</div>':'')+'</div>'+
        '<details><summary>原始文件</summary><pre class="old-screen">'+esc(raw)+'</pre></details>')+
      (r?entry('今图与地名核对',a('../region/'+region+'.html','现存区域图')+' · '+a('world-'+region+'.html','地方志')+
        '<p>以下只是未精确匹配的连续汉字，可能含旧名、标注或断行。不能认定地点已消失。</p>'+esc(oldNames.join('、'))):'')+
      [...matched].filter(n=>byName.get(n).length>1).map(n=>entry(esc(n),list(byName.get(n).map(f=>link('room',f,f))),hashSlug(n,'place'))).join(''));
  }
  page('atlasbook','古地图收藏馆',cards.length+' 张 help 字符图。全角空格留下距离，竖线、斜线和汉字「一」组成道路。',entry('南北两山',a('map-ss.html','衡山')+' · '+a('map-ns.html','恒山')+' · '+a('map-jt.html','交通总图'))+cards.join(''));
}

// FluffOS save_object 的 emote 表，每项按 emoted.c 的九个槽位读取，绝不执行存档内容。
export function parseEmotes(raw){
  const out=[];
  for(const m of raw.matchAll(/"([^"]+)":\(\{((?:"(?:\\.|[^"\\])*",|-?\d+,)+)\}\)/g)){
    const parts=[...m[2].matchAll(/"((?:\\.|[^"\\])*)"|(-?\d+)/g)].map(v=>v[1]==null?'':v[1].replace(/\r|\\n/g,'\n').replace(/\\"/g,'"').trim());
    if(parts.length===9)out.push([m[1],parts]);
  }
  return out.sort(([a],[b])=>a.localeCompare(b,'en'));
}
function emotes({read,page,entry,row,a,src}) {
  const all=parseEmotes(read('/data/emoted.o'));
  const tabs=[];
  const groups=new Map();
  for(const pair of all){
    const key=pair[0].toLowerCase().match(/^[a-z]/)?.[0]||'other';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(pair);
  }
  for(const [key,items] of groups){
    const slug='emote-'+key;
    tabs.push(row(a(slug+'.html',key.toUpperCase()+' · '+items.length+' 条'),esc(items.slice(0,6).map(x=>x[0]).join('　'))));
    page(slug,'表情动作 · '+key.toUpperCase(),'三种情境分别列出。缺省视角依照 emoted.c 补全。姓名、代词与称谓为示例，实际随身份而异。旧服文本可能包含粗俗用语。',
      '<p>'+a('emotes.html','动作目录')+' · '+src('/adm/daemons/emoted.c',321)+'</p>'+
      '<div data-actors hidden><label>发起者 <input maxlength="16" value="甲"></label> <label>对象 <input maxlength="16" value="乙"></label></div>'+
      items.map(([cmd,p])=>{
        const fields=[['独自使用',1,2],['对自己',3,4],['对别人',5,7,6]];
        const content=fields.map(([title,...indices])=>{
          const base=p[indices[0]].replace(/\$P/g,'$N');
          const rows=indices.map((k,i)=>{
            const t=p[k]||(i===2?base.replace(/\$n/g,'$p'):i?base:'');
            return t?'<dt>'+['发起者','旁观者','对象'][i]+(p[k]?'':' · 推导')+'</dt><dd><span data-view="'+i+'">'+esc(t)+'</span><details><summary>文字模板</summary><pre>'+esc(t)+'</pre></details></dd>':'';
          }).join('');
          return rows?'<h4>'+title+'</h4><dl>'+rows+'</dl>':'';
        }).join('');
        return entry(esc(cmd),content,hashSlug(cmd,'act'));
      }).join(''));
  }
  page('emotes','表情动作大全','收录 '+all.length+' 条动作。旧游戏把一个表情写成发起者、对象和旁观者看见的不同句子。打开字母分卷可以自填姓名。',
    entry('先试这几种',all.filter(([cmd])=>['smile','bow','laugh','stare','cry','hug','wave','sigh'].includes(cmd)).map(([cmd])=>a('emote-'+cmd[0]+'.html#'+hashSlug(cmd,'act'),cmd)).join(' · '))+
    entry('旧服的制作手册','<pre>'+esc(plain(read('/help/emote')))+'</pre>'+src('/help/emote'))+tabs.join(''));
}

function history({d,mudlib,read,page,entry,row,a,src,quote,revision}) {
  const authors=new Map(), dated=[], works=new Map();
  const files=new Set([...Object.keys(d.rooms),...Object.keys(d.npcs),...Object.keys(d.items),...Object.keys(d.skills).map(k=>'/kungfu/skill/'+k),...Object.values(d.skills).flatMap(s=>s.pfm.map(p=>p.f))]);
  for(const name of fs.readdirSync(path.join(mudlib,'adm/daemons')))if(name.endsWith('.c')) files.add('/adm/daemons/'+name.slice(0,-2));
  for(const f of files){
    if(!fs.existsSync(path.join(mudlib,f+'.c'))) continue;
    lines(read(f+'.c')).slice(0,14).forEach((line,i)=>{
      if(!/^\s*(?:\/\/|\/\*|\*)/.test(line)||/@|https?:|[0-9]{7,}/.test(line))return;
      const author=line.match(/\bby\s+([A-Za-z][\w-]{1,22})\b/i)?.[1]?.toLowerCase();
      const year=line.match(/\b(?:19[89]\d|20[012]\d)\b/)?.[0];
      if(!author&&!year)return;
      const item=src(f+'.c',i+1)+'　'+esc(line.trim());
      if(author){
        if(!authors.has(author))authors.set(author,[]);
        authors.get(author).push(item);
        if(!works.has(author))works.set(author,[]);
        const title=d.rooms[f]?.s||d.npcs[f]?.name||d.items[f]?.name||d.skills[f.split('/').pop()]?.name||f;
        works.get(author).push([/modified|修改|修正/i.test(line)?'修改':'署名',title,item]);
      }
      if(year)dated.push([year,item]);
    });
  }
  page('makers','巫师与造物者','从公开文件头的署名看分工。修改与一般署名分列，笔名不等于真实身份，记录数也不等于作品数。',
    [...works].sort((x,y)=>y[1].length-x[1].length).map(([name,items])=>entry(esc(name)+' · '+items.length+' 条',
      ['署名','修改'].map(role=>{
        const rows=items.filter(x=>x[0]===role);
        return rows.length?'<h4>'+role+'</h4>'+list(rows.map(([,title,item])=>esc(title)+'　'+item)):'';
      }).join(''))).join(''));
  page('signs','署名索引','在人物、技能、绝招、地点、物品及守护程序文件开头十四行找 by 字样。署名按小写合并，只供回查，同名未必同人。',[...authors].sort((x,y)=>y[1].length-x[1].length).map(([name,items])=>entry(esc(name)+' · '+items.length,list(items))).join(''));
  const notices=read('/help/anews').split('\n').filter(t=>!/(?:\d{7}|@|https?:|群号|官方群)/.test(t)).join('\n');
  page('history','版本与署名','把文件内的年份、旧服公告和当前移植分开读。年份只代表注释写了什么，无法据此确定游戏首发时间。',
    row(a('signs.html','署名与文件索引'),authors.size+' 个署名候选')+
    entry('从旧服到浏览器','<p>欢迎画面和公告保存了不同的游戏名称。当前仓库把 mudlib 打包到浏览器，由 WebAssembly 驱动运行；原服活动、付费和多人安排不一定适用。</p>'+a('welcome.html','旧欢迎画面')+' · '+a('https://github.com/szluyu99/zjmud/tree/'+revision,'本次构建的仓库版本'))+
    entry('公告选录 · 已省略联系方式',quote(plain(notices))+src('/help/anews'))+
    entry('门派更新计划',quote(plain(read('/help/update')))+src('/help/update'))+
    [...new Set(dated.map(x=>x[0]))].sort().map(y=>entry(y+' · 注释提及',list(dated.filter(x=>x[0]===y).map(x=>x[1])))).join(''));
}

function relations({d,page,entry,row,a,link,ties,quote,dialogue}) {
  const people=Object.entries(d.npcs).filter(([,n])=>!n.rand);
  const {spoken,incoming}=dialogue, ownership=new Map();
  const put=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v);};
  for(const [k,i] of Object.entries(d.items))for(const f of i.carried||[])put(ownership,f,k);
  const peers=new Set([...ties.keys(),...spoken.keys(),...incoming.keys(),...ownership.keys()]);
  const jump=f=>peers.has(f)?a('#rel-'+d.npcs[f].pageSlug,d.npcs[f].name):link('npc',f);
  const notes=(t,xs)=>xs?.length?'<details><summary>'+t+' · '+xs.length+'</summary>'+xs.map(x=>jump(x.to)+' · '+esc(x.type)+'「'+esc(x.name)+'」'+quote(x.line)).join('')+'</details>':'';
  const sections=people.filter(([f])=>peers.has(f)).sort(([x],[y])=>(ties.get(y)?.length||0)-(ties.get(x)?.length||0)).map(([f,n])=>{
    const edges=ties.get(f)||[], carried=ownership.get(f)||[];
    const family=n.fam?.n;
    return entry(link('npc',f)+' · '+esc(n.title||n.nick||n.id),
      (family&&d.famSlugs[family]?a('../fam/'+d.famSlugs[family]+'.html',family+'同门'):'')+
      (edges.length?'<ul class="kin">'+edges.map(x=>'<li>'+esc(x.label)+' → '+jump(x.to)+'<small>「'+esc(x.evidence)+'」</small></li>').join('')+'</ul>':'')+
      (carried.length?'<p>携带　'+carried.map(k=>link('item',k)).join('、')+'</p>':'')+
      (n.story?.length?a('encounters.html#'+n.pageSlug,'相关剧情'):'')+
      notes('说到的人',spoken.get(f))+notes('谁提到此人',incoming.get(f)),'rel-'+n.pageSlug);
  });
  page('relations','人物关系谱','关系来自明确称谓，方向从当前人物指向另一人。对白仅匹配选定专名，别称另列为线索。提及不代表相识，重名候选请对读原句。点名字可换到另一人的条目。',
    row(a('network.html','打开可交互的关系图'),'按人物、门派、武学、器物、剧情、作品查看')+
    row('先读', [...ties.keys()].filter(f=>['张三丰','黄药师','宋远桥','刘正风'].includes(d.npcs[f].name)).map(jump).join(' · '))+
    row('另看',a('novels.html','小说人物线索')+' · '+a('people.html','出场白与同名人物'))+sections.join(''));
  return incoming;
}

function life({d,page,row,entry,link,src,a,quote}) {
  const items=Object.entries(d.items);
  const strange=items.filter(([,i])=>/导弹|飞弹|飞行棋|牌桌|海战棋|VIP|充值|许愿卡|礼包/.test(i.name));
  const dead=new Set(d.gap.items.dead.map(x=>x.f));
  page('curios','江湖奇闻录','从一枚写成血滴子新版本的飞弹，读到赌场里的棋桌。档案保留脚本中的玩笑。未找到固定来源的物件可能由事件创建。',
    entry('为什么烤鸡腿也能进兵器馆？','<p>'+link('item','/clone/food/jitui')+'同时继承 HAMMER 和 F_FOOD。它能挥舞，能吃，吃完还会留下骨头。与只带闪避修正的袈裟不同，这根鸡腿确实调用了 init_hammer(1)。</p>'+src('/clone/food/jitui.c'))+
    entry('跨进另一个故事', ['jindouyun','xiyou','caishen','laojun','beihai','lighting','mengzi'].map(k=>{
      const s=d.myth.stories.find(x=>x.key===k);
      return a('legend-'+k+'.html',s.name)+quote(s.lines[0]);
    }).join(''))+strange.map(([f,i])=>{
      const refs=[['商贩','npc',i.sold],['房间','room',i.found],['携带','npc',i.carried]].filter(x=>x[2]?.length);
      return entry(link('item',f),quote(i.long||i.name)+(refs.length?refs.map(([t,k,ids])=>t+' · '+ids.map(id=>link(k,id)).join('、')).join('<br>'):dead.has(f)?'静态扫描未接通':'无固定位置，动态来源见物品页')+' · '+src(f+'.c'));
    }).join('')+row('继续读',a('relics.html','一处错字和五秒钟的屏风')+' · '+a('numbers.html','最长的景物描写')));
  const unit=d.items['/clone/food/baozi'].value;
  const topics=[
    ['茶楼与饭钱','酒楼的菜名、随身水袋与每一口饮食都有自己的记录。','archive/case-food','rule/food'],
    ['手艺与生计','铸造、捕鱼与押镖把原料、手艺人和远方的城镇连在一起。','guide/forge','rule/fishing'],
    ['婚俗与师徒','从证婚人到师徒名分，称谓背后有程序保存的关系。','rule/marry','rule/school'],
    ['江湖律法','杀伤、追捕和悬赏把一次交手变成持久记录。','tool/penalty','archive/design'],
    ['医药与毒物','对读草药的描述和中毒状态的变化。','archive/case-medicine','rule/poison'],
    ['娱乐','琴箫、赌具和闲暇时的动作。','rule/music','archive/emotes'],
    ['行路','对照旧交通图与各城的渡口、马厩。','archive/map-jt','archive/world'],
    ['生死','死亡惩罚之外，鬼门关也有自己的地理。','guide/death','archive/world-death'],
  ];
  page('society','市井生活志','按物件的 value 字段折算标价。以一只包子 '+unit+' 铜为单位，保留两位小数。店铺折扣、回收和随机样本另计。',
    row(a('merchant.html','戚老板的生意经'),'茶房里的四种特价，基础价值与实际开价分列')+
    entry('一只包子的购买力','<p>一金折一百银，一银折一百铜。'+src('/adm/daemons/moneyd.c',6)+'</p><label>手上有多少铜 <input type="number" min="0" step="1" value="1000" data-purse="'+unit+'"></label> <output></output>')+
    topics.map(([t,desc,x,y])=>entry(t,desc+'　'+[x,y].map(p=>a('../'+p+'.html',({'guide/forge':'铸造','rule/fishing':'捕鱼','rule/marry':'婚配','rule/school':'师徒','tool/penalty':'通缉','archive/design':'江湖规则','archive/case-medicine':'草药','rule/poison':'毒物','rule/music':'音乐','archive/emotes':'表情','archive/map-jt':'交通图','archive/world':'地方志','guide/death':'死亡','archive/world-death':'冥府','archive/case-food':'酒食','rule/food':'饮食规则'})[p])).join(' · '))).join('')+
    '<h2>市价簿 · 有商贩记录的物品</h2>'+items.filter(([,i])=>i.sold.length&&i.value>0&&!i.rand).sort((x,y)=>x[1].value-y[1].value).map(([f,i])=>row(link('item',f),i.value+' 铜，约 '+ +(i.value/unit).toFixed(2)+' 只包子 · '+i.sold.map(k=>link('npc',k)+(d.npcs[k]?.sellPrice?.[f]?'（标价 '+d.npcs[k].sellPrice[f].toLocaleString('zh-CN')+' 铜）':'')).join('、'))).join(''));
}

function statistics({d,page,entry,link,a},incoming) {
  const chart=(title,rows,unit)=>{
    rows.sort((x,y)=>y[1]-x[1]);
    return entry(title,rows.slice(0,10).map(([n,v])=>'<div class="stat-row"><span>'+n+'</span><meter max="'+(rows[0][1]||1)+'" value="'+v+'"></meter><span>'+v+' '+unit+'</span></div>').join(''));
  };
  const people=Object.entries(d.npcs), rooms=Object.entries(d.rooms), skills=Object.values(d.skills);
  const ranked=(xs,kind,value)=>xs.map(([k,o])=>[link(kind,k),value(o,k)]);
  const texts=rooms.map(([,r])=>r.lg).concat(people.map(([,n])=>n.long),Object.values(d.items).map(i=>i.long)).filter(Boolean);
  const freq=new Map();
  for(const t of texts) for(const m of t.matchAll(/(?=([一-龥]{2}))/g))freq.set(m[1],(freq.get(m[1])||0)+1);
  const regions=Object.entries(d.regions);
  page('numbers','江湖数志','统计本次导出的记录，每项显示前十。房间、人物、物品的长描述合计 '+texts.reduce((n,t)=>n+t.replace(/\s/g,'').length,0).toLocaleString('zh-CN')+' 个非空白字符，重复文本也计入。',
    chart('区域规模',regions.map(([k,r])=>[a('world-'+k+'.html',r.name),r.rooms.length]),'处')+
    chart('各地有固定位置的商贩',regions.map(([k,r])=>[a('world-'+k+'.html',r.name),people.filter(([,n])=>n.sell.length&&n.at.some(f=>r.rooms.includes(f))).length]),'人')+
    chart('门派名录',Object.entries(d.fams).map(([k,v])=>[a('../fam/'+d.famSlugs[k]+'.html',k),v.length]),'人')+
    chart('可激发的武功数（按基本技能）',ranked(Object.entries(d.skills),'skill',(_,k)=>skills.filter(s=>s.enable.includes(k)).length),'门')+
    chart('被多少人提及 · 同关系谱口径',[...incoming].map(([f,v])=>[link('npc',f),v.length]),'人')+
    chart('最长的房间描写',ranked(rooms,'room',r=>r.lg.replace(/\s/g,'').length),'字')+
    chart('长描述中的连续双字 · 不分词',[...freq],'次')+
    chart('未找到静态入口的房间',regions.map(([k,r])=>[a('world-'+k+'.html',r.name),r.rooms.filter(f=>d.roomEntry[f]?.cat==='none').length]),'处')+
    entry('延伸阅读',a('portraits.html','人物武功与经验排行')+' · '+a('novels.html','各书人物索引')));
}

function evidence({d,page,entry,row,a,link,src,read,revision}) {
  const missing=[];
  for(const [kind,block] of [['npc',d.npcs],['item',d.items]])for(const [f,obj] of Object.entries(block)){
    if(obj.long)continue;
    const raw=read(f+'.c').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');
    const fn=raw.match(/set\(\s*"long"\s*,\s*\(:\s*(\w+)/)?.[1]||'long';
    const part=raw.match(new RegExp('\\b(?:string|mixed)\\s+'+fn+'\\s*\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\}'));
    const fragments=part?[...part[1].matchAll(/"([^"]*[一-龥][^"]*)"/g)].map(m=>m[1].replace(/\\n/g,' ')):[];
    const hint=part?'动态函数 '+fn+' · 字符串片段，可能分属不同分支':/set\(\s*"long"/.test(raw)?'有描述赋值，导出为空':'本文件未找到直接描述，可能继承或未设置';
    missing.push(entry(link(kind,f),esc(hint)+' · '+src(f+'.c')+(fragments.length?list(fragments.map(esc)):''),kind+'-'+obj.pageSlug));
  }
  page('evidence','资料校勘','原文来自导出或脚本。导读是编者整理，动态片段和随机样本按原有线索标记。以下 '+missing.length+' 份档案没有导出长描述，保留可回查的依据。',
    row('辨别同名',a('blades.html','两把倚天剑')+' · '+a('people.html','两处张翠山')+' · '+a('world.html','南北两山'))+row('扫描与考据',a('../health.html','体检报告')+' · '+a('relics.html','未接通记录'))+missing.join(''));
  page('library','阅读与典藏','版本 '+revision+' · '+d.made+'。当前存档包含简繁两版与原始导出。收藏和阅读位置只存在自己的浏览器中。',
    entry('查找与引用',a('../search.html','按段落查全文')+' · '+a('evidence.html','校勘说明')+'<p>点卷内目录跳转，在浏览器地址栏复制带段落编号的链接。文字模板保留占位符，终端配色是模拟效果。</p>')+
    entry('离线保存',a('library.zip','下载静态百科 ZIP')+' · '+a('../zjmud.json','完整游戏数据 JSON')+'<p>解压后打开 archive/index.html 阅读静态各卷。联网源码、反馈及需服务器加载的交互搜索不包含在离线功能中。各卷可导出 TXT 或 Markdown。</p>')+
    entry('源码依据',a('https://github.com/szluyu99/zjmud/tree/'+revision,'构建对应的源码')+' · '+a('history.html','历史资料')));
}

export function writeExhibits(ctx) {
  ctx.dialogue=mentions(Object.entries(ctx.d.npcs).filter(([,n])=>!n.rand));
  maps(ctx); emotes(ctx); history(ctx); life(ctx);
  statistics(ctx,relations(ctx)); evidence(ctx);
}
