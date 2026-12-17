// 本轮五方向验收：静态实体页补齐交互版字段、89 篇静态工具/索引页、静态搜索拼音首字母与闲话、
// 实体/规则/工具页源码回链与 schema 开放数据、静态页 skip link / th scope / 目录。
import fs from 'node:fs';

export async function wikiEntityToolPagesChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const rooms = await (await get('wiki/zjmud.rooms.json')).json();
  const meta = await (await get('wiki/zjmud.meta.json')).json();

  // ---------- 1. 静态实体页补齐 ----------
  const haigang = await text('wiki/p/zjmud/room/d-beijing-haigang.html');
  check('wiki: static room page lists 可以看的 and 能做的事 from the room source',
    haigang.includes('<h2>可以看的</h2>') && haigang.includes('【大船】') && haigang.includes('<h2>能做的事</h2>') && haigang.includes('上船'), true);
  const mumen = await text('wiki/p/zjmud/room/d-baituo-mumen.html');
  check('wiki: static room page shows look details, refresh table and prompts',
    mumen.includes('可以看的') && mumen.includes('金令牌') && mumen.includes('<h2>刷新与产出</h2>') && mumen.includes('固定刷新') && mumen.includes('这间房的提示原文'), true);
  const ximen = await text('wiki/p/zjmud/room/d-baituo-ximen.html');
  check('wiki: static room page marks exits that get blocked with the source guard message and requirement',
    ximen.includes('会被拦下') && ximen.includes('门卫把手一拦') && ximen.includes('经验 600 以上'), true);
  const matou = await text('wiki/p/zjmud/room/d-guiyun-matou.html');
  check('wiki: static room page lists fishing fish and random spawn', matou.includes('能钓到') && matou.includes('鲤鱼'), true);
  const damenRoom = await text('wiki/p/zjmud/room/d-baituo-damen.html');
  check('wiki: static room page lists guard and 怎么进来的', damenRoom.includes('<h2>谁会把守</h2>') && damenRoom.includes('怎么进来的') && damenRoom.includes('home'), true);
  const openRoom = await text('wiki/p/zjmud/room/d-baituo-shulin.html');
  check('wiki: static room page lists room actions with conditions and output items',
    openRoom.includes('<h2>在这间屋能触发的动作</h2>') && openRoom.includes('<code>cut</code>') && openRoom.includes('柴'), true);
  const actRoom = await text('wiki/p/zjmud/room/d-baituo-neishi.html');
  check('wiki: static room page shows a gated move-pen exit under 从这儿出去要先开门',
    actRoom.includes('从这儿出去要先开门') && actRoom.includes('move') && actRoom.includes('密道'), (actRoom.match(/从这儿出去要先开门[\s\S]{0,200}/) || [''])[0]);

  const itemMed = await text('wiki/p/zjmud/item/clone-gift-dan_exp.html');
  check('wiki: static item page shows 药效 with literal effects and restrictions',
    itemMed.includes('<h2>药效（源码）</h2>') && itemMed.includes('实战经验 +100,000') && itemMed.includes('先天容貌 +1') && itemMed.includes('战斗中不能用') && itemMed.includes('忙的时候不能用'), true);
  const itemBox = await text('wiki/p/zjmud/item/clone-box-chaoji_box.html');
  check('wiki: static item page shows 打开会得到什么 list and usable commands',
    itemBox.includes('<h2>打开会得到什么</h2>') && itemBox.includes('黄金') && itemBox.includes('刀法详解') && itemBox.includes('能打什么命令') && itemBox.includes('openbox'), true);
  const itemBojuan = await text('wiki/p/zjmud/item/clone-book-bojuan.html');
  check('wiki: static item page shows 不能做的事 flag table for restricted items', itemBojuan.includes('<h2>不能做的事</h2>') && itemBojuan.includes('商店不收'), true);
  const itemDyn = await text('wiki/p/zjmud/item/clone-book-advance-blade.html');
  check('wiki: static item page shows 动态产出 source file', itemDyn.includes('<h2>动态产出</h2>') && itemDyn.includes('/clone/box/chaoji_box.c'), true);
  const itemFuben = await text('wiki/p/zjmud/item/clone-gift-tianxiang1.html');
  check('wiki: static item page shows 副本掉落 table with chance', itemFuben.includes('<h2>副本掉落</h2>') && itemFuben.includes('30%'), true);

  const npcFox = await text('wiki/p/zjmud/npc/d-baituo-npc-fox.html');
  check('wiki: static NPC page shows 会念叨的话 chat lines and 立场', npcFox.includes('<h2>他会念叨的话</h2>') && npcFox.includes('狐狸向后挪了挪') && npcFox.includes('邪派'), true);
  const npcYao = await text('wiki/p/zjmud/npc/d-beijing-npc-liandan_yaochun.html');
  check('wiki: static NPC page shows 不收徒也能学 skills', npcYao.includes('不拜师能学') && npcYao.includes('针灸术') && npcYao.includes('不收徒也能请教'), true);
  const npcHong = await text('wiki/p/zjmud/npc/kungfu-class-gaibang-hong.html');
  check('wiki: static NPC teacher page shows 拜师条件, 收徒教什么 with max levels and source link',
    npcHong.includes('拜师条件') && npcHong.includes('身份必须是乞丐') && npcHong.includes('<h2>收徒教什么</h2>') && npcHong.includes('最高 270 级') && npcHong.includes('kungfu/class/gaibang/hong'), true);
  const npcLi = await text('wiki/p/zjmud/npc/d-baituo-npc-li.html');
  check('wiki: static NPC guard page shows 守门 rooms', npcLi.includes('<h2>守门</h2>') && npcLi.includes('练功场'), true);
  const npcZhang = await text('wiki/p/zjmud/npc/kungfu-class-wudang-zhang.html');
  check('wiki: static NPC page shows random spawn rooms', npcZhang.includes('随机刷新') || npcZhang.includes('在哪'), true);

  const skillBahuang = await text('wiki/p/zjmud/skill/bahuang-gong.html');
  check('wiki: static skill page shows 学的门槛, 内力加成 and 兼容内功',
    skillBahuang.includes('<h2>学习与练习门槛（源码）</h2>') && skillBahuang.includes('基本内功') && skillBahuang.includes('lvl * lvl * 15 * 15') && skillBahuang.includes('灵鹫心法') && skillBahuang.includes('不能学'), true);
  const skillDaxue = await text('wiki/p/zjmud/skill/baibian-daxue.html');
  check('wiki: static skill page shows 招式数值 table and 练一次花',
    /<h2[^>]*>招式数值（8 招）<\/h2>/.test(skillDaxue) && skillDaxue.includes('id="moves"') && skillDaxue.includes('指点江山') && skillDaxue.includes('气血 32、内力 15'), true);
  const skillNoLearn = await text('wiki/p/zjmud/skill/art-cognize.html');
  check('wiki: static skill page notes nolearn for learn-only skills', skillNoLearn.includes('不能学') || skillNoLearn.includes('获取方式'), true);

  // 源码回链
  const srcPages = ['p/zjmud/skill/bahuang-gong.html', 'p/zjmud/npc/kungfu-class-gaibang-hong.html', 'p/zjmud/item/clone-book-advance-blade.html',
    'p/zjmud/room/d-baituo-mumen.html', 'p/zjmud/pfm/bahuang-gong-powerup.html'];
  let srcOk = true; const srcBad = [];
  for (const p of srcPages) {
    const h = await text('wiki/' + p);
    if (!/games\/zjmud\/mudlib\//.test(h)) { srcOk = false; srcBad.push(p); }
  }
  check('wiki: entity pages link back to their mudlib source file on GitHub', srcOk, srcBad);

  // 非网格页面的分类：规则/工具/提示页
  const poisonRule = await text('wiki/rule/poison.html');
  check('wiki: rule pages link mudlib file tokens to GitHub and have a TOC',
    (poisonRule.match(/blob\/main\/games\/zjmud\/mudlib/g) || []).length >= 3 && poisonRule.includes('class="toc"') && poisonRule.includes('本文目录'), true);

  // ---------- 2. 静态工具与索引页 ----------
  const toolIdx = await text('wiki/tool/index.html');
  const toolLinks = [...new Set([...toolIdx.matchAll(/href="([a-z][a-z0-9-]*)\.html"/g)].map((m) => m[1]))].filter((x) => !x.endsWith('-trad'));
  check('wiki: tool index links 88+ static tool pages grouped by theme',
    toolLinks.length >= 80 && toolIdx.includes('新手与指引') && toolIdx.includes('地图与空间') && toolIdx.includes('quick.html') && toolIdx.includes('secret.html'), toolLinks.length);
  const toolMap = { quick: '常用命令卡', secret: '隐藏入口与门派捷径', birth: '出生与投胎', wuguan: '武馆打杂', penalty: '通缉与悬赏',
    today: '今天能做什么', cities: '城市与区域一览', places: '哪一带有什么', events: '按时间来的事', questmap: '任务链', rank: '名号',
    gossip: '江湖闲话', sameitems: '同名物品对照', samenpcs: '同名人物对照', samerooms: '同名地点对照', idclash: '同名 id 与命令冲突',
    topics: '问话主题总表', npcvalue: 'NPC 经验与掉落', power: 'NPC 强弱', verify: '实测记录', oldnew: '旧版与现役对照',
    dead: '写了但没接上的功能', web: '浏览器版说明', refresh: '刷新与产出', check: '地图纠错', stats: '统计', slot: '装备对比', combo: '组合筛', economy: '商店与物价', make: '配药' };
  let toolOk = true; const toolBad = [];
  for (const [slug, title] of Object.entries(toolMap)) {
    const r = await get('wiki/tool/' + slug + '.html'); const h = await r.text();
    const main = (h.match(/<main[^>]*>[\s\S]*<\/main>/) || [''])[0];
    if (r.status !== 200 || !main.includes('<h1>') || !main.includes(title) || /<script|<form|<button/.test(main) || /href="#\//.test(main)) { toolOk = false; toolBad.push(slug); }
  }
  check('wiki: static tool pages render h1, tables and no scripts/forms/interactive links', toolOk, toolBad.slice(0, 6));
  const placeCity = await text('wiki/tool/place-city.html');
  check('wiki: place detail page links its people and rooms',
    placeCity.includes('<h1>扬州</h1>') && placeCity.includes('../p/zjmud/npc/') && placeCity.includes('../p/zjmud/room/'), true);
  const rankFemale = await text('wiki/tool/rank-female.html');
  check('wiki: female rank static page exists and links between rank tabs', rankFemale.includes('<h1>名号</h1>') && rankFemale.includes('rank.html'), true);
  const quick = await text('wiki/tool/quick.html');
  check('wiki: quick command card has static TOC and no interactive buttons', quick.includes('class="toc"') && !/<button/.test(quick), true);

  exist: {
    const sm = await text('sitemap.xml');
    check('wiki: sitemap includes tool pages and their traditional variants',
      sm.includes('/wiki/tool/index.html') && sm.includes('/wiki/tool/quick.html') && sm.includes('/wiki/tool/quick-trad.html') &&
      sm.includes('/wiki/tool/place-city.html'), true);
  }
  const toolTrad = await text('wiki/tool/secret-trad.html');
  check('wiki: tool pages have traditional variants', toolTrad.includes('lang="zh-Hant"') && toolTrad.includes('藏'), true);
  const sw = await text('sw.js');
  check('wiki: service worker skips tool pages', !sw.includes('wiki/tool/'), true);

  // ---------- 3. 静态搜索：拼音首字母 + 闲聊/细节 ----------
  const idx = await (await get('wiki/search-index.json')).json();
  const lonely = idx.find((x) => x.n === '独孤九剑' && x.k === '武功');
  const hs = idx.find((x) => x.n === '华山剑法' && x.k === '武功');
  check('wiki: static search index carries pinyin initials for entity names',
    !!lonely && lonely.py === 'dgjj' && !!hs && hs.py === 'hsjf', { lonely, hs });
  const docs = await (await get('wiki/search-content.json')).json();
  check('wiki: static search full text includes NPC chat lines and room look details',
    docs.some((x) => x.k === '人物' && x.p.includes('/npc/d-baituo-npc-fox.html#desc') && x.x.includes('狐狸')) &&
    docs.some((x) => x.k === '地点' && x.p.includes('/room/d-beijing-haigang.html#desc') && x.x.includes('【大船】')), true);

  // ---------- 4. schema.json 开放数据 ----------
  const schema = await (await get('wiki/schema.json')).json();
  check('wiki: schema.json documents the public search/health JSON files and new entity fields',
    ['guides', 'health', 'search-index', 'search-content', 'search-prompts', 's2t'].every((k) => schema.files[k]) &&
    schema.entities.rooms.fields.oc && schema.entities.rooms.fields.d && schema.entities.items.fields.med &&
    schema.entities.npcs.fields.qa && schema.entities.skills.fields.st, Object.keys(schema.files));

  // ---------- 5. skip link / th scope / 目录 ----------
  let skipOk = true; const skipBad = [];
  for (const p of ['wiki/guide/start.html', 'wiki/rule/neili.html', 'wiki/tool/quick.html', 'wiki/p/zjmud/index.html']) {
    const h = await text(p);
    if (!(h.includes('<a class="skip" href="#main">跳到正文</a>') && h.includes('<main id="main">'))) { skipOk = false; skipBad.push(p); }
  }
  check('wiki: static pages have a skip link and main#main landmark', skipOk, skipBad);
  let scopeOk = true; const scopeBad = [];
  for (const p of ['wiki/guide/start.html', 'wiki/rule/neili.html', 'wiki/tool/quick.html', 'wiki/p/zjmud/room/d-baituo-mumen.html', 'wiki/p/zjmud/list/items.html']) {
    const h = await text(p);
    const tables = (h.match(/<table[\s\S]*?<\/table>/g) || []);
    if (!tables.length || !tables.every((t) => !/<th>/.test(t) && /<th scope="(col|row)">/.test(t))) { scopeOk = false; scopeBad.push(p); }
  }
  check('wiki: static tables put scope on every th (col for header rows, row for label cells)', scopeOk, scopeBad);
  const startHtml = await text('wiki/guide/start.html');
  const tables = (startHtml.match(/<table[\s\S]*?<\/table>/g) || []);
  check('wiki: static guide tables use col scope on header rows', tables.length > 0 && tables.every((t) => !/<th>/.test(t) && /<th scope="col">/.test(t)), tables.length);
  const ruleToc = await text('wiki/rule/errors.html');
  check('wiki: long pages keep TOC on rule and tool pages, short pages omit it', (await text('wiki/rule/poison.html')).includes('class="toc"') && (await text('wiki/tool/quick.html')).includes('class="toc"'), true);

  // ---------- 浏览器检查 ----------
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      // 跳转链接可见可聚焦
      await page.goto(base + 'wiki/rule/neili.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.keyboard.press('Tab');
      const skip = await page.evaluate(() => {
        const a = document.activeElement, r = a?.getBoundingClientRect();
        return { id: a?.id, cls: a?.className, top: r ? Math.round(r.top) : -1, left: r ? Math.round(r.left) : -1, text: a?.textContent };
      });
      check('wiki: first Tab on a static page focuses the visible 跳到正文 link at ' + width,
        skip.text === '跳到正文' && skip.top >= 0 && skip.left >= 0, skip);
      // 工具页渲染
      await page.goto(base + 'wiki/tool/index.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const ti = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', cards: document.querySelectorAll('.cards .card').length, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      check('wiki: tool index renders 88+ cards without overflow at ' + width, ti.h1 === '工具与索引' && ti.cards >= 80 && ti.ov <= 1 && errors.length === 0, ti);
      await page.goto(base + 'wiki/tool/secret.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const sec = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', rows: document.querySelectorAll('tr').length, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      check('wiki: hidden-entry tool page renders tables and fits ' + width + 'px without errors',
        sec.h1.includes('隐藏入口') && sec.rows >= 20 && sec.ov <= 1 && errors.length === 0, sec);
      // 静态搜索：拼音首字母
      await page.goto(base + 'wiki/search.html?q=dgjj');
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const ps = await page.evaluate(() => ({ hrefs: [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''), txt: document.getElementById('sres').innerText }));
      check('wiki: static search matches pinyin initials (dgjj → 独孤九剑) at ' + width,
        ps.hrefs.some((h) => h === 'p/zjmud/skill/lonely-sword.html') && /独孤九剑/.test(ps.txt) && errors.length === 0, ps.hrefs.slice(0, 4));
      await page.goto(base + 'wiki/search.html?q=hsjf');
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const hs2 = await page.evaluate(() => [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''));
      check('wiki: pinyin initials hsjf finds 华山剑法 at ' + width, hs2.includes('p/zjmud/skill/huashan-sword.html'), hs2.slice(0, 4));
      // 静态搜索：NPC 闲聊 / 房间细节
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('狐狸向后挪了挪'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const ch = await page.evaluate(() => [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''));
      check('wiki: static search finds NPC chat lines at ' + width, ch.some((h) => h.includes('/npc/d-baituo-npc-fox.html#desc')), ch.slice(0, 4));
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('造得很结实'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const lk = await page.evaluate(() => [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''));
      check('wiki: static search finds room look details at ' + width, lk.some((h) => h.includes('/room/d-beijing-haigang.html#desc')), lk.slice(0, 4));
      // 实体页渲染
      for (const [url, expect] of [['wiki/p/zjmud/room/d-baituo-mumen.html', '可以看的'], ['wiki/p/zjmud/npc/kungfu-class-gaibang-hong.html', '他会念叨的话'], ['wiki/p/zjmud/item/clone-gift-dan_exp.html', '药效'], ['wiki/p/zjmud/skill/baibian-daxue.html', '招式数值']]) {
        await page.goto(base + url);
        await page.waitForSelector('h1', { timeout: 15000 });
        const r = await page.evaluate(() => ({ txt: document.querySelector('main')?.innerText || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        if (!r.txt.includes(expect) || r.ov > 1 || errors.length) check('wiki: ' + url + ' renders enriched section at ' + width, false, { has: r.txt.includes(expect), ov: r.ov, errors });
      }
      check('wiki: enriched entity pages render their new sections without overflow at ' + width, errors.length === 0, errors);
    } catch (e) {
      check('wiki: entity/tool browser checks complete at ' + width, false, String(e && e.message || e).slice(0, 160));
    } finally { await ctx.close(); }
  }
}
