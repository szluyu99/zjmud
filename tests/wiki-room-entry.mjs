// 地图路线没覆盖的 571 间房：入口核对表进入数据、交互房间页/纠错页、静态房页和攻略文章。
import fs from 'node:fs';

export async function wikiRoomEntryChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const R = (f) => { try { return fs.readFileSync(new URL('../games/zjmud/mudlib/' + f, import.meta.url), 'utf8'); } catch (e) { return ''; } };

  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const roomPacks = await (await get('wiki/zjmud.rooms.json')).json();
  const rooms = roomPacks.rooms || roomPacks;
  const ent = meta.roomEntry || {}, groups = meta.roomEntryGroups || [];
  const noGo = Object.keys(rooms).filter((f) => !rooms[f].go);
  const keys = Object.keys(ent);
  check('wiki: room entry audit covers exactly the rooms without a go route',
    noGo.length >= 571 && noGo.length <= 576 && keys.length === noGo.length && noGo.every((f) => ent[f]) && keys.every((f) => rooms[f] && !rooms[f].go),
    {noGo: noGo.length, entries: keys.length, missing: noGo.filter((f) => !ent[f]).slice(0, 5)});
  check('wiki: every room entry has category, group, short method and detail',
    keys.every((f) => ent[f].cat && ent[f].group && ent[f].label && ent[f].short && ent[f].detail), true);

  const cat = {};
  for (const e of Object.values(ent)) cat[e.cat] = (cat[e.cat] || 0) + 1;
  check('wiki: the no-route rooms keep 181 clue rooms, 106 with no static entry, the rest with special entries',
    cat.clue === 181 && cat.none === 106 && (cat.event + cat.instance + cat.transport + cat.special + cat.system) === keys.length - 287,
    cat);

  const byGroup = {};
  for (const e of Object.values(ent)) byGroup[e.group] = (byGroup[e.group] || 0) + 1;
  const expectGroups = { arena: 100, pk: 12, xiakedao_boat: 82, xiakedao_dead: 7, fuben_heifeng: 11, fuben_wolong: 12, fuben_canglong_dead: 17,
    death_realm: 7, register_birth: 6, huanggon_dead: 14, mingjiao_gudi: 4, shaolin_wuxing: 8, shaolin_hantan: 3, quanzhou_ship: 5, taohua_boat: 3, tulong_event: 5, clue: 181 };
  check('wiki: the key entry groups keep the verified room counts',
    Object.entries(expectGroups).every(([k, v]) => byGroup[k] === v) &&
    groups.reduce((s, g) => s + g.count, 0) === keys.length && groups.some((g) => g.id === 'clue' && g.count === 181),
    Object.fromEntries(Object.keys(expectGroups).map((k) => [k, byGroup[k]])));

  const files = new Set();
  for (const e of Object.values(ent)) for (const f of e.files || []) files.add(f);
  check('wiki: every cited room-entry source file exists in the mudlib',
    [...files].every((f) => fs.existsSync(new URL('../games/zjmud/mudlib/' + f, import.meta.url))),
    [...files].filter((f) => !fs.existsSync(new URL('../games/zjmud/mudlib/' + f, import.meta.url))));

  // 关键结论对回源码
  const jj = R('include/jjenter.h'), hd = R('include/huodong.h'), fub = R('adm/daemons/fubend.c');
  const cang = R('d/fuben/obj/canglong1.c'), hai = R('d/xiakedao/haigang.c');
  check('wiki: source backs 门派竞技报名, 侠客岛坐船 and 高级藏宝图无对应的 canglong 副本',
    /jjsign/.test(jj) && /#define MENPAI_DAY\s+6/.test(hd) && /call_out\("home", 7, ob\)/.test(hai) &&
    /enter boat/.test(hai) && /"heifeng"\s*:/.test(fub) && /"wolong"\s*:/.test(fub) && !/"canglong"\s*:/.test(fub) &&
    /set\("fuben_type", "canglong"\)/.test(cang), true);
  const bagua = R('d/shaolin/bagua.h'), bagua3 = R('d/shaolin/bagua3.c'), baguac = R('d/shaolin/bagua.c');
  const hantan1 = R('d/shaolin/hantan1.c'), hantan2 = R('d/shaolin/hantan2.c');
  check('wiki: source backs 少林八卦阵 18 步、万古寒潭和辟水灵珠',
    /bagua\/count/.test(bagua) && /== 18/.test(bagua3) && /present\("pishui zhu", me\)/.test(baguac) &&
    /move\("\/d\/shaolin\/hantan1"\)/.test(baguac) && /move\(__DIR__"hantan2"\)/.test(hantan1) && /move\(__DIR__"hantan3"\)/.test(hantan2) &&
    ent['/d/shaolin/bagua'].detail.includes('18 步') && ent['/d/shaolin/hantan2'].detail.includes('hantan3'), true);
  check('wiki: source backs 昆仑谷底进入条件、泉州台湾船线和猪圈养猪大法',
    /query_skill\("dodge", 1\)/.test(R('d/mingjiao/gudi1.c')) && /n < 20/.test(R('d/mingjiao/gudi2.c')) &&
    /call_out\("tpenghu", 10/.test(R('d/quanzhou/haigang.c')) && /move\(__DIR__"chiqian"\)/.test(R('d/quanzhou/penghu.c')) &&
    /feed-power/.test(R('cmds/usr/feed.c')) && /zhujuan/.test(R('cmds/usr/feed.c')) &&
    ent['/d/city/zhujuan'].detail.includes('feed') && ent['/d/mingjiao/gudi2'].detail.includes('先天臂力'), true);
  check('wiki: dead-room calls cite the real reasons (cw 入口注释 / 青木堂尚未开放 / 梅庄湖岸单向)',
    /liandan_lin2/.test(R('d/beijing/ximenwai.c')) && /ÉÐÎ´¿ª·Å/.test(R('d/beijing/qingmumen.c')) &&
    /xiaolu/.test(R('d/meizhuang/hupan.c')) && !/hupan/.test(R('d/quanzhou/nanhu1.c')) &&
    ent['/d/xiakedao/midao1'].cat === 'none' && ent['/d/xiakedao/haitan'].cat === 'transport', true);

  // 交互页
  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/room/' + encodeURIComponent('/d/xiakedao/haitan'));
      await page.waitForSelector('#room-entry', { timeout: 20000 });
      const t = await page.locator('#room-entry').innerText();
      check('wiki: room page shows the special entry note for 侠客岛海滩 at ' + width,
        /入口核对（路线图外）/.test(t) && /南海渔港坐船/.test(t) && /enter boat/.test(t) && /guide\/room-entry\.html/.test(await page.locator('#room-entry').innerHTML()), t.slice(0, 120));

      await page.goto(base + 'wiki/?g=zjmud#/room/' + encodeURIComponent('/d/gaibang/underbj'));
      await page.waitForSelector('#room-entry', { timeout: 20000 });
      const t2 = await page.locator('#room-entry').innerText();
      check('wiki: clue room page shows the actual gated/action entrance at ' + width,
        /条件门 \/ 特殊动作/.test(t2) && /enter dong/.test(t2) && /东长安街/.test(t2), t2.slice(0, 140));

      await page.goto(base + 'wiki/?g=zjmud#/room/' + encodeURIComponent('/d/city/zhujuan'));
      await page.waitForSelector('#room-entry', { timeout: 20000 });
      const t3 = await page.locator('#room-entry').innerText();
      check('wiki: special room 猪圈 explains the feed-power route at ' + width,
        /养猪大法/.test(t3) && /feed/.test(t3) && /feed-power/.test(t3), t3.slice(0, 120));

      await page.goto(base + 'wiki/?g=zjmud#/check');
      await page.waitForSelector('#chk-entry-summary', { timeout: 20000 });
      const chk = await page.evaluate(() => {
        const h = [...document.querySelectorAll('main h3')].find((x) => /入口核对（没有路线的/.test(x.innerText || ''));
        let node = h, table = null;
        while (node && !table) { node = node.nextElementSibling; table = node && node.querySelector ? node.querySelector('table') : null; }
        return {
          summary: document.getElementById('chk-entry-summary')?.innerText || '',
          table: !!table,
          rows: table ? table.querySelectorAll('tbody tr').length : 0,
          html: document.getElementById('chk-entry-summary')?.innerHTML || '',
          ov: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      check('wiki: check page summarizes all 571 rooms by verified entry method at ' + width,
        chk.summary.includes('没有推导出 go 路线的 ' + keys.length + ' 间房') && /条件门\/动作线索 181 间/.test(chk.summary) && /未找到静态入口 106 间/.test(chk.summary) &&
        /guide\/room-entry\.html/.test(chk.html) && chk.table && chk.rows >= 50 && chk.ov <= 1 && errors.length === 0,
        {summary: chk.summary.slice(0, 120), rows: chk.rows, ov: chk.ov, errors});
    } finally { await ctx.close(); }
  }

  // 静态页与攻略
  const guide = await text('wiki/guide/room-entry.html');
  const missingPath = keys.filter((f) => !guide.includes('<code>' + f.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</code>'));
  check('wiki: the room-entry guide lists every one of the 571 rooms with its method',
    guide.includes('<h1>地图路线没覆盖的 ' + keys.length + ' 间房') && missingPath.length === 0 &&
    /门派竞技场/.test(guide) && /侠客岛（南海渔港坐船）/.test(guide) && /未找到静态入口/.test(guide) && /黑风寨副本/.test(guide),
    {missing: missingPath.slice(0, 5)});
  check('wiki: the room-entry guide links back to the map topic and related pages',
    (await text('wiki/topic/ditu.html')).includes('guide/room-entry.html') &&
    guide.includes('href="fuben.html"') && guide.includes('href="xiakedao.html"'), true);
  check('wiki: traditional variant of the room-entry guide is generated',
    (await get('wiki/guide/room-entry-trad.html')).status === 200, true);

  const staticHaitan = await text('wiki/p/zjmud/room/d-xiakedao-haitan.html');
  const staticMidao = await text('wiki/p/zjmud/room/d-xiakedao-midao1.html');
  const staticZhujuan = await text('wiki/p/zjmud/room/d-city-zhujuan.html');
  check('wiki: static room pages carry the verified entry section for special and dead rooms',
    staticHaitan.includes('入口核对（路线图外）') && staticHaitan.includes('南海渔港') && staticHaitan.includes('guide/room-entry.html') &&
    staticMidao.includes('旧场景残留') && staticMidao.includes('侠客岛旧密道') &&
    staticZhujuan.includes('养猪大法') && staticZhujuan.includes('feed-power'), true);

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/guide/room-entry.html');
      await page.waitForSelector('h1', { timeout: 15000 });
      const r = await page.evaluate(() => ({
        h1: document.querySelector('h1')?.textContent || '',
        ov: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        tables: document.querySelectorAll('table').length,
      }));
      check('wiki: the room-entry guide renders on ' + width + ' without overflow or errors',
        r.h1.includes(keys.length + ' 间房') && r.ov <= 1 && r.tables >= 10 && errors.length === 0, { ...r, errors });
    } finally { await ctx.close(); }
  }
}
