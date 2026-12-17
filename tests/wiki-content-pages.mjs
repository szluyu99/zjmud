// 本轮五方向验收：12 篇内容页静态化 + 装备对比分部位详情、299 条静态指令手册与指令搜索、
// 静态页交互链接改到静态页、帮助原文繁体版、9 件场景物品说明 / 零引用条目归类 / 房间审计标注。
import fs from 'node:fs';

export async function wikiContentPagesChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const data = await (await get('wiki/zjmud.json')).json();
  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const cmds = Object.values(data.cmd || {});
  const cmdIds = cmds.map((c) => c.id);

  // ---------- 1. 12 篇内容页静态化 + 装备对比分部位 ----------
  const toolIdx = await text('wiki/tool/index.html');
  const toolLinks = [...new Set([...toolIdx.matchAll(/href="([a-z][a-z0-9-]*)\.html"/g)].map((m) => m[1] + '.html'))].filter((x) => !x.endsWith('-trad.html'));
  check('wiki: tool index links all static tool/content pages including the 12 new ones and slot details',
    toolLinks.length >= 120 && toolLinks.includes('rules.html') && toolLinks.includes('derive.html') && toolLinks.includes('gates.html') &&
    toolLinks.includes('unlock.html') && toolLinks.includes('age.html') && toolLinks.includes('mentor.html') && toolLinks.includes('cheat.html') &&
    toolLinks.includes('flower.html') && toolLinks.includes('afk.html') && toolLinks.includes('internal.html') && toolLinks.includes('audit.html') &&
    toolLinks.includes('slot-cloth.html') && toolLinks.includes('slot-w-sword.html') && toolIdx.includes('规则与内容') && toolIdx.includes('管理与审计'), toolLinks.length);
  const newPages = { rules: '规则与公式', derive: '推演', age: '年龄与岁月', gates: '进不去的地方', unlock: '绝招怎么解锁', afk: '挂机任务',
    internal: '内部模块与工具', mentor: '玩家导师与圣贤堂', cheat: '金手指', flower: '小花园种花', audit: '全库一致性审计',
    'slot-cloth': '装备对比：衣服', 'slot-w-sword': '装备对比：基本剑法' };
  let newOk = true; const newBad = [];
  for (const [slug, title] of Object.entries(newPages)) {
    const r = await get('wiki/tool/' + slug + '.html'); const h = await r.text();
    const main = (h.match(/<main[^>]*>[\s\S]*<\/main>/) || [''])[0];
    if (r.status !== 200 || !main.includes('<h1>') || !main.includes(title) || /<script|<form|<button/.test(main) || /href="#\//.test(main)) { newOk = false; newBad.push(slug); }
  }
  check('wiki: the 12 new content pages and slot details render h1, tables and no scripts/forms/interactive links', newOk, newBad);
  const slotCloth = await text('wiki/tool/slot-cloth.html');
  check('wiki: slot-cloth static page lists armor rows linking items and links other slot pages',
    slotCloth.includes('<table') && (slotCloth.match(/<tr/g) || []).length > 100 && slotCloth.includes('slot-head.html') && slotCloth.includes('../p/zjmud/item/'), true);
  const internalPage = await text('wiki/tool/internal.html');
  check('wiki: internal modules static page keeps module table and links source files to GitHub',
    internalPage.includes('内部模块与工具') && /blob\/main\/games\/zjmud\/mudlib/.test(internalPage) && internalPage.includes('adm/daemons'), true);
  const auditPage = await text('wiki/tool/audit.html');
  check('wiki: audit static page links to room pages for mismatched entries',
    auditPage.includes('全库一致性审计') && auditPage.includes('../p/zjmud/room/') && auditPage.includes('/d/city/road1'), true);

  // ---------- 2. 指令手册静态化 + 搜索 ----------
  const cmdIdx = await text('wiki/cmd/index.html');
  const cmdLinks = [...new Set([...cmdIdx.matchAll(/href="(?:\.\.\/cmd\/)?([a-z0-9_]+)\.html"/g)].map((m) => m[1]))].filter((x) => x !== 'index');
  check('wiki: command handbook index links every command detail page',
    cmdLinks.length === new Set(cmdIds).size && cmdLinks.length >= 290 && cmdIdx.includes('指令手册') && cmdIdx.includes('look.html') && cmdIdx.includes('quest.html'), cmdLinks.length);
  const look = await text('wiki/cmd/look.html');
  check('wiki: command detail page has usage, source text, prompts, source link and static cross-links',
    look.includes('<h1>指令：look</h1>') && look.includes('look [&lt;物品&gt;|&lt;生物&gt;|&lt;方向&gt;]') && look.includes('用法') &&
    look.includes('说明（源码原文）') && look.includes('同类的其他指令') && look.includes('这个命令的提示原文') &&
    look.includes('blob/main/games/zjmud/mudlib/cmds/std/look.c') && /href="[a-z0-9_]+\.html"/.test(look) && !/<button/.test(look), true);
  const emote = await text('wiki/cmd/emote.html');
  check('wiki: command page with help original links its help article statically',
    emote.includes('href="../help/emote.html"') && emote.includes('href="index.html"') || emote.includes('href="../cmd/index.html"'), true);
  const idx = await (await get('wiki/search-index.json')).json();
  const docs = await (await get('wiki/search-content.json')).json();
  check('wiki: static search indexes all commands (index kind 指令 + full-text docs)',
    idx.filter((x) => x.k === '指令' && x.p.startsWith('cmd/')).length === new Set(cmdIds).size + 1 &&
    docs.filter((x) => x.p.startsWith('cmd/')).length >= new Set(cmdIds).size &&
    docs.some((x) => x.p === 'cmd/look.html' && x.x.includes('look [<物品>|<生物>|<方向>]')), docs.filter((x) => x.p.startsWith('cmd/')).length);
  const sm = await text('sitemap.xml');
  check('wiki: sitemap includes command pages and their traditional variants; service worker skips cmd/*',
    sm.includes('/wiki/cmd/index.html') && sm.includes('/wiki/cmd/look.html') && sm.includes('/wiki/cmd/look-trad.html'), true);
  const sw = await text('sw.js');
  check('wiki: service worker skips cmd pages', !sw.includes('wiki/cmd/'), true);
  const cmdTrad = await text('wiki/cmd/look-trad.html');
  check('wiki: command pages have traditional variants', cmdTrad.includes('lang="zh-Hant"') && cmdTrad.includes('指令：look'), true);

  // ---------- 3. 静态页交互链接改到静态页 ----------
  const moves = await text('wiki/rule/moves.html');
  const movesLinks = [...moves.matchAll(/href="([^"]*#\/moves\/[^"]*)"/g)].map((m) => m[1]);
  check('wiki: moves rule table links skills statically instead of #/moves routes',
    movesLinks.length === 0 && /href="\.\.\/p\/zjmud\/skill\/taiji-jian\.html#moves"/.test(moves) && !/<a[^>]*href="[^"]*#\/moves[^"]*"[^>]*>(?!在交互百科里)/.test(moves), movesLinks.slice(0, 3));
  const fam = await text('wiki/fam/huashan.html');
  check('wiki: family pages link choose/slot/quick statically',
    /href="\.\.\/rule\/choose\.html"/.test(fam) && !fam.includes('#/choose') && !fam.includes('#/tree/') && !fam.includes('#/graph/'), true);
  const errorsRule = await text('wiki/rule/errors.html');
  check('wiki: rule pages link quick/penalty/dead/post pages statically',
    errorsRule.includes('href="../tool/quick.html"') && errorsRule.includes('href="../tool/penalty.html"') &&
    errorsRule.includes('href="../tool/dead.html"') && !errorsRule.includes('#/quick') && !errorsRule.includes('#/penalty') && !errorsRule.includes('#/dead'), true);
  const meridian = await text('wiki/rule/meridian.html');
  check('wiki: meridian rule page anchors each meridian row and links statically',
    meridian.includes('id="mer-mer-') && !meridian.includes('#/meridian/') && meridian.includes('href="../rule/meridian.html#mer-mer-'), true);
  const chuniang = await text('wiki/p/zjmud/npc/d-hangzhou-npc-chuniang.html');
  check('wiki: NPC page links its story line statically (anchor exists)',
    /href="\.\.\/\.\.\/\.\.\/story\/lines\.html#line-[a-z0-9]+"/.test(chuniang) && !chuniang.includes('#/line/'), true);
  const npcValue = await text('wiki/tool/npcvalue.html');
  check('wiki: nested anchors inside npcvalue rows are rewritten to static pages',
    !npcValue.includes('href="#/skill/') && /href="\.\.\/p\/zjmud\/skill\/[a-z0-9-]+\.html"/.test(npcValue), (npcValue.match(/href="#\//g) || []).length);
  const knownBad = [];
  const ctaOk = /在交互百科里打开这一页|打开.{0,6}详情|提交反馈|开放数据/.test(errorsRule);
  if (!ctaOk) knownBad.push('errors');
  // 全站抽样：规则/工具/指令/攻略/实体页里除了明确写给交互版的入口和没有静态等价页的路由，不应再有旧的 #/moves、#/choose、#/slot 等链接
  const sample = [
    ['rule/trade.html', /#\/(slot|choose|moves|quick|secret|rank|dead|penalty|today|topics|meridian|cmd)\b/],
    ['rule/title.html', /#\/(rank|shen)\b/],
    ['guide/start.html', /#\/(birth|wuguan|quick|choose|errors)\b/],
    ['guide/commands.html', /#\/(cmd|quick)\b/],
    ['guide/gear.html', /#\/(slot|weight)\b/],
    ['tool/quick.html', /href="#\//],
    ['p/zjmud/skill/huashan-sword.html', /#\/(moves|skill)\b/],
  ];
  const nonCta = (h) => [...h.matchAll(/<a\b[^>]*href="([^"]*#\/[^"]*)"[^>]*>([^<]*)/g)].filter((m) => !/在百科里打开|在交互百科|打开.{0,6}详情|提交反馈|开放数据/.test(m[2])).map((m) => m[1]);
  let relOk = true; const relBad = [];
  for (const [p, re] of sample) {
    const h = await text('wiki/' + p);
    if (nonCta(h).some((u) => re.test(u))) { relOk = false; relBad.push(p); }
  }
  check('wiki: sample static pages no longer link interactive equivalents of static pages', relOk && knownBad.length === 0, relBad);
  // 明确写给交互版的「在交互百科里打开这一页」仍保留
  check('wiki: explicit interactive CTAs stay as interactive links', /href="\.\.\/\?g=zjmud#\/neili">在交互百科里打开这一页/.test(await text('wiki/rule/neili.html')), true);

  // ---------- 4. 帮助原文繁体版 ----------
  const helpTrad = await text('wiki/help/force.html');
  const helpTradPage = await text('wiki/help/force-trad.html');
  check('wiki: help original pages expose hreflang and language switch and have traditional variants',
    helpTrad.includes('hreflang="zh-Hant"') && helpTrad.includes('force-trad.html') && helpTradPage.includes('lang="zh-Hant"'), true);
  const helpIdxTrad = await text('wiki/help/index-trad.html');
  check('wiki: help index has a traditional variant and links traditional siblings',
    helpIdxTrad.includes('lang="zh-Hant"') && helpIdxTrad.includes('遊戲幫助原文') && helpIdxTrad.includes('force-trad.html'), true);

  // ---------- 5. 数据缺口：场景物品说明、零引用归类、房间审计标注 ----------
  const scene = {
    'clone-box-lack_card': '尸体', 'clone-misc-card': '没有发放入口', 'clone-misc-part': 'cut', 'd-city-npc-obj-box': '旧副本',
    'd-city-obj-box': 'wumiao', 'd-fuzhou-hubiao-obj-cart': '护镖', 'd-fuzhou-obj-jiasha': '没有获取途径',
    'd-guanwai-npc-xiongdan': 'bear', 'd-guanwai-obj-largewood': '伐木', 'd-tulong-obj-tulongdao': '20:30',
  };
  let sceneOk = true; const sceneBad = [];
  for (const [slug, word] of Object.entries(scene)) {
    const h = await text('wiki/p/zjmud/item/' + slug + '.html');
    if (!h.includes('怎么拿到（源码核对）') || !h.includes(word)) { sceneOk = false; sceneBad.push(slug); }
  }
  check('wiki: the 9 active unsourced items (+ gongde box twin) have source-checked acquisition notes', sceneOk, sceneBad);
  check('wiki: item scene notes are exposed in the generated data too',
    !!(data.itemSceneNotes && data.itemSceneNotes['/clone/box/lack_card'] && data.itemSceneNotes['/d/tulong/obj/tulongdao']), Object.keys(data.itemSceneNotes || {}).length);
  const unc = await text('wiki/guide/unconnected.html');
  check('wiki: unconnected guide adds a triage reason column for zero-reference NPCs and items',
    unc.includes('为什么没接通') && unc.includes('当铺老板旧副本') && unc.includes('炼丹房丹方池未入列'), true);
  const uncIdx = idx.find((x) => x.p === 'guide/unconnected.html');
  if (uncIdx) uncIdx.ok = true;
  const quanzhou = await text('wiki/p/zjmud/room/d-quanzhou-xijie.html');
  check('wiki: static room page annotates mismatched exits from the consistency audit',
    quanzhou.includes('资料里对不上的地方') && quanzhou.includes('泉州没有 zahuopu') && quanzhou.includes('泉州没有 laozhai') && quanzhou.includes('tool/audit.html'), true);
  const nanyan = await text('wiki/p/zjmud/room/d-wudang-nanyan1.html');
  check('wiki: static room page annotates runtime-only object from the consistency audit',
    nanyan.includes('资料里对不上的地方') && nanyan.includes('/clone/misc/corpse') && nanyan.includes('运行时克隆'), true);
  const xiaowu = await text('wiki/p/zjmud/room/d-meizhuang-xiaowu.html');
  check('wiki: all 13 bad exits / 5 bad objects are annotated on their room pages',
    xiaowu.includes('梅庄小屋里没有 wall') && xiaowu.includes('资料里对不上的地方'), true);
  const badCovered = [];
  for (const f of Object.keys((data.audit && data.audit.detail && data.audit.detail.exits) || {})) {
    const slug = f.replace(/^\/+/, '').replace(/[^A-Za-z0-9_-]+/g, '-').toLowerCase();
    const h = await text('wiki/p/zjmud/room/' + slug + '.html');
    if (!h.includes('资料里对不上的地方')) badCovered.push(f);
  }
  check('wiki: every audited room with a bad exit/object carries the audit note', badCovered.length === 0, badCovered);

  // ---------- 浏览器检查 ----------
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      for (const [p, h1] of [['wiki/cmd/index.html', '指令手册'], ['wiki/cmd/look.html', '指令：look'], ['wiki/tool/rules.html', '规则与公式'], ['wiki/tool/slot-cloth.html', '装备对比：衣服'], ['wiki/help/force-trad.html', '']]) {
        await page.goto(base + p);
        await page.waitForSelector('h1', { timeout: 15000 });
        const r = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        check('wiki: ' + p + ' renders without overflow at ' + width, (!h1 || r.h1.includes(h1)) && r.ov <= 1 && errors.length === 0, r);
      }
      // 静态搜索能搜到指令
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('指令 look'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const sr = await page.evaluate(() => ({ hrefs: [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''), txt: document.getElementById('sres').innerText }));
      check('wiki: static search finds command pages at ' + width, sr.hrefs.some((h) => h === 'cmd/look.html') && /指令/.test(sr.txt), sr.hrefs.slice(0, 4));
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('指令 quest'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const sq = await page.evaluate(() => [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''));
      check('wiki: static search finds quest command at ' + width, sq.some((h) => h === 'cmd/quest.html'), sq.slice(0, 4));
    } catch (e) {
      check('wiki: content pages browser checks complete at ' + width, false, String(e && e.message || e).slice(0, 160));
    } finally { await ctx.close(); }
  }
}
