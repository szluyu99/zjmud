// 静态站搜索页：一个页面 + 一份精简索引 JSON，落到静态站的读者也能按名字找条目。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, absUrl, layout } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { helpSlugs } from './help-pages.mjs';
import { TOPICS } from './topics.mjs';

export function writeSearchPage(data, gameId, out, opts = {}) {
  const { maps, pfmItems } = buildMaps(data);
  const made = data.made || '';
  const idx = [];
  const push = (n, k, p, d) => { if (n) idx.push({ n: String(n), k, p, d: d ? String(d).slice(0, 90) : '' }); };
  for (const [id, s] of Object.entries(data.skills)) {
    push(s.name || id, '武功', 'p/' + gameId + '/skill/' + maps.skill[id] + '.html',
      [id, (s.enable || []).map((x) => (data.skills[x] || {}).name || x).join('、')].filter(Boolean).join(' · '));
  }
  for (const [f, n] of Object.entries(data.npcs)) {
    push(n.name || f, '人物', 'p/' + gameId + '/npc/' + maps.npc[f] + '.html',
      [n.nick, n.title, n.fam && n.fam.n, n.id].filter(Boolean).join(' · '));
  }
  for (const [f, i] of Object.entries(data.items)) {
    push(i.name || f, '物品', 'p/' + gameId + '/item/' + maps.item[f] + '.html', (i.ids || []).join(' / '));
  }
  for (const [rk, reg] of Object.entries(data.regions || {})) { if (!((reg && reg.rooms) || []).length) continue; push((reg.name || rk) + ' 区域导览', '区域', 'region/' + rk + '.html', ((reg.rooms || []).length) + ' 处地点 · 飞行点、特殊入口、师父和商店'); }
  for (const [f, r] of Object.entries(data.rooms)) {
    const rk = String(f).split('/')[2] || '';
    push(r.s || f, '地点', 'p/' + gameId + '/room/' + maps.room[f] + '.html', [((data.regions || {})[rk] || {}).name, f].filter(Boolean).join(' · '));
  }
  for (const fam of Object.keys(data.fams || {})) {
    push(fam, '门派', 'p/' + gameId + '/fam/' + maps.fam[fam] + '.html', ((data.fams[fam] || []).length) + ' 位人物');
  }
  for (const it of pfmItems) {
    push(it.pfm.name, '绝招', 'p/' + gameId + '/pfm/' + maps.pfm[it.key] + '.html', (data.skills[it.skillId] || {}).name || it.skillId);
  }
  const { list: hlist, map: hmap } = helpSlugs(data);
  for (const h of hlist) push(h.t || h.k, '帮助', 'help/' + hmap[h.k] + '.html', 'help/' + h.k);
  for (const g of (opts.guidesMeta || [])) push(g.title, '攻略', 'guide/' + g.slug + '.html', g.desc);
  for (const t of TOPICS) push(t.title, '专题', 'topic/' + t.slug + '.html', t.desc);
  const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  const docs = [];
  for (const g of (opts.guideDocs || [])) {
    if (String(g.slug || '').startsWith('room-entry-')) continue;
    for (const sec of (g.sections || [])) {
      const text = String(sec.text || '').slice(0, 4000);
      if (!text) continue;
      docs.push({ n: g.title + (sec.title ? ' · ' + sec.title : ''), k: '攻略', p: 'guide/' + g.slug + '.html' + (sec.id ? '#' + sec.id : ''), x: text });
    }
  }
  for (const h of hlist) {
    const text = strip(h.x || '').slice(0, 8000);
    if (text) docs.push({ n: h.t || h.k, k: '帮助', p: 'help/' + hmap[h.k] + '.html', x: text });
  }
  for (const [f, e] of Object.entries(data.roomEntry || {})) {
    if (!maps.room || !maps.room[f]) continue;
    const text = strip([e.label, e.short, e.detail].join(' '));
    if (text) docs.push({ n: ((data.rooms[f] || {}).s || f) + ' · 入口核对', k: '入口', p: 'p/' + gameId + '/room/' + maps.room[f] + '.html#entry', x: text });
  }
  // 归档与更新索引
  push('全部武功', '归档', 'p/' + gameId + '/list/skills.html', Object.keys(data.skills).length + ' 门武功');
  push('全部绝招', '归档', 'p/' + gameId + '/list/pfms.html', pfmItems.length + ' 个绝招');
  push('门派一览', '归档', 'p/' + gameId + '/list/fams.html', Object.keys(data.fams || {}).length + ' 个门派');
  push('全部人物', '归档', 'p/' + gameId + '/list/npcs.html', Object.keys(data.npcs).length + ' 位人物');
  push('全部物品', '归档', 'p/' + gameId + '/list/items.html', Object.keys(data.items).length + ' 件物品');
  push('全部地点', '归档', 'p/' + gameId + '/list/rooms.html', Object.keys(data.rooms).length + ' 处地点');
  push('资料总目录', '归档', 'p/' + gameId + '/index.html', '静态资料站入口');
  push('更新日志', '更新', 'updates/index.html', '数据变化与功能更新');
  push('游戏帮助原文', '帮助', 'help/index.html', hlist.length + ' 篇游戏内 help 原文');
  push('攻略与指南', '攻略', 'guide/index.html', '全部攻略索引');
  push('专题', '专题', 'topic/index.html', '按主题聚合的攻略与帮助');
  fs.writeFileSync(path.join(out, 'wiki', 'search-index.json'), JSON.stringify(idx));
  fs.writeFileSync(path.join(out, 'wiki', 'search-content.json'), JSON.stringify(docs));

  const p = 'search.html';
  const body = '<h1>搜索资料</h1><p class="lead">在静态资料站里按名字搜索：武功、人物、物品、地点、门派、绝招、帮助原文、攻略和专题。</p>' +
    '<form class="searchform" id="sform" role="search"><input id="sq" type="search" placeholder="例如：华山剑法、屠龙刀、侠客岛、独孤九剑" aria-label="搜索资料" autocomplete="off"><button type="submit">搜索</button></form>' +
    '<p class="muted" id="scount" aria-live="polite">正在载入索引…</p>' +
    '<ul class="sresults" id="sres"></ul>' +
    '<p class="muted" id="smore"></p>' +
    '<noscript><p class="muted">这个搜索页需要浏览器启用脚本；没有脚本时可以看<a href="p/' + gameId + '/list/index.html">分类归档</a>或<a href="p/' + gameId + '/index.html">资料总目录</a>。</p></noscript>' +
    '<script>(function(){' +
    'var idx=[],docs=[],inp=document.getElementById("sq"),res=document.getElementById("sres"),cnt=document.getElementById("scount"),more=document.getElementById("smore"),form=document.getElementById("sform");' +
    'function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c];});}' +
    'function snip(s,w){s=String(s||"").replace(/\\s+/g," ").trim();var p=s.toLowerCase().indexOf(w);if(p<0)p=0;var a=Math.max(0,p-40),b=Math.min(s.length,p+110);return (a?"…":"")+s.slice(a,b)+(b<s.length?"…":"");}' +
    'var q0="";try{q0=new URLSearchParams(location.search).get("q")||"";}catch(e){}if(q0)inp.value=q0;' +
    'function run(){var q=inp.value.trim().toLowerCase();if(!idx.length)return;if(!q){res.innerHTML="";cnt.textContent="共 "+idx.length+" 条资料，输入名称开始搜索。";more.textContent="";return;}' +
    'var terms=q.split(/\\s+/).filter(Boolean);function match(t){t=String(t).toLowerCase();for(var j=0;j<terms.length;j++)if(t.indexOf(terms[j])<0)return false;return true;}' +
    'var hit=[],i,e,d;for(i=0;i<idx.length;i++){e=idx[i];if(match(e.n+" "+e.d+" "+e.k))hit.push(e);}' +
    'for(i=0;i<docs.length;i++){d=docs[i];if(match(d.n+" "+d.x))hit.push(d);}' +
    'var shown=hit.slice(0,80);res.innerHTML=shown.map(function(e){return "<li><a href=\\""+esc(e.p)+"\\">"+esc(e.n)+"</a><span class=\\"sp\\">"+esc(e.k)+"</span>"+(e.d?"<span class=\\"sd\\">"+esc(e.d)+"</span>":(e.x?"<span class=\\"sd\\">"+esc(snip(e.x,terms[0]))+"</span>":""))+"</li>";}).join("");' +
    'cnt.textContent=q?("找到 "+hit.length+" 条（名称和全文），按关键词匹配"+(hit.length>shown.length?"（只显示前 80 条）":"")):"共 "+idx.length+" 条资料，输入名称开始搜索。";' +
    'more.textContent=hit.length>shown.length?"还有 "+(hit.length-shown.length)+" 条，换个更精确的关键词试试。":"";}' +
    'form.addEventListener("submit",function(e){e.preventDefault();run();try{var u=new URL(location.href);if(inp.value.trim())u.searchParams.set("q",inp.value.trim());else u.searchParams.delete("q");history.replaceState(null,"",u);}catch(e2){}});' +
    'inp.addEventListener("input",run);' +
    'Promise.all([fetch("search-index.json").then(function(r){return r.json();}),fetch("search-content.json").then(function(r){return r.ok?r.json():[];}).catch(function(){return [];})]).then(function(a){idx=a[0]||[];docs=a[1]||[];run();}).catch(function(){cnt.textContent="索引载入失败，请刷新重试。";});' +
    '})();</script>';
  const desc = '书剑江湖百科静态资料站搜索：按名称和全文查武功、人物、物品、地点、门派、绝招、帮助原文、攻略与房间入口核对。';
  fs.writeFileSync(path.join(out, 'wiki', p), layout({
    path: p, gameId, title: '搜索资料', desc, made,
    crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '搜索资料' }],
    body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: '搜索资料 · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
  }));
  return { urls: [absUrl(p)], count: idx.length };
}
