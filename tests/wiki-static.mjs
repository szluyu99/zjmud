// 搜索引擎入口：每个实体一张静态页，sitemap/robots 齐全，页面互相链接。
export async function wikiStaticChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const sm = await (await get('sitemap.xml')).text();
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  check('wiki: the sitemap lists every entity URL plus the site and wiki home',
    locs.length > 6000 && locs.some((u) => u.endsWith('/wiki/p/zjmud/skill/huashan-sword.html')) &&
    locs.some((u) => u.endsWith('/wiki/?g=zjmud')) && locs.some((u) => u === 'https://szluyu99.github.io/zjmud/'), locs.length);
  const byKind = (k) => locs.filter((u) => u.includes('/wiki/p/zjmud/' + k + '/'));
  check('wiki: the sitemap covers all four entity kinds', ['skill', 'npc', 'item', 'room'].every((k) => byKind(k).length > 300),
    Object.fromEntries(['skill', 'npc', 'item', 'room'].map((k) => [k, byKind(k).length])));
  const robots = await (await get('robots.txt')).text();
  check('wiki: robots.txt points at the sitemap', /Sitemap: https:\/\/szluyu99\.github\.io\/zjmud\/sitemap\.xml/.test(robots), robots);

  const skill = await (await get('wiki/p/zjmud/skill/huashan-sword.html')).text();
  check('wiki: a skill entry has its own title, description, canonical and JSON-LD',
    skill.includes('<h1>华山剑法</h1>') && skill.includes('rel="canonical" href="https://szluyu99.github.io/zjmud/wiki/p/zjmud/skill/huashan-sword.html"') &&
    skill.includes('application/ld+json') && skill.includes('"@type":"WebPage"') && skill.includes('华山剑法（huashan-sword）'));
  check('wiki: a static entry links back to the interactive wiki',
    skill.includes('href="../../../?g=zjmud#/skill/huashan-sword"') && /在百科里打开这一页/.test(skill));
  const npcLink = (skill.match(/href="(\.\.\/npc\/[^"]+\.html)"/) || [])[1];
  check('wiki: a static skill page links to a static teacher page', !!npcLink, npcLink);
  if (npcLink) {
    const npc = await get('wiki/p/zjmud/skill/' + npcLink);
    check('wiki: static entity pages link to each other without 404', npc.status === 200 && /<h1>/.test(await npc.text()), npc.status);
  }
  const room = await (await get('wiki/p/zjmud/room/d-beijing-tiantan.html')).text();
  check('wiki: a static room page lists its exits as static links',
    room.includes('<h1>天Ｏ坛</h1>') && /href="\.\.\/room\/[^"]+\.html"/.test(room) && /出口/.test(room));

  const sw = await (await get('sw.js')).text();
  check('wiki: the offline cache manifest stays small and skips the static entry pages', !sw.includes('wiki/p/'), sw.length);

  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, serviceWorkers: 'block'});
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  try {
    await page.goto(base + 'wiki/p/zjmud/npc/kungfu-class-wudang-zhang.html');
    await page.waitForSelector('h1', {timeout: 15000});
    const h1 = await page.textContent('h1');
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('wiki: static entry pages open on a phone without scripts or overflow',
      h1 === '张三丰' && ov <= 1 && errors.length === 0, {h1, ov, errors});
  } finally { await ctx.close(); }
}
