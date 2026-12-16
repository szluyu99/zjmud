// GitHub 入口与反馈/纠错：交互页和静态页都能生成预填 GitHub Issue 链接并复制内容；全站页头页脚带 GitHub 与反馈入口。
export async function wikiGithubFeedbackChecks(browser, base, check) {
  const get = (p) => fetch(base + p.replace(/^\/+/, ''));
  const text = async (p) => (await get(p)).text();
  const REPO = 'https://github.com/szluyu99/zjmud';
  const NEW_ISSUE = REPO + '/issues/new';
  const GITHUB_REPO = REPO;

  // 静态站：页头/页脚 GitHub 与反馈入口、反馈页本身
  for (const p of ['wiki/p/zjmud/index.html', 'wiki/guide/quest.html', 'wiki/region/city.html', 'wiki/p/zjmud/skill/huashan-sword.html']) {
    const h = await text(p);
    check('wiki: static page ' + p + ' has GitHub and feedback links in header and footer',
      h.includes('href="' + REPO + '"') && /class="sitenav"[\s\S]*?href="[^"]*feedback\.html/ .test(h) &&
      /<div class="footlinks">[\s\S]*?feedback\.html[\s\S]*?GitHub/.test(h), true);
  }
  const fb = await text('wiki/feedback.html');
  check('wiki: static feedback page has a form, GitHub issue link and no backend dependency',
    fb.includes('反馈与纠错') && fb.includes('id="fb-form"') && fb.includes('id="fb-title"') &&
    fb.includes('id="fb-detail"') && fb.includes(GITHUB_REPO + '/issues') &&
    fb.includes(NEW_ISSUE) && fb.includes('复制反馈内容') && fb.includes('不收集或上传'), true);
  const staticTrad = await text('wiki/feedback-trad.html');
  check('wiki: static feedback page has a traditional variant with hreflang',
    staticTrad.includes('lang="zh-Hant"') && staticTrad.includes('hreflang="zh-Hans"') && staticTrad.includes('反饋'), true);
  const hub = await text('wiki/p/zjmud/index.html');
  check('wiki: static hub links feedback page',
    hub.includes('feedback.html') && hub.includes('反馈与纠错'), true);
  const sm = await text('sitemap.xml');
  check('wiki: sitemap includes the feedback page', sm.includes('/wiki/feedback.html'), true);
  const sw = await text('sw.js');
  check('wiki: feedback static page stays out of the service worker manifest', !sw.includes('wiki/feedback'), true);
  // 静态页头部导航中的反馈链接带来源页 url
  const guide = await text('wiki/guide/quest.html');
  check('wiki: static feedback link prefills the current page URL',
    /href="\.\.\/feedback\.html\?url=https%3A%2F%2Fszluyu99\.github\.io%2Fzjmud%2Fwiki%2Fguide%2Fquest\.html"/.test(guide), guide.match(/feedback\.html[^"]*/)?.[0]);

  for (const width of [390, 1280]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      // 交互百科：页头按钮和页脚
      await page.goto(base + 'wiki/?g=zjmud#/skill/huashan-sword');
      await page.waitForSelector('main h2', { timeout: 20000 });
      const hdr = await page.evaluate(() => {
        const gh = document.getElementById('gh'), fbb = document.getElementById('feedback-btn'), play = document.getElementById('play');
        const rect = (e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), visible: r.width > 0 && r.height > 0 }; };
        return {
          gh: { href: gh.href, text: gh.textContent, target: gh.target, rel: gh.rel, ...rect(gh) },
          fb: { href: fbb.getAttribute('href'), text: fbb.textContent, ...rect(fbb) },
          play: rect(play),
          rows: new Set([...document.querySelectorAll('header .top > *')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => Math.round(e.getBoundingClientRect().top / 8))).size,
          hh: document.querySelector('header').offsetHeight,
          ov: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      check('wiki: header has a GitHub button opening the repository at ' + width,
        hdr.gh.href === REPO && hdr.gh.text === 'GitHub' && hdr.gh.target === '_blank' && /noopener/.test(hdr.gh.rel) && hdr.gh.visible && hdr.gh.w >= 36, hdr.gh);
      check('wiki: header has a feedback button and header still fits in one row at ' + width,
        hdr.fb.text === '反馈' && hdr.fb.href === '#/feedback' && hdr.fb.visible && hdr.ov <= 1 &&
        (width >= 861 ? hdr.hh < 150 : hdr.rows <= 2 && hdr.hh < 60),
        { fb: hdr.fb, rows: hdr.rows, hh: hdr.hh, ov: hdr.ov });
      const foot = await page.evaluate(() => ({ text: document.getElementById('wikifoot').innerText, html: document.getElementById('wikifoot').innerHTML }));
      check('wiki: interactive footer links GitHub and feedback at ' + width,
        /GitHub/.test(foot.text) && /反馈/.test(foot.text) && foot.html.includes('href="' + REPO + '"') && foot.html.includes('href="#/feedback"'), foot.text.slice(0, 160));

      // 点反馈按钮，自动带上来源页地址
      await page.click('#feedback-btn');
      await page.waitForSelector('#fb-form', { timeout: 10000 });
      const fb0 = await page.evaluate(() => ({
        h: document.querySelector('main h2')?.textContent || '',
        url: document.getElementById('fb-url').value,
        go: document.getElementById('fb-go').href,
        status: document.getElementById('fb-status').textContent,
        ov: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      check('wiki: interactive feedback page prefills the previous page URL at ' + width,
        fb0.h === '反馈与纠错' && fb0.url.includes('#/skill/huashan-sword') && fb0.go.startsWith(NEW_ISSUE) && fb0.ov <= 1, fb0);
      await page.fill('#fb-title', '华山剑法页面有错');
      await page.fill('#fb-detail', '第一段说明\n第二段依据');
      await page.fill('#fb-name', '测试');
      await page.selectOption('#fb-kind', 'data');
      await page.waitForTimeout(100);
      const go = await page.evaluate(() => document.getElementById('fb-go').href);
      const parsed = new URL(go);
      check('wiki: feedback form builds a prefilled GitHub issue URL with title, body and label at ' + width,
        parsed.origin + parsed.pathname === NEW_ISSUE &&
        parsed.searchParams.get('title') === '华山剑法页面有错' &&
        parsed.searchParams.get('labels') === 'bug' &&
        parsed.searchParams.get('body').includes('内容缺失 / 需要补充') &&
        parsed.searchParams.get('body').includes('华山剑法页面有错') === false &&
        parsed.searchParams.get('body').includes('第一段说明') &&
        parsed.searchParams.get('body').includes('称呼') && parsed.searchParams.get('body').includes('测试') &&
        parsed.searchParams.get('body').includes('#/skill/huashan-sword'), { go: go.slice(0, 140), title: parsed.searchParams.get('title'), labels: parsed.searchParams.get('labels') });
      // 空标题时提交不跳走
      await page.fill('#fb-title', '');
      const before = page.url();
      await page.evaluate(() => document.getElementById('fb-copy').click());
      await page.waitForTimeout(200);
      const st = await page.evaluate(() => document.getElementById('fb-status').textContent);
      check('wiki: feedback copy reports status and raises no errors at ' + width,
        /复制|反馈/.test(st) && errors.length === 0, { st, errors });
      // 反馈页也能从导航进入且导航高亮
      await page.goto(base + 'wiki/?g=zjmud#/feedback');
      await page.waitForSelector('#fb-form', { timeout: 10000 });
      const navOn = await page.evaluate(() => !!document.querySelector('nav a[data-t="feedback"]'));
      check('wiki: feedback route is registered in interactive navigation at ' + width, navOn && errors.length === 0, errors);

      // 静态反馈页：表单、预填、复制
      await page.goto(base + 'wiki/feedback.html?url=' + encodeURIComponent('https://szluyu99.github.io/zjmud/wiki/guide/quest.html'));
      await page.waitForSelector('#fb-form', { timeout: 15000 });
      const sf = await page.evaluate(() => ({
        h: document.querySelector('h1')?.textContent || '',
        url: document.getElementById('fb-url').value,
        navGh: [...document.querySelectorAll('.sitenav a')].find((a) => a.textContent === 'GitHub')?.href,
        navFb: [...document.querySelectorAll('.sitenav a')].find((a) => a.textContent === '反馈')?.getAttribute('href'),
        footGh: [...document.querySelectorAll('footer a')].some((a) => a.href === 'https://github.com/szluyu99/zjmud'),
        footFb: [...document.querySelectorAll('footer a')].some((a) => /feedback\.html$/.test(a.getAttribute('href') || '')),
        ov: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      check('wiki: static feedback page shows nav/footer GitHub and feedback links and prefilled URL at ' + width,
        sf.h === '反馈与纠错' && sf.url.endsWith('/wiki/guide/quest.html') && sf.navGh === REPO && sf.navFb === 'feedback.html' &&
        sf.footGh && sf.footFb && sf.ov <= 1 && errors.length === 0, { ...sf, errors });
      await page.fill('#fb-title', '静态页反馈');
      await page.fill('#fb-detail', '说明文字');
      await page.selectOption('#fb-kind', 'ui');
      await page.waitForTimeout(100);
      const sgo = await page.evaluate(() => document.getElementById('fb-go').href);
      const sp = new URL(sgo);
      check('wiki: static feedback form updates the GitHub issue link at ' + width,
        sp.origin + sp.pathname === NEW_ISSUE && sp.searchParams.get('title') === '静态页反馈' &&
        sp.searchParams.get('body').includes('页面显示或体验问题') && sp.searchParams.get('body').includes('说明文字'), sgo.slice(0, 120));
      await page.evaluate(() => document.getElementById('fb-copy').click());
      await page.waitForTimeout(300);
      check('wiki: static feedback copy updates status at ' + width,
        /复制|反馈/.test(await page.locator('#fb-status').innerText()) && errors.length === 0, errors);
    } finally { await ctx.close(); }
  }

  // 320px：顶栏再挤也要保留 GitHub 和反馈按钮，不能横向溢出
  {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    try {
      await page.goto(base + 'wiki/?g=zjmud#/stats');
      await page.waitForSelector('#coverage-table', { timeout: 15000 });
      const s = await page.evaluate(() => {
        const gh = document.getElementById('gh'), fb = document.getElementById('feedback-btn'), th = document.getElementById('theme');
        const box = (e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), visible: r.width > 0 && r.height > 0 }; };
        return { gh: box(gh), fb: box(fb), theme: box(th), hh: document.querySelector('header').offsetHeight, ov: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      check('wiki: 320px header keeps GitHub, feedback and theme controls visible without overflow',
        s.gh.visible && s.fb.visible && s.theme.visible && s.gh.right <= 320 && s.fb.right <= 320 && s.theme.right <= 320 && s.ov <= 1 && s.hh < 60 && errors.length === 0, { ...s, errors });
    } finally { await ctx.close(); }
  }
}
