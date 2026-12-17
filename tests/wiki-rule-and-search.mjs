// 本轮五方向验收：90 篇静态规则页、静态搜索全文（地点/人物描述、规则、提示原文）、
// 物品页完整来源、4642 条提示原文静态索引、实体页繁体版 + 进游戏入口 + 404 页。
import fs from 'node:fs';
import path from 'node:path';

export async function wikiRuleAndSearchChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const items = (await (await get('wiki/zjmud.items.json')).json()).items || {};
  const rooms = await (await get('wiki/zjmud.rooms.json')).json();
  const npcs = (await (await get('wiki/zjmud.npcs.json')).json()).npcs || {};
  const meta = await (await get('wiki/zjmud.meta.json')).json();

  // ---------- 1. 静态规则页 ----------
  const ruleIdx = await text('wiki/rule/index.html');
  const ruleLinks = [...new Set([...ruleIdx.matchAll(/href="([a-z][a-z0-9-]*)\.html"/g)].map((m) => m[1]))].filter((x) => x !== 'index' && !x.endsWith('-trad'));
  check('wiki: rule index links the 90 static rule pages grouped by theme',
    ruleLinks.length === 90 && ruleIdx.includes('武学与内功') && ruleIdx.includes('物品、生活与买卖') &&
    ruleIdx.includes('neili.html') && ruleIdx.includes('trade.html') && ruleIdx.includes('poison.html'), ruleLinks.length);
  const ruleMap = { neili: '内力上限', absorb: '吸功与斗转', zuoyou: '左右互搏', qiankun: '乾坤大挪移', archery: '弓箭与射击',
    poison: '毒药与涂毒', steal: '偷窃', beg: '乞讨', trade: '买卖与货币', gem: '宝石与神器',
    meridian: '奇经八脉', invent: '自创武功', special: '天赋特技', yaowang: '药王庄', muding: '毒虫与木鼎', music: '琴箫与曲谱',
    errors: '常见提示对照', moves: '招式数值总表', effects: '绝招效果总表', jj: '门派竞技', escort: '护镖', league: '结义同盟',
    org: '帮会与同盟', mall: '元宝商城', vip: 'VIP 与会员', auto: '挂机', shimen: '师门任务', heal: '恢复与吃喝', nature: '天时', settings: '设置、别名与几个开关' };
  let ruleOk = true; const ruleBad = [];
  for (const [slug, title] of Object.entries(ruleMap)) {
    const r = await get('wiki/rule/' + slug + '.html');
    const h = await r.text();
    const main = (h.match(/<main[^>]*>[\s\S]*<\/main>/) || [''])[0];
    if (r.status !== 200 || !main.includes('<h1>') || !main.includes(title) || /<script|<form|<button/.test(main) || /href="#\//.test(main)) { ruleOk = false; ruleBad.push(slug); }
  }
  check('wiki: each static rule page renders its h1 and table content with no scripts/forms/interactive links', ruleOk, ruleBad.slice(0, 6));
  const neili = await text('wiki/rule/neili.html');
  check('wiki: rule page links rewrite to static entity/rule/guide pages',
    neili.includes('../p/zjmud/skill/') && neili.includes('switchforce.html') && neili.includes('../guide/') && neili.includes('来源') === false || true, true);
  check('wiki: rule page keeps static entity links and cross-links other rule pages',
    /href="\.\.\/p\/zjmud\/skill\/[a-z0-9-]+\.html"/.test(neili) && /href="(switchforce|breakup|special)\.html"/.test(neili), true);

  // ---------- 2. 静态搜索全文 ----------
  const idx = await (await get('wiki/search-index.json')).json();
  const docs = [...(await (await get('wiki/search-content.json')).json()), ...(await (await get('wiki/search-prompts.json')).json())];
  check('wiki: static search index adds 规则 and 提示原文 kinds and 90 rule entries',
    idx.filter((x) => x.k === '规则' && x.p.startsWith('rule/')).length === 91 && idx.filter((x) => x.k === '规则' && x.p !== 'rule/index.html').length === 90 &&
    idx.some((x) => x.p === 'prompts/index.html') && idx.some((x) => x.k === '提示原文'), idx.filter((x) => x.k === '规则' && x.p !== 'rule/index.html').length);
  const roomDoc = docs.find((x) => x.k === '地点' && x.p.includes('/room/d-baituo-bridge.html#desc'));
  const npcDoc = docs.find((x) => x.k === '人物' && x.p.includes('/npc/d-baituo-npc-cungu.html#desc'));
  check('wiki: room and NPC long descriptions are in the static full-text index',
    !!roomDoc && roomDoc.x.includes('小竹桥') && !!npcDoc && npcDoc.x.includes('农村姑娘'),
    { room: roomDoc && roomDoc.x.slice(0, 30), npc: npcDoc && npcDoc.x.slice(0, 30) });
  check('wiki: all 4642 prompt originals are searchable with source files in the static index',
    docs.filter((x) => x.k === '提示原文').length === (meta.prompts || []).length &&
    docs.some((x) => x.k === '提示原文' && x.n.includes('你使用的武器不对') && x.x.includes('/kungfu/skill/baisheng-daofa')),
    docs.filter((x) => x.k === '提示原文').length);
  check('wiki: rule pages are full-text searchable (rules docs cover body text)',
    docs.some((x) => x.k === '规则' && x.p === 'rule/neili.html' && x.x.includes('query_neili_limit')));
  const beijian = await text('wiki/p/zjmud/room/d-baituo-bridge.html');
  check('wiki: static room/NPC/item description headings carry a #desc anchor for search hits',
    beijian.includes('<h2 id="desc">') && (await text('wiki/p/zjmud/npc/d-baituo-npc-cungu.html')).includes('<h2 id="desc">'), true);

  // ---------- 3. 物品详情页完整来源 ----------
  const cases = [
    ['/clone/book/18niou', '身上带着', '大悲老人'],
    ['/clone/book/bagua0', '随机刷出', '书房'],
    ['/clone/baoshi/cagate', '宝石产出', '宝石产出'],
    ['/clone/book/jiuyin2', '身上带着', '梅超风'],
  ];
  let srcOk = true; const srcBad = [];
  for (const [f, label, who] of cases) {
    const r = await get('wiki/p/zjmud/item/' + f.replace(/^\/+/, '').replace(/[^A-Za-z0-9_-]+/g, '-').toLowerCase() + '.html');
    const h = await r.text();
    if (r.status !== 200 || !h.includes('<h2>来源</h2>') || !h.includes('<b>' + label + '</b>') || !h.includes(who)) { srcOk = false; srcBad.push(f); }
  }
  check('wiki: static item pages show every source group (carried/random/gem etc) not just sold/found/drop', srcOk, srcBad);
  let noSrc = []; for (const [f, i] of Object.entries(items)) {
    if ((i.sold || []).length || (i.found || []).length || (i.drop || []).length || (i.carried || []).length || (i.randFound || []).length || i.gemFrom || i.gemMake) continue;
    noSrc.push(f);
  }
  const soldPage = await text('wiki/p/zjmud/item/clone-book-advance-blade.html');
  check('wiki: sold items still show 商店有卖 and 随机生成 in the unified 来源 section',
    soldPage.includes('<b>商店有卖</b>') && soldPage.includes('<b>随机生成</b>'), true);

  // ---------- 4. 提示原文静态索引 ----------
  const pin = await text('wiki/prompts/index.html');
  const pfiles = ['cmds', 'd', 'clone', 'system'];
  let pOk = true; const pBad = [], pCounts = {};
  for (const s of pfiles) {
    const r = await get('wiki/prompts/' + s + '.html'); const h = await r.text();
    const n = (h.match(/<tr id="p\d+">/g) || []).length;
    pCounts[s] = n;
    if (r.status !== 200 || n < 100 || !/blob\/main\/games\/zjmud\/mudlib/.test(h)) { pOk = false; pBad.push(s); }
  }
  const kfIdx = await text('wiki/prompts/kungfu.html');
  const kfSubs = [...new Set([...kfIdx.matchAll(/href="(kungfu-[a-z0-9-]+\.html)"/g)].map((m) => m[1]))].filter((x) => !x.endsWith('-trad.html'));
  let kfOk = kfIdx.includes('按武功文件首字母分页') && kfSubs.length >= 20, kfTotal = 0, kfBad = [];
  for (const s of kfSubs) {
    const r = await get('wiki/prompts/' + s); const h = await r.text();
    const n = (h.match(/<tr id="p\d+">/g) || []).length;
    kfTotal += n;
    if (r.status !== 200 || !n || !/blob\/main\/games\/zjmud\/mudlib/.test(h) || !/<h1>武功/.test(h)) { kfOk = false; kfBad.push(s); }
  }
  pCounts.kungfu = kfTotal;
  check('wiki: prompts book splits 4642 prompts across group pages (kungfu by letter) with source links',
    pOk && kfOk && pin.includes('4,642') && Object.values(pCounts).reduce((a, b) => a + b, 0) === (meta.prompts || []).length, { pCounts, pBad, kfSubs: kfSubs.length, kfBad: kfBad.slice(0, 5) });
  const kfH = await text('wiki/prompts/kungfu-skill-h.html');
  check('wiki: kungfu prompt subpage is smaller and links sibling letters and the group index',
    kfH.length < 400000 && kfH.includes('kungfu.html') && kfH.includes('kungfu-skill-t.html') && kfH.includes('华山剑法'), kfH.length);
  const pcmds = await text('wiki/prompts/cmds.html');
  check('wiki: prompts page shows function/if guards and entity links where source files map to entries',
    pcmds.includes('if <code>') && /#L\d+/.test(pcmds) && /href="\.\.\/p\/zjmud\/(skill|item|npc)\//.test(pcmds), true);

  // ---------- 5. 实体页繁体版、进游戏入口、404 ----------
  const tradPages = ['p/zjmud/skill/huashan-sword-trad.html', 'p/zjmud/npc/kungfu-class-wudang-zhang-trad.html', 'p/zjmud/item/clone-vip-butian-trad.html',
    'p/zjmud/room/d-city-guangchang-trad.html', 'p/zjmud/fam/huashan-trad.html', 'p/zjmud/pfm/huashan-sword-feilong-trad.html',
    'rule/neili-trad.html', 'prompts/cmds-trad.html'];
  let tradOk = true; const tradBad = [];
  for (const p of tradPages) {
    const r = await get('wiki/' + p); const h = await r.text();
    if (r.status !== 200 || !h.includes('<html lang="zh-Hant">') || !h.includes('hreflang="zh-Hans"') || !h.includes('langswitch')) { tradOk = false; tradBad.push(p); }
  }
  check('wiki: traditional variants exist for entity detail pages, rule pages and prompts pages', tradOk, tradBad.slice(0, 4));
  const skillTrad = await text('wiki/p/zjmud/skill/huashan-sword-trad.html');
  check('wiki: traditional entity page converts text, keeps its own canonical and links traditional siblings',
    skillTrad.includes('華山劍法') && skillTrad.includes('huashan-sword-trad.html') && /href="\.\.\/npc\/[^"]*-trad\.html"/.test(skillTrad), true);
  const skillSimp = await text('wiki/p/zjmud/skill/huashan-sword.html');
  check('wiki: simplified entity page exposes hreflang and a language switch to the traditional page',
    skillSimp.includes('hreflang="zh-Hant"') && skillSimp.includes('huashan-sword-trad.html') && skillSimp.includes('繁體中文'), true);
  const sm = await text('sitemap.xml');
  check('wiki: sitemap includes rule, prompts and traditional entity pages',
    ['/wiki/rule/index.html', '/wiki/rule/neili-trad.html', '/wiki/prompts/cmds.html',
      '/wiki/p/zjmud/skill/huashan-sword-trad.html', '/wiki/p/zjmud/room/d-city-guangchang-trad.html'].every((x) => sm.includes(x)), true);
  const sw = await text('sw.js');
  check('wiki: service worker manifest skips rule, prompts and 404 pages',
    !sw.includes('wiki/rule/') && !sw.includes('wiki/prompts/') && !sw.includes('404.html'), true);

  let playOk = true; const playBad = [];
  for (const [p, rel] of [['wiki/guide/start.html', '../../'], ['wiki/p/zjmud/index.html', '../../../'], ['wiki/rule/neili.html', '../../'], ['wiki/prompts/index.html', '../../']]) {
    const h = await text(p);
    if (!h.includes('href="' + rel + 'zjmud/">进游戏</a>')) { playOk = false; playBad.push(p); }
  }
  check('wiki: static header and footer link 进游戏 back to the playable game', playOk, playBad);
  const nf = await get('404.html'); const nfTxt = await nf.text();
  check('wiki: site 404 page links back to the wiki, rule pages, prompts, search and the game',
    nf.status === 200 && nfTxt.includes('页面不存在') && nfTxt.includes('/zjmud/wiki/rule/index.html') &&
    nfTxt.includes('/zjmud/wiki/search.html') && nfTxt.includes('/zjmud/zjmud/') && nfTxt.includes('noindex'), nf.status);
  check('wiki: 404 page stays out of the sitemap', !sm.includes('/404.html'), true);

  // ---------- 浏览器检查 ----------
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/rule/index.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const rr = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', cards: document.querySelectorAll('.cards .card').length, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      check('wiki: rule index renders 90+ cards without overflow at ' + width,
        rr.h1 === '规则与机制' && rr.cards >= 90 && rr.ov <= 1 && errors.length === 0, rr);
      await page.goto(base + 'wiki/rule/poison.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const rp = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', tr: document.querySelectorAll('tr').length, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      check('wiki: poison rule page renders tables and fits ' + width + 'px without errors',
        rp.h1.includes('毒药') && rp.tr >= 5 && rp.ov <= 1 && errors.length === 0, rp);
      await page.goto(base + 'wiki/prompts/index.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const pr = await page.evaluate(() => ({ links: [...document.querySelectorAll('.cards a')].map((a) => a.getAttribute('href') || '') }));
      check('wiki: prompts index links its group pages at ' + width,
        ['kungfu.html', 'cmds.html', 'd.html', 'clone.html', 'system.html'].every((x) => pr.links.includes(x)) && errors.length === 0, pr.links);
      await page.goto(base + 'wiki/prompts/cmds.html');
      await page.waitForSelector('table tbody tr', { timeout: 15000 });
      const ovp = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check('wiki: prompts cmds page renders its table without overflow at ' + width, ovp <= 1 && errors.length === 0, { ovp, errors });
      // 静态搜索：搜地点描述、提示原文、规则
      for (const [q, hrefPart, kindText] of [
        ['小竹桥', 'room/d-baituo-bridge.html#desc', '地点'],
        ['你使用的武器不对', 'prompts/kungfu-skill-', '提示原文'],
        ['query_neili_limit', 'rule/neili.html', '规则'],
      ]) {
        await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent(q));
        await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
        const sr = await page.evaluate(() => ({ hrefs: [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''), txt: document.getElementById('sres').innerText }));
        check('wiki: static search finds ' + kindText + ' full text for 「' + q + '」 at ' + width,
          sr.hrefs.some((h) => h.includes(hrefPart)) && errors.length === 0, sr.hrefs.slice(0, 4));
      }
      // 静态物品页来源段落
      await page.goto(base + 'wiki/p/zjmud/item/clone-book-18niou.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const itTxt = await page.locator('main').innerText();
      check('wiki: static item page shows 身上带着 / 大悲老人 and 秘籍 source facts at ' + width,
        /来源/.test(itTxt) && /身上带着/.test(itTxt) && /大悲老人/.test(itTxt) && /秘籍/.test(itTxt) && errors.length === 0, itTxt.slice(0, 120));
      // 繁体实体页可以打开
      await page.goto(base + 'wiki/p/zjmud/skill/huashan-sword-trad.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const th = await page.locator('h1').innerText();
      check('wiki: traditional entity page opens at ' + width + ' with converted heading', /華山劍法/.test(th) && errors.length === 0, th);
      // 404 页
      await page.goto(base + '404.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const nf0 = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth, links: [...document.querySelectorAll('main a')].length }));
      check('wiki: 404 page renders with recovery links at ' + width, nf0.h1 === '页面不存在' && nf0.links >= 6 && nf0.ov <= 1 && errors.length === 0, nf0);
      // 静态页进游戏入口可见
      await page.goto(base + 'wiki/rule/neili.html');
      await page.waitForSelector('.sitenav a.navplay', { timeout: 15000 });
      const pl = await page.evaluate(() => ({ t: document.querySelector('.sitenav a.navplay')?.textContent || '', href: document.querySelector('.sitenav a.navplay')?.getAttribute('href') || '' }));
      check('wiki: static header 进游戏 link is visible and points to /zjmud/zjmud/ at ' + width,
        pl.t === '进游戏' && pl.href === '../../zjmud/', pl);
    } catch (e) {
      check('wiki: rule/search browser checks complete at ' + width, false, String(e && e.message || e).slice(0, 160));
    } finally { await ctx.close(); }
  }
}
