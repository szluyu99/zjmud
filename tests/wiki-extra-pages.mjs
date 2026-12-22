// 本轮验收：任务规划/任务向导静态页、战斗数值计算器静态页与 CSV/开放数据页、提示原文武功分字母子页、
// 搜索分步载入与结果去重、实体页元描述与结构化数据、区域↔哪一带互链、攻略页尾改资料总目录。
import fs from 'node:fs';

export async function wikiExtraPagesChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const data = await (await get('wiki/zjmud.json')).json();

  // ---------- 1. 任务规划 / 任务向导 / 计算器 / 开放数据 静态页 ----------
  const planIdx = await text('wiki/plan/index.html');
  check('wiki: plan index lists item/skill planning pages by initial',
    planIdx.includes('<h1>任务规划</h1>') && planIdx.includes('怎么拿') && /href="[a-z]+-[a-z0-9]+\.html"/.test(planIdx), planIdx.length);
  const planSkill = await text('wiki/plan/hsjf-1bmaosq.html');
  check('wiki: static plan page rewrites steps to static pages and keeps copyable commands',
    planSkill.includes('<h1>怎么拿：华山剑法</h1>') && planSkill.includes('拜令狐冲') && !planSkill.includes('拜风清扬') && planSkill.includes('<code>fly ') && !planSkill.includes('goto /') &&
    planSkill.includes('href="../p/zjmud/room/') && !planSkill.includes('#/skill/') && !planSkill.includes('<button') && !planSkill.includes('<form'), planSkill.length);
  const planItem = await text('wiki/plan/xhx-3svf8k.html');
  check('wiki: static plan page for a crafted item shows steps via static pages',
    planItem.includes('怎么拿：绣花鞋') && planItem.includes('<ol class="plan">') && planItem.includes('href="../p/zjmud/') && !planItem.includes('#/npc/'), planItem.slice(0, 160));
  const planCount = fs.readdirSync(new URL('../site/wiki/plan', import.meta.url)).filter((f) => f.endsWith('.html') && !f.endsWith('-trad.html')).length;
  check('wiki: plan pages cover all distinct item and skill names', planCount >= 1400, planCount);
  const askIdx = await text('wiki/ask/index.html');
  check('wiki: ask index lists all ask topics with counts and links',
    askIdx.includes('<h1>任务向导</h1>') && askIdx.includes('536') && askIdx.includes('href="zm-3zbal.html"') && askIdx.includes('href="qzj-'), askIdx.length);
  const askZm = await text('wiki/ask/zm-3zbal.html');
  check('wiki: static ask topic page lists NPCs, answers and rewards with static links',
    askZm.includes('<h1>任务向导：张妈</h1>') && askZm.includes('金花') && askZm.includes('../p/zjmud/npc/') &&
    askZm.includes('绣花鞋') && !askZm.includes('#/npc/') && !askZm.includes('<form') && !askZm.includes('<button'), askZm.length);
  const askCount = fs.readdirSync(new URL('../site/wiki/ask', import.meta.url)).filter((f) => f.endsWith('.html') && !f.endsWith('-trad.html')).length - 1;
  check('wiki: ask pages cover all missive topics', askCount === 536, askCount);

  const calc = await text('wiki/calc.html');
  check('wiki: static calculator page has inputs, sources and embedded script, no stray buttons',
    calc.includes('<h1>战斗数值计算器</h1>') && calc.includes('id="calc-form"') && calc.includes('id="c-atk-skill"') &&
    calc.includes('calc-data.json') && calc.includes('<script>') && !/<button/.test(calc) && calc.includes('guide/fight.html'), calc.length);
  const calcData = await (await get('wiki/calc-data.json')).json();
  check('wiki: calculator data json has activities, pfm formulas and fightable npcs',
    calcData.act.length > 150 && calcData.pfm.length > 100 && calcData.npc.length > 800 && calcData.npc[0].length === 12 && calcData.jialiDiv === 300,
    { act: calcData.act.length, pfm: calcData.pfm.length, npc: calcData.npc.length });

  const dataPage = await text('wiki/data.html');
  check('wiki: static open-data page lists json files, csv exports, deep links and schema version',
    dataPage.includes('<h1>开放数据</h1>') && dataPage.includes('zjmud.skills.json') && dataPage.includes('items.csv') &&
    dataPage.includes('encodeURIComponent') && dataPage.includes('schema 版本 v1') && dataPage.includes('calc-data.json'), dataPage.length);
  const schema = await (await get('wiki/schema.json')).json();
  check('wiki: schema.json documents csv exports and calc-data',
    ['items.csv', 'skills.csv', 'rooms.csv', 'npcs.csv', 'calc-data'].every((k) => schema.files[k]), Object.keys(schema.files).length);
  for (const [f, header, rows] of [['items.csv', '"名称","文件"', 1594], ['skills.csv', '"名称","编号"', 383], ['npcs.csv', '"名称","文件"', 1421], ['rooms.csv', '"名称","文件"', 3354]]) {
    const r = await get('wiki/' + f); const buf = Buffer.from(await r.arrayBuffer()); const t = buf.toString('utf8');
    check('wiki: csv export ' + f + ' has BOM, header and all rows', r.status === 200 && buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF && t.includes(header) && t.split('\r\n').length === rows + 2, t.split('\r\n').length);
  }
  const about = await text('wiki/about.html');
  check('wiki: static about page explains data sources and links exports',
    about.includes('<h1>这是什么</h1>') && about.includes('每条结论的依据') && about.includes('href="data.html"') && about.includes('items.csv') && about.includes('源码直读') &&
    about.includes('<h1>'), about.length);
  const allPage = await text('wiki/all.html');
  check('wiki: static all-pages page groups links by purpose without interactive hash links',
    allPage.includes('<h1>全部页面</h1>') && allPage.includes('查资料') && !allPage.includes('href="#/'), allPage.length);
  const changes = await text('wiki/changes.html');
  check('wiki: static changes page shows diff counts and links updates',
    changes.includes('<h1>版本变化</h1>') && changes.includes('上一版') && changes.includes('updates/index.html'), changes.length);

  // ---------- 2. 提示原文武功子页 ----------
  const kfIdx = await text('wiki/prompts/kungfu.html');
  const kfSubs = [...new Set([...kfIdx.matchAll(/href="(kungfu-[a-z0-9-]+\.html)"/g)].map((m) => m[1]))].filter((x) => !x.endsWith('-trad.html'));
  let kfTotal = 0, kfOk = true; const kfBad = [];
  for (const s of kfSubs) {
    const r = await get('wiki/prompts/' + s); const h = await r.text();
    const n = (h.match(/<tr id="p\d+">/g) || []).length;
    kfTotal += n;
    if (r.status !== 200 || !n || h.length > 400000) { kfOk = false; kfBad.push([s, r.status, h.length]); }
  }
  const kfGroupCount = (data.prompts || []).filter((p) => String((p.f || [])[0] || '').startsWith('/kungfu/')).length;
  check('wiki: kungfu prompts split by first letter into smaller pages covering all prompts',
    kfOk && kfSubs.length >= 20 && kfTotal === kfGroupCount && !/<tr id="p\d+">/.test(kfIdx), { subs: kfSubs.length, kfTotal, kfGroupCount, kfBad });
  const kfTrad = await text('wiki/prompts/kungfu-skill-h-trad.html');
  check('wiki: kungfu prompt subpages have traditional variants', kfTrad.includes('lang="zh-Hant"') && kfTrad.includes('武功'), true);

  // ---------- 3. 搜索索引去重 ----------
  const idx = await (await get('wiki/search-index.json')).json();
  const docs = await (await get('wiki/search-content.json')).json();
  const prompts = await (await get('wiki/search-prompts.json')).json();
  const docKeys = new Map();
  for (const d of docs.concat(prompts)) { const k = d.k + '|' + d.p + '|' + d.n; docKeys.set(k, (docKeys.get(k) || 0) + 1); }
  check('wiki: full-text docs are deduplicated per kind+path+name',
    [...docKeys.values()].every((n) => n === 1) && docs.some((d) => d.p === 'item/shops.html' && d.x.includes('出售')) && prompts.length === (data.prompts || []).length,
    { docs: docs.length, dup: [...docKeys].filter(([, n]) => n > 1).length });
  check('wiki: search index carries plan/ask/calc/data/about/all/changes entries',
    ['plan/index.html', 'ask/index.html', 'calc.html', 'data.html', 'about.html', 'all.html', 'changes.html'].every((p) => idx.some((x) => x.p === p)), idx.filter((x) => ['plan/index.html', 'ask/index.html', 'calc.html', 'data.html', 'about.html', 'all.html', 'changes.html'].includes(x.p)).length);

  // ---------- 4. 元描述 / 结构化数据 / 互链 / CTA ----------
  const guo = await text('wiki/p/zjmud/npc/d-xiangyang-npc-guo.html');
  const cave = await text('wiki/p/zjmud/room/d-baituo-cave1.html');
  const item = await text('wiki/p/zjmud/item/clone-weapon-changjian.html');
  const mdOf = (h) => (h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  check('wiki: entity meta descriptions include source descriptions/skills (longer than template)',
    mdOf(guo).length >= 30 && mdOf(cave).length >= 30 && mdOf(item).length >= 30 && /剑|武功|拳|郭府|洞|长剑/.test(mdOf(guo) + mdOf(cave) + mdOf(item)),
    { guo: mdOf(guo), cave: mdOf(cave), item: mdOf(item) });
  const ldTypes = (h) => [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])['@type']);
  check('wiki: entity pages carry typed structured data (Person/Place/Course) alongside WebPage and breadcrumbs',
    ldTypes(guo).includes('Person') && ldTypes(cave).includes('Place') && ldTypes(item).includes('WebPage') &&
    ldTypes(await text('wiki/p/zjmud/skill/huashan-sword.html')).includes('Course'), { guo: ldTypes(guo), cave: ldTypes(cave) });
  const regHs = await text('wiki/region/huashan.html');
  const placeHs = await text('wiki/tool/place-huashan.html');
  check('wiki: region guide and place page link each other both ways',
    regHs.includes('../tool/place-huashan.html') && placeHs.includes('../region/huashan.html'), true);
  const guideStart = await text('wiki/guide/start.html');
  check('wiki: guide pages end with a static hub link instead of a bare interactive CTA',
    guideStart.includes('回资料总目录') && !guideStart.includes('打开交互式百科'), true);
  const cmdIdx = await text('wiki/cmd/index.html');
  const cmpIdx = await text('wiki/cmp/index.html');
  check('wiki: cmd and cmp index pages no longer open the interactive equivalents of themselves',
    !cmdIdx.includes('#/cmd') && !cmpIdx.includes('#/cmp'), true);
  const hub = await text('wiki/p/zjmud/index.html');
  check('wiki: hub links cmp/plan/ask/calc/data/about/all/changes',
    ['cmp/index.html', 'plan/index.html', 'ask/index.html', 'calc.html', 'data.html', 'about.html', 'all.html', 'changes.html'].every((x) => hub.includes('href="../../' + x + '"')), true);
  const kedian = await text('wiki/p/zjmud/room/d-city-kedian.html');
  check('wiki: wizard test room entry is labelled instead of raw file path', !kedian.includes('找 <code>workroom</code>') && kedian.includes('巫师测试房间'), true);

  // ---------- 4b. 站点瘦身：非百科游戏只留小地图精简包，小地图改读 map.json ----------
  {
    const mapZ = await (await get('wiki/zjrogue.map.json')).json();
    const mapM = await (await get('wiki/zjmud.map.json')).json();
    check('wiki: minimap map.json carries rooms/npcs/items/fly for both games',
      Object.keys(mapZ.rooms || {}).length > 3000 && Object.keys(mapZ.npcs || {}).length > 1000 && Object.keys(mapZ.items || {}).length > 1000 &&
      Array.isArray(mapZ.fly) && mapZ.fly.length > 20 && Object.keys(mapM.rooms || {}).length > 3000 &&
      mapZ.rooms['/d/city/kedian'] && mapZ.rooms['/d/city/kedian'].e && mapZ.rooms['/d/city/kedian'].s === '宝昌客栈' &&
      !('lg' in mapZ.rooms['/d/city/kedian']) && mapZ.npcs['/d/city/npc/xiaoer'] && mapZ.npcs['/d/city/npc/xiaoer'].name === '店小二',
      { r: Object.keys(mapZ.rooms).length, n: Object.keys(mapZ.npcs).length, i: Object.keys(mapZ.items).length });
    check('wiki: zjrogue wiki dump and shards are not published (only the slim map.json)',
      (await get('wiki/zjrogue.json')).status === 404 && (await get('wiki/zjrogue.rooms.json')).status === 404 &&
      (await get('wiki/zjrogue.meta.json')).status === 404 && (await get('wiki/zjrogue.npcs.json')).status === 404,
      true);
    const mm = await text('minimap.js');
    check('wiki: in-game minimap loads map.json and falls back to the full dump',
      mm.includes(".map.json") && mm.includes("'.json'") && mm.includes('function wLoad'), true);
    const swTxt = await text('sw.js');
    check('wiki: service worker manifest includes map.json for both games and no zjrogue dump',
      swTxt.includes('"wiki/zjmud.map.json"') && swTxt.includes('"wiki/zjrogue.map.json"') && !swTxt.includes('"wiki/zjrogue.json"'), true);
    const schema2 = await (await get('wiki/schema.json')).json();
    check('wiki: schema documents the minimap map.json file', !!schema2.files.map && /小地图/.test(schema2.files.map.what), Object.keys(schema2.files).length);
  }

  // ---------- 5. 浏览器：计算器交互、搜索结果去重与分步载入、手机不溢出 ----------
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/calc.html');
      await page.waitForFunction(() => /攻击值 ap/.test(document.getElementById('calc-out')?.innerText || ''), null, { timeout: 15000 });
      const c0 = await page.evaluate(() => document.getElementById('calc-out').innerText);
      await page.fill('#c-atk-lv', '300'); await page.fill('#c-dodge-lv', '100'); await page.fill('#c-parry-lv', '0');
      await page.waitForFunction(() => /3,700/.test(document.getElementById('calc-out')?.innerText || ''), null, { timeout: 5000 });
      const c1 = await page.evaluate(() => document.getElementById('calc-out').innerText);
      check('wiki: static calculator computes default and updates live at ' + width, /1,800/.test(c0) && /3,700/.test(c1) && /22\.9%/.test(c1) && /67\.9%/.test(c1), c1.slice(0, 100));
      await page.fill('#c-atk-lv', '200'); await page.fill('#c-dodge-lv', '200'); await page.fill('#c-parry-lv', '200');
      await page.selectOption('#c-atk-skill', 'huashan-sword'); await page.waitForTimeout(150);
      await page.selectOption('#c-atk-move', '0'); await page.waitForTimeout(150);
      const cf = await page.evaluate(() => ({ dmg: document.getElementById('c-dmgpct').value, out: document.getElementById('calc-out').innerText }));
      check('wiki: static calculator picks move modifiers at ' + width, cf.dmg === '30' && /1,980/.test(cf.out), cf.dmg);
      await page.selectOption('#c-pfm', '0'); await page.waitForTimeout(150);
      check('wiki: static calculator evaluates pfm formula at ' + width, /1,800 – 2,699/.test(await page.locator('#c-pfm-out').innerText()), '');
      await page.fill('#c-npc-q', '李管家'); await page.waitForTimeout(150);
      await page.selectOption('#c-npc', '/d/baituo/npc/li'); await page.waitForTimeout(150);
      const no = await page.locator('#c-npc-out').innerText();
      check('wiki: static calculator estimates against an NPC at ' + width, /李管家/.test(no) && /命中/.test(no) && /护甲/.test(no) && /经验 250,000/.test(no), no.slice(0, 100));
      const co = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: static calculator page fits ' + width + 'px', co <= 1 && errors.length === 0, { co, errors });

      // 搜索去重：华山派 不再出现两条同名同页
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('华山派'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const dupCheck = await page.evaluate(() => {
        const all = [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') + '|' + a.textContent);
        return { dups: all.length - new Set(all).size, first: all.slice(0, 6) };
      });
      check('wiki: static search results have no duplicate title+link at ' + width, dupCheck.dups === 0, dupCheck);
      // 分步载入：名称结果先出、全文随后补齐
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('造得很结实'));
      await page.waitForFunction(() => [...document.querySelectorAll('#sres li a')].some((a) => /d-beijing-haigang\.html#desc/.test(a.getAttribute('href') || '')), null, { timeout: 15000 });
      check('wiki: static search full-text arrives after progressive load at ' + width, errors.length === 0, errors);
      // 提示原文子页与规划/向导/开放数据页手机不溢出
      for (const [p, expect] of [
        ['wiki/plan/hsjf-1bmaosq.html', '怎么拿：华山剑法'], ['wiki/plan/index.html', '任务规划'], ['wiki/ask/zm-3zbal.html', '任务向导：张妈'],
        ['wiki/ask/index.html', '任务向导'], ['wiki/data.html', '开放数据'], ['wiki/about.html', '这是什么'], ['wiki/all.html', '全部页面'],
        ['wiki/changes.html', '版本变化'], ['wiki/prompts/kungfu.html', '武功'], ['wiki/prompts/kungfu-skill-h.html', '武功'],
      ]) {
        await page.goto(base + p);
        await page.waitForSelector('h1', { timeout: 15000 });
        const r = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        if (!r.h1.includes(expect) || r.ov > 1 || errors.length) check('wiki: ' + p + ' renders without overflow at ' + width, false, r);
      }
      check('wiki: new plan/ask/calc/data/prompts pages render without overflow at ' + width, errors.length === 0, errors);
    } catch (e) {
      check('wiki: extra pages browser checks complete at ' + width, false, String(e && e.message || e).slice(0, 160));
    } finally { await ctx.close(); }
  }
}
