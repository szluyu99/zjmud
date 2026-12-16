// 第五批方向验收：物品获取与商店全书、NPC 问话与对话全集、副本与迷宫图解、
// 武学修炼与门派进阶全书、静态站门户/全量繁体/相关推荐收口。
export async function wikiFiveBooksChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const itemsP = await (await get('wiki/zjmud.items.json')).json();
  const items = itemsP.items || itemsP;
  const npcsP = await (await get('wiki/zjmud.npcs.json')).json();
  const npcs = npcsP.npcs || npcsP;
  const roomsP = await (await get('wiki/zjmud.rooms.json')).json();
  const rooms = roomsP.rooms || roomsP;

  // ---------- 1. 物品获取与商店全书 ----------
  const itemIdx = await text('wiki/item/index.html');
  check('wiki: item book index links its four chapters',
    ['where.html', 'shops.html', 'craft.html', 'books.html'].every((h) => itemIdx.includes(h)) && itemIdx.includes('物品获取与商店全书'), true);
  const where = await text('wiki/item/where.html');
  const itemRows = (where.match(/<tr id="src-/g) || []).length;
  const soldItems = Object.values(items).filter((i) => (i.sold || []).length).length;
  check('wiki: item source index lists items with source clues including shops and sellers',
    itemRows >= soldItems && itemRows > 700 && where.includes('刀法详解') && where.includes('马五德') &&
    where.includes('商店有卖') && where.includes('物品来源索引'), { rows: itemRows, soldItems });
  const shops = await text('wiki/item/shops.html');
  check('wiki: shop book lists both item-to-seller and seller-by-region views',
    shops.includes('按物品查找商人') && shops.includes('商人清单') && shops.includes('马五德') && shops.includes('刀法详解') &&
    /位商人/.test(shops) && /按区域/.test(shops), true);
  const craft = await text('wiki/item/craft.html');
  check('wiki: craft book covers all recipes, gathering, fishing, cooking and repair',
    (meta.recipes || []).length >= 18 && craft.includes('配药配方（' + meta.recipes.length + ' 张）') &&
    craft.includes('白虎夺命丹') && craft.includes('采药') && craft.includes('草鱼') &&
    craft.includes('香酥花生') && craft.includes('修理'), true);
  const bookItems = Object.values(items).filter((i) => i.book).length;
  const booksPage = await text('wiki/item/books.html');
  check('wiki: book reading table lists every readable book item with level and skills',
    bookItems >= 154 && booksPage.includes('秘籍读书表') && booksPage.includes('刀法详解') &&
    booksPage.includes('可读等级') && (booksPage.match(/<tr><td><a href="\.\.\/p\/zjmud\/item\//g) || []).length === bookItems,
    { bookItems });
  const itemPage = await text('wiki/p/zjmud/item/clone-book-advance-blade.html');
  check('wiki: item entity page links the item book chapters and same-category items',
    itemPage.includes('item/where.html#src-') && itemPage.includes('item/shops.html') && itemPage.includes('item/books.html') &&
    itemPage.includes('同类物品') && itemPage.includes('物品获取全书'), true);

  // ---------- 2. NPC 问话与对话全集 ----------
  const talkIdx = await text('wiki/talk/index.html');
  const talkNpcCount = Object.values(npcs).filter((n) => (n.qa || []).length || (n.ask || []).length).length;
  const talkRegionLinks = [...new Set([...talkIdx.matchAll(/href="(region-[^"]+\.html)"/g)].map((m) => m[1]))];
  check('wiki: dialogue book index links every region dialogue page with counts',
    talkNpcCount >= 309 && talkIdx.includes(String(talkNpcCount)) && talkRegionLinks.length >= 40 &&
    talkIdx.includes('questions.html') && talkIdx.includes('NPC 问话与对话全集'), { npcs: talkNpcCount, regions: talkRegionLinks.length });
  let talkOk = true, talkBad = [];
  for (const u of talkRegionLinks) {
    const r = await get('wiki/talk/' + u);
    const h = await r.text();
    if (r.status !== 200 || !h.includes('问话全集') || !h.includes('问「')) { talkOk = false; talkBad.push(u); }
  }
  check('wiki: every region dialogue page exists and renders ask entries', talkOk, talkBad.slice(0, 4));
  const baituo = await text('wiki/talk/region-baituo.html');
  check('wiki: dialogue page includes questions, answers, conditions and gifts',
    baituo.includes('金花') && baituo.includes('张妈') && baituo.includes('绣花鞋') &&
    baituo.includes('金花睁大了眼睛') && baituo.includes('npc-talk-'), true);
  const questions = await text('wiki/talk/questions.html');
  const qRows = (questions.match(/<tr><td><b>/g) || []).length;
  check('wiki: question keyword index has all keywords and links to NPC dialogue pages',
    qRows >= 500 && questions.includes('张妈') && questions.includes('region-baituo.html#npc-talk-'), { rows: qRows });
  const jinhua = await text('wiki/p/zjmud/npc/d-baituo-npc-jinhua.html');
  check('wiki: NPC entity page links both dialogue book and story line',
    jinhua.includes('talk/region-baituo.html#npc-talk-') && jinhua.includes('story/lines.html#line-') &&
    jinhua.includes('问话与回答'), true);

  // ---------- 3. 副本与迷宫图解 ----------
  const dungeonIdx = await text('wiki/dungeon/index.html');
  const dungeonKeys = ['heifeng', 'wolong', 'canglong', 'meizhuang', 'xiakedao', 'bagua', 'taohua', 'quanzhou'];
  check('wiki: dungeon book index links all eight illustrated maps',
    dungeonKeys.every((k) => dungeonIdx.includes('href="' + k + '.html"')) && dungeonIdx.includes('副本与迷宫图解'), true);
  let dOk = true, dBad = [];
  for (const k of dungeonKeys) {
    const h = await text('wiki/dungeon/' + k + '.html');
    const svg = (h.match(/<svg class="regmap dungeonmap"[\s\S]*?<\/svg>/) || [''])[0];
    const links = (svg.match(/href="\.\.\/p\/zjmud\/room\/[^"]+\.html"/g) || []).length;
    if (!svg || links < 5 || !h.includes('逐间走法') || !h.includes('平面图') || !h.includes('入口与前置')) { dOk = false; dBad.push([k, links]); }
  }
  check('wiki: every dungeon page embeds a clickable SVG floor plan and room-by-room exits', dOk, dBad.slice(0, 4));
  const heifengRooms = Object.keys(rooms).filter((f) => f.startsWith('/d/fuben/heifeng/')).length;
  const heifeng = await text('wiki/dungeon/heifeng.html');
  const hfSvg = (heifeng.match(/<svg class="regmap dungeonmap"[\s\S]*?<\/svg>/) || [''])[0];
  check('wiki: Heifengzhai page covers entry item, loot, rooms and all SVG cells',
    heifengRooms === 11 && (hfSvg.match(/href="\.\.\/p\/zjmud\/room\//g) || []).length === heifengRooms &&
    heifeng.includes('藏宝图') && heifeng.includes('悍匪') && heifeng.includes('大宝箱') &&
    heifeng.includes('黑风寨') && heifeng.includes('room1'), { rooms: heifengRooms });
  const bagua = await text('wiki/dungeon/bagua.html');
  check('wiki: Bagua and cold pool page keeps the verified 18-step and 10s/5s notes',
    bagua.includes('18 步') && bagua.includes('辟水灵珠') && bagua.includes('10 秒') && bagua.includes('5 秒') &&
    bagua.includes('hantan'), true);
  const canglong = await text('wiki/dungeon/canglong.html');
  check('wiki: Canglongdao page clearly marks it as source-only and not playable',
    canglong.includes('源码未接通') && canglong.includes('fubend 没有注册') && canglong.includes('不当作可玩副本'), true);
  const meizhuang = await text('wiki/dungeon/meizhuang.html');
  check('wiki: Meizhuang page links its dedicated guide and lists special entries', meizhuang.includes('../guide/meizhuang.html') && meizhuang.includes('单向出口'), true);

  // ---------- 4. 武学修炼与门派进阶全书 ----------
  const trainingIdx = await text('wiki/training/index.html');
  const famCount = Object.keys(meta.fams || {}).length;
  const trainLinks = [...new Set([...trainingIdx.matchAll(/href="([a-z0-9-]+\.html)"/g)].map((m) => m[1]))].filter((x) => x !== 'index.html' && x !== 'basics.html' && !x.endsWith('-trad.html'));
  check('wiki: training book index links all family routes and basics',
    trainLinks.length === famCount && trainingIdx.includes('basics.html') && trainingIdx.includes('武学修炼与门派进阶全书'),
    { links: trainLinks.length, fams: famCount });
  const th = await text('wiki/training/huashan.html');
  check('wiki: Huashan training route has stages, skills, books and perform unlocks',
    th.includes('华山派 · 武学修炼路线') && th.includes('按辈分的修炼阶段') && th.includes('本门武功与获取') &&
    th.includes('哪本书能补等级') && th.includes('绝招解锁') && th.includes('华山剑法') &&
    th.includes('岳不群') && th.includes('独孤九剑') && th.includes('华山剑谱') &&
    th.includes('../fam/huashan.html') && th.includes('../guide/train.html'), true);
  const basics = await text('wiki/training/basics.html');
  check('wiki: basics page compares basic and force skills with books',
    basics.includes('基本功与内功对照') && basics.includes('基本剑法') && basics.includes('基本内功') &&
    basics.includes('内功（') && basics.includes('秘籍（可读等级）'), true);
  const skillPage = await text('wiki/p/zjmud/skill/lonely-sword.html');
  check('wiki: skill entity page links training book and related same-type skills',
    skillPage.includes('training/index.html') && skillPage.includes('同类武功') && skillPage.includes('武学修炼与门派进阶全书'), true);
  const famEntity = await text('wiki/p/zjmud/fam/huashan.html');
  const famTopic = await text('wiki/fam/huashan.html');
  check('wiki: family entity and family topic pages both link the training route',
    famEntity.includes('training/huashan.html') && famTopic.includes('training/huashan.html'), true);

  // ---------- 5. 门户、全量繁体与相关推荐 ----------
  const hub = await text('wiki/p/zjmud/index.html');
  check('wiki: static portal adds search form and links all new books',
    hub.includes('资料总目录') && hub.includes('<form class="searchform"') && hub.includes('name="q"') &&
    ['guide/index.html', 'item/index.html', 'talk/index.html', 'dungeon/index.html', 'training/index.html',
      'fam/index.html', 'story/index.html', 'region/index.html', 'topic/index.html', 'help/index.html', 'search.html', 'updates/index.html']
      .every((h) => hub.includes(h)), true);
  const tradPages = ['region/city-trad.html', 'fam/huashan-trad.html', 'story/lines-trad.html', 'item/index-trad.html', 'talk/index-trad.html', 'dungeon/heifeng-trad.html', 'training/huashan-trad.html', 'p/zjmud/index-trad.html'];
  let tradOk = true, tradBad = [];
  for (const p of tradPages) {
    const r = await get('wiki/' + p);
    const h = r.ok ? await r.text() : '';
    if (r.status !== 200 || !h.includes('lang="zh-Hant"') || !h.includes('hreflang="zh-Hans"') || !h.includes('lang="zh-Hans"')) { tradOk = false; tradBad.push([p, r.status]); }
  }
  check('wiki: traditional variants now cover region, family, story, item, talk, dungeon and training pages', tradOk, tradBad.slice(0, 4));
  const hTrad = await text('wiki/fam/huashan-trad.html');
  check('wiki: traditional new pages actually convert text and link to traditional siblings',
    hTrad.includes('華山') && hTrad.includes('武學') && hTrad.includes('training/huashan-trad.html'), true);
  const origFam = await text('wiki/fam/huashan.html');
  check('wiki: simplified new pages expose hreflang and language switch to the traditional variant',
    origFam.includes('hreflang="zh-Hant"') && origFam.includes('huashan-trad.html'), true);
  const sm = await text('sitemap.xml');
  check('wiki: sitemap includes new books and traditional pages',
    ['/wiki/item/where.html', '/wiki/talk/index.html', '/wiki/dungeon/heifeng.html', '/wiki/training/huashan.html',
      '/wiki/training/huashan-trad.html', '/wiki/talk/index-trad.html', '/wiki/dungeon/index-trad.html']
      .every((x) => sm.includes(x)), true);
  const sw = await text('sw.js');
  check('wiki: service worker manifest skips new book static sections',
    !sw.includes('wiki/item/') && !sw.includes('wiki/talk/') && !sw.includes('wiki/dungeon/') && !sw.includes('wiki/training/'), sw.length);

  // ---------- 搜索与浏览器渲染 ----------
  const searchIdx = await (await get('wiki/search-index.json')).json();
  const searchDocs = await (await get('wiki/search-content.json')).json();
  check('wiki: static search indexes all new books and dialogue/item full text',
    ['物品全书', '问话', '副本', '迷宫', '修炼'].every((k) => searchIdx.some((x) => x.k === k)) &&
    searchIdx.some((x) => x.p === 'item/where.html') && searchIdx.some((x) => x.p === 'dungeon/heifeng.html') &&
    searchDocs.some((x) => x.p.startsWith('item/where.html#src-') && x.x.includes('刀法详解')) &&
    searchDocs.some((x) => x.p.startsWith('talk/region-baituo.html#npc-') && x.x.includes('张妈')) &&
    searchDocs.some((x) => x.p === 'dungeon/bagua.html' && x.x.includes('18 步')) &&
    searchDocs.some((x) => x.p.startsWith('training/huashan.html') && x.n.includes('秘籍与绝招') && x.x.includes('绝招')), true);

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      for (const [url, expect] of [
        ['wiki/p/zjmud/index.html', '资料总目录'],
        ['wiki/item/index.html', '物品获取与商店全书'],
        ['wiki/item/shops.html', '商店清单'],
        ['wiki/talk/region-baituo.html', '白驼山 · 问话全集'],
        ['wiki/dungeon/heifeng.html', '黑风寨'],
        ['wiki/training/huashan.html', '华山派 · 武学修炼路线'],
      ]) {
        await page.goto(base + url);
        await page.waitForSelector('h1', { timeout: 15000 });
        const r = await page.evaluate(() => ({ h1: document.querySelector('h1')?.textContent || '', ov: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
        check('wiki: ' + url + ' renders at ' + width + ' without overflow or errors',
          r.h1.includes(expect) && r.ov <= 1 && errors.length === 0, { ...r, errors });
      }
      await page.goto(base + 'wiki/dungeon/heifeng.html');
      await page.waitForSelector('svg.dungeonmap', { timeout: 15000 });
      const mapBox = await page.evaluate(() => {
        const r = document.querySelector('svg.dungeonmap').getBoundingClientRect();
        return { w: r.width, h: r.height, anchors: document.querySelectorAll('svg.dungeonmap a').length };
      });
      check('wiki: dungeon SVG is visible with clickable room cells at ' + width,
        mapBox.w > 100 && mapBox.h > 50 && mapBox.anchors === heifengRooms, mapBox);
      await page.goto(base + 'wiki/search.html?q=' + encodeURIComponent('绣花鞋 张妈'));
      await page.waitForFunction(() => document.querySelectorAll('#sres li a').length > 0, null, { timeout: 15000 });
      const sr = await page.evaluate(() => [...document.querySelectorAll('#sres li a')].map((a) => a.getAttribute('href') || ''));
      check('wiki: static search finds dialogue full text for multi-term query at ' + width,
        sr.some((h) => h.startsWith('talk/region-baituo.html#npc-')), sr.slice(0, 5));
    } finally { await ctx.close(); }
  }
}
