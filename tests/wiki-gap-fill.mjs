// 数据缺口盘点后的补全：33 件商城物品来源、12 本零引用秘籍核对、41 门无入口武功分组、18 个无收徒门派说明。
import fs from 'node:fs';
import path from 'node:path';

export async function wikiGapFillChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const meta = await (await get('wiki/zjmud.meta.json')).json();
  const health = await (await get('wiki/health.json')).json();
  const items = (await (await get('wiki/zjmud.items.json')).json()).items || {};
  const npcs = (await (await get('wiki/zjmud.npcs.json')).json()).npcs || {};

  // 1. 33 件商城专属物品
  check('wiki: health report counts the 33 mall-only items and 12 dead books',
    health.coverage.mallOnlyItems === 33 && health.coverage.deadBooks === 12 &&
    health.priorities.some((p) => p.id === 'mall-only' && p.count === 33) &&
    health.priorities.some((p) => p.id === 'dead-book' && p.count === 12), health.coverage);
  const where = await text('wiki/item/where.html');
  check('wiki: item source index shows 元宝商城 and price for mall-only items',
    where.includes('元宝商城 · 800 元宝') && where.includes('元宝商城 · 1 元宝') && where.includes('元宝商城（不摆出来）'), true);
  const vipPage = await text('wiki/p/zjmud/item/clone-vip-butian.html');
  check('wiki: static mall-only item page shows the mall note with price',
    vipPage.includes('元宝商城商品：补天石') && vipPage.includes('800 元宝'), true);
  const healthPage = await text('wiki/health.html');
  check('wiki: health page has mall-only and dead-book sections with tables',
    healthPage.includes('仅元宝商城来源物品（33 件）') && healthPage.includes('补天石') &&
    healthPage.includes('零引用无替代秘籍（12 本）') && healthPage.includes('帛卷'), true);
  const priceRows = [...where.matchAll(/元宝商城 · (\d+) 元宝/g)].length;
  check('wiki: mall prices are filled for the mall-only items in the source index', priceRows >= 20, priceRows);

  // 2. 12 本无替代零引用秘籍
  const notes = meta.deadBookNotes || {};
  check('wiki: all 12 dead book notes are present in meta',
    Object.keys(notes).length === 12 &&
    notes['/clone/book/bojuan'].includes('北冥神功') &&
    notes['/clone/book/shenzhaojing'].includes('师门任务') &&
    notes['/clone/book/daodejing'].includes('道德经上/下卷') &&
    notes['/clone/book/yljing1'].includes('上卷'), Object.keys(notes));
  const bojuan = await text('wiki/p/zjmud/item/clone-book-bojuan.html');
  check('wiki: static dead book item page shows the verified zero-reference note',
    bojuan.includes('零引用秘籍核对：') && bojuan.includes('全库零引用') && bojuan.includes('逍遥子'), true);
  const books = await text('wiki/item/books.html');
  const noteHits = Object.keys(notes).filter((f) => books.includes(notes[f].slice(0, 12))).length;
  check('wiki: book reading table annotates all dead books with their replacement source',
    noteHits >= 12, noteHits);
  const unc = await text('wiki/guide/unconnected.html');
  check('wiki: unconnected guide lists the 12 dead-book verification rows',
    unc.includes('零引用秘籍核对（12 本）') && unc.includes('帛卷') && unc.includes('轻功篇'), true);

  // 3. 41 门无入口武功按原因分组
  const acq = meta.skillAcquire || {};
  const noneIds = Object.keys(acq).filter((id) => acq[id].cat === 'none');
  const groups = {};
  for (const id of noneIds) groups[acq[id].group] = (groups[acq[id].group] || 0) + 1;
  check('wiki: every no-entry skill has a reason group and the counts add to 41',
    noneIds.length === 41 && noneIds.every((id) => acq[id].group) &&
    groups.sect === 17 && groups.template === 7 && groups.npc_only === 11 && groups.unplaced === 2 && groups.system === 4,
    groups);
  check('wiki: health.json exposes the grouped no-entry counts',
    health.coverage.skillAcquire.noneGroups.sect === 17 && health.coverage.skillAcquire.noneGroups.template === 7 &&
    health.coverage.skillAcquire.noneGroups.system === 4, health.coverage.skillAcquire.noneGroups);
  const guide = await text('wiki/guide/skill-acquire.html');
  check('wiki: skill acquisition guide groups the 41 no-entry skills by reason',
    guide.includes('门派/门派 NPC 无收徒入口（17 门）') && guide.includes('生成 NPC 模板专属（7 门）') &&
    guide.includes('仅 NPC 持有、无教学/秘籍（11 门）') && guide.includes('持有者未放置/前置不可达（2 门）') &&
    guide.includes('系统槽位/类型/无持有者（4 门）'), true);
  const hpage = await text('wiki/health.html');
  check('wiki: health page shows the no-entry skill reason table',
    hpage.includes('无玩家入口武功按原因') && hpage.includes('门派/门派 NPC 无收徒入口'), true);

  // 4. 18 个没有收徒师父的门派
  const famsNoTeacher = Object.keys(meta.fams || {}).filter((fam) => !(meta.fams[fam] || []).some((f) => npcs[f] && npcs[f].teach));
  let famOk = true; const famBad = [];
  for (const fam of famsNoTeacher) {
    const slug = { '青城派':'qingcheng','武当':'wudang-misc','太极门':'taiji','日月神教':'riyue','日月神教第':'riyue-2','恒山派':'hengshan','衡山派':'hengshan-s','冥府地藏王殿前':'difu','嵩山派':'songshan','泰山派':'taishan','昆仑派':'kunlun','波斯明教总舵':'bosi-mingjiao','侠客岛':'xiakedao','大理段家':'dali-duan','华山前辈':'huashan-qianbei','金钱帮':'jinqianbang','云龙门':'yunlongmen','动物保护协会':'dongwu' }[fam] || '';
    const h = slug ? await text('wiki/fam/' + slug + '.html') : '';
    if (!slug || !h.includes('为什么没有收徒入口') || !h.includes('guide/skill-acquire.html') || !h.includes('health.html')) { famOk = false; famBad.push(fam); }
  }
  check('wiki: all 18 teacherless sects explain why there is no apprenticeship entry',
    famsNoTeacher.length === 18 && famOk, { count: famsNoTeacher.length, bad: famBad });
  const qingcheng = await text('wiki/fam/qingcheng.html');
  const heimuya = await text('wiki/fam/riyue.html');
  check('wiki: sect explanations cite concrete source reasons (attempt_apprentice/refusals)',
    qingcheng.includes('attempt_apprentice') && qingcheng.includes('余沧海') &&
    heimuya.includes('只写拒绝回话') && heimuya.includes('向问天'), true);

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/item/' + encodeURIComponent('/clone/book/bojuan'));
      await page.waitForSelector('main h2', { timeout: 20000 });
      const t = await page.locator('main').innerText();
      check('wiki: interactive dead book page shows the zero-reference verification at ' + width,
        /零引用秘籍核对/.test(t) && /逍遥子/.test(t) && errors.length === 0, t.slice(0, 140));
      await page.goto(base + 'wiki/?g=zjmud#/skill/juemen-gun');
      await page.waitForSelector('main h2', { timeout: 20000 });
      const s = await page.locator('main').innerText();
      check('wiki: interactive no-entry skill page shows the reason group at ' + width,
        /获取方式（逐条核对：无玩家入口）/.test(s) && /仅 NPC 持有、无教学\/秘籍/.test(s), s.slice(0, 160));
      await page.goto(base + 'wiki/?g=zjmud#/unconnected');
      await page.waitForSelector('main h2', { timeout: 20000 });
      const u = await page.locator('main').innerText();
      check('wiki: interactive unconnected page includes the dead-book verification table at ' + width,
        /零引用秘籍核对（12 本）/.test(u) && /帛卷/.test(u) && errors.length === 0, u.slice(0, 120));
    } finally { await ctx.close(); }
  }
}
