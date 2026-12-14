// 离线百科：首次打开就把当前游戏的全部数据缓存下来，断网后还能搜、还能看。
export async function wikiOfflineChecks(browser, base, check) {
  // 这个用例要看 service worker，不能像其他 wiki 测试那样 block 掉。
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const mainText = () => page.evaluate(() => document.querySelector('main')?.innerText || '');
  const until = (fn, ms = 15000) => page.waitForFunction(fn, null, {timeout: ms}).then(() => true).catch(() => false);
  try {
    await page.goto(base + 'wiki/?g=zjmud');
    await page.waitForSelector('.cards', {timeout: 20000});

    const man = await page.evaluate(async () => {
      const link = document.querySelector('link[rel=manifest]');
      if (!link) return null;
      const m = await fetch(link.href).then((r) => r.json());
      return {href: link.href, m};
    });
    check('wiki: it has its own install manifest that opens the wiki, not the site picker',
      !!man && /\/wiki\/manifest\.webmanifest$/.test(man.href) && man.m.name === '书剑江湖 · 百科' &&
      new URL(man.m.start_url, man.href).href === base + 'wiki/?g=zjmud' && man.m.scope, man && {href: man.href, name: man.m.name, start: man.m.start_url, scope: man.m.scope});
    check('wiki: the install manifest supplies 192 and 512 maskable icons',
      !!man && man.m.icons.some((i) => i.sizes === '192x192') && man.m.icons.some((i) => i.sizes === '512x512') &&
      man.m.icons.every((i) => /maskable/.test(i.purpose || '')), man && man.m.icons);
    // 页面里已经有一个动态的 theme-color；再插一个静态的会把它盖掉，换主题时地址栏就不变了。
    const themeMetas = await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content));
    check('wiki: the install head leaves the dynamic theme color alone', themeMetas.length === 1 && themeMetas[0] === '#121411', themeMetas);

    const wanted = ['index', 'catalog', 'meta', 'rooms', 'skills', 'npcs', 'items', 'help', 'help-text', 'atlas'].map((k) => 'wiki/zjmud.' + k + '.json')
      .concat(['wiki/index.html', 'wiki/wiki.js', 'wiki/wiki.css', 'wiki/s2t.json', 'wiki/schema.json']);
    // waitForFunction 在这个运行时会把 async 谓词的 Promise 当成真值，缓存要自己轮询。
    let cached = false;
    for (const end = Date.now() + 90000; Date.now() < end;) {
      cached = await page.evaluate(async (want) => {
        const c = await caches.open('mud-site');
        const keys = (await c.keys()).map((r) => new URL(r.url).pathname);
        return want.every((p) => keys.some((k) => k.endsWith('/' + p)));
      }, wanted).catch(() => false);
      if (cached) break;
      await page.waitForTimeout(250);
    }
    check('wiki: the first visit caches every data file a page can ask for', cached);

    // 等 service worker 接管当前页面，再断网；否则刷新这一步会直接走网络。
    const controlled = await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout: 20000}).then(() => true).catch(() => false);
    check('wiki: the service worker takes control of the first visit', controlled);

    await ctx.setOffline(true);
    await page.reload({waitUntil: 'load'});
    const offlineHome = await until(() => !!document.querySelector('.cards'));
    check('wiki: the home page still opens with the network off', offlineHome);

    await page.fill('#q', '独孤');
    const skillHit = await until(() => /独孤九剑/.test(document.querySelector('main')?.innerText || ''));
    check('wiki: offline full-text search finds a skill', skillHit, (await mainText()).slice(0, 120));

    await page.fill('#q', '扬州');
    const roomHit = await until(() => /扬州/.test(document.querySelector('main')?.innerText || '') && !/没有找到/.test(document.querySelector('main')?.innerText || ''));
    check('wiki: offline search also covers rooms and places', roomHit);

    await page.evaluate(() => { location.hash = '#/room/' + encodeURIComponent('/d/city/kedian'); });
    const roomPage = await until(() => /客栈/.test(document.querySelector('main')?.innerText || ''));
    check('wiki: offline room pages render from the cached room table', roomPage);

    await page.evaluate(() => { location.hash = '#/prompts'; });
    const prompts = await until(() => Number(document.getElementById('prompts-count')?.textContent) === 4642 && document.querySelectorAll('#prompts-body tr[data-s]').length > 50, 30000);
    check('wiki: offline prompt index still counts its thousands of source strings', prompts,
      await page.evaluate(() => ({count: document.getElementById('prompts-count')?.textContent, rows: document.querySelectorAll('#prompts-body tr[data-s]').length})));

    await page.evaluate(() => { location.hash = '#/atlas/huashan'; });
    const atlas = await until(() => { const cv = document.querySelector('#atlascanvas canvas'); return cv && cv.width > 100; }, 20000);
    check('wiki: offline atlas draws from the cached layout instead of failing', atlas);

    check('wiki: offline browsing raises no page errors', errors.length === 0, errors);
  } finally {
    await ctx.close();
  }
}
