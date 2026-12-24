import fs from 'node:fs';
import path from 'node:path';
import {novels} from './collections.mjs';

// 只匹配指定别称；普通的“大师兄”“师父”不作为人名。对重名保留全部候选。
const aliases={蓉儿:'黄蓉',靖哥哥:'郭靖',老顽童:'周伯通',东邪:'黄药师',西毒:'欧阳锋',北丐:'洪七公',南帝:'一灯大师',中神通:'王重阳'};
// 只收经过对读的专名。唯一的对象名也可能是职业、景物或某件兵器的前两个字。
const personalNames=new Set('鳌拜 双儿 归钟 湘湘 史松 陈近南 吴坎 令狐冲 陆大有 石破天 史婆婆 翠花 王小二 慧合尊者 段延庆 钟灵 甘宝宝 钟万仇 阿凡提 王夫人 郭靖 王重阳 黄蓉 阎基 刘正风 曲洋 小昭 欧阳克 玄痛大师 洪安通 洪七公 欧阳锋 宝象'.split(' '));
export function mentions(people){
  const names=new Map();
  for(const [f,n] of people){
    if(!names.has(n.name))names.set(n.name,[]);
    names.get(n.name).push(f);
  }
  const labels=[...names].filter(([name,ids])=>ids.length===1&&personalNames.has(name))
    .map(([name,ids])=>[name,ids,false]);
  for(const [key,name] of Object.entries(aliases))if(names.has(name))labels.push([key,names.get(name),true]);
  const spoken=new Map(),incoming=new Map();
  const add=(map,k,x)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(x);};
  for(const [f,n] of people){
    const text=[...n.chat,...(n.qa||[]).flatMap(q=>q.ans?.length?q.ans:[q.a]),...(n.story||[]).flatMap(x=>x.lines||[])].filter(Boolean);
    const seen=new Set();
    for(const [name,ids,alias] of labels){
      const line=text.find(t=>t.replaceAll(n.name,'').includes(name));
      if(!line)continue;
      const type=alias?(ids.length>1?'别称候选':'别称线索'):'对白提及';
      for(const to of ids){
        if(to===f||seen.has(to))continue;
        seen.add(to);
        const evidence={line,type,name};
        add(spoken,f,{to,...evidence});add(incoming,to,{to:f,...evidence});
      }
    }
  }
  return {spoken,incoming};
}

export function writeNetwork({d,dir,page,entry,a,ties,dialogue,gameId}){
  const nodes=[], edges=[], keys=new Map();
  function add(key,title,href,context=''){
    keys.set(key,nodes.length);
    nodes.push([title,href,context]);
  }
  const entity=(k,id)=>k+'/'+id;
  for(const [k,block] of Object.entries({npc:d.npcs,skill:d.skills,item:d.items})){
    for(const [id,x] of Object.entries(block)){
      if(k==='npc'&&x.rand)continue;
      add(entity(k,id),x.name,'../p/'+gameId+'/'+k+'/'+x.pageSlug+'.html',id);
    }
  }
  function connect(mode,x,y,label,why,ref){
    if(!keys.has(x)||!keys.has(y)||x===y)return;
    edges.push([mode,keys.get(x),keys.get(y),label,why,ref]);
  }
  const npc=f=>'npc/'+f;
  const relate=f=>'relations.html#rel-'+d.npcs[f].pageSlug;
  for(const [f,links] of ties)for(const e of links){
    if(['师父','父亲','丈夫'].includes(e.label))continue;
    connect(0,npc(f),npc(e.to),e.label,e.evidence,relate(f));
    if(e.label.includes('弟子'))connect(1,npc(f),npc(e.to),e.label,e.evidence,relate(f));
  }
  for(const [f,links] of dialogue.spoken)for(const x of links){
    connect(0,npc(f),npc(x.to),x.type,'「'+x.name+'」 · '+x.line,relate(f));
  }
  for(const [fam,members] of Object.entries(d.fams)){
    const url='../fam/'+d.famSlugs[fam]+'.html';
    add('fam/'+fam,fam,url,'门派');
    for(const f of members)connect(1,'fam/'+fam,npc(f),'门中人物',d.npcs[f].fam?.t||'门派名录',url);
  }
  for(const [id,s] of Object.entries(d.skills)){
    const url='art-'+s.pageSlug+'.html';
    for(const [f,n] of Object.entries(d.npcs)){
      if(n.sk[id])connect(2,npc(f),'skill/'+id,'掌握','脚本等级 '+n.sk[id]+'，能否传授另查角色条件。',url);
    }
    for(const k of s.enable)connect(2,'skill/'+id,'skill/'+k,'激发','武学的激发栏位',url);
    for(const f of s.books)connect(2,'item/'+f,'skill/'+id,'研读','秘籍记录',url);
  }
  for(const [f,i] of Object.entries(d.items)){
    const url='../p/'+gameId+'/item/'+i.pageSlug+'.html';
    for(const [label,refs] of [['携带',i.carried],['出售',i.sold],['掉落',i.drop]]){
      for(const id of refs)connect(3,npc(id),'item/'+f,label,'物件来源记录，不推断持有先后。',url);
    }
  }
  for(const k of ['duan1','duan2','zhenjing','miji','yishu']){
    for(const w of ['tulongdao','yitianjian'])connect(3,'item//d/tulong/obj/'+w,'item//d/tulong/obj/'+k,'对砍产出','两件神兵共同参与。','blades.html');
  }
  for(const [f,n] of Object.entries(d.npcs)){
    for(const [i,s] of (n.story||[]).entries()){
      const id='scene/'+f+'/'+i,url='encounters.html#'+n.pageSlug;
      add(id,n.name+' · '+(i+1),url,s.fn||'剧情');
      const line=s.lines?.[0]||s.say?.[0]||s.fn;
      connect(4,npc(f),id,'支线',line,url);
      if(s.ob)connect(4,'item/'+s.ob,id,'交物',line,url);
      for(const k of s.gifts||[])connect(4,id,'item/'+k,'涉及物品',line,url);
      for(const k of s.learn||[])connect(4,id,'skill/'+k,'涉及武学',line,url);
    }
  }
  for(const [id,t,,intro,,names,skills] of novels){
    const url='novels.html#'+id;
    add('novel/'+id,'《'+t+'》',url,'作品');
    for(const [f,n] of Object.entries(d.npcs))if(names.split(' ').includes(n.name))connect(5,'novel/'+id,npc(f),'选录人物',intro,url);
    for(const k of skills.split(' '))connect(5,'novel/'+id,'skill/'+k,'武学对读',intro,url);
  }
  const starts=['npc//kungfu/class/wudang/zhang','fam/华山派','skill/lonely-sword','item//d/tulong/obj/yitianjian','npc//kungfu/class/gaibang/hong','novel/shediao'].map(k=>keys.get(k));
  // 独立脚本仅在图谱页加载，解压后的 file:// 页面也能读。
  fs.writeFileSync(path.join(dir,'network-data.js'),'window.archiveNetwork='+JSON.stringify({nodes,edges,starts})+';');
  fs.copyFileSync(new URL('./network-client.js',import.meta.url),path.join(dir,'network-client.js'));
  page('network','江湖关系图','点外围节点换一个中心，点关系查看出处。箭头表示记录的方向。对白和别称仅是线索，小说选录独立于游戏内关系。',
    '<div id="relmap"></div><script defer src="network-data.js"></script><script defer src="network-client.js"></script>'+
    entry('继续查阅',a('relations.html','人物关系谱原文')+' · '+a('novels.html','小说对读')+' · '+a('blades.html','神兵的去向')),false);
}
