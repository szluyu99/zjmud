import {textContrast} from './text-contrast.mjs';

export async function wikiThemeChecks(browser, base, check) {
  const expected = {
    ink:    {mode: 'dark',  color: '#121411', palette: ''},
    paper:  {mode: 'light', color: '#f2ead9', palette: 'paper'},
    bamboo: {mode: 'light', color: '#eff3e7', palette: 'bamboo'},
    sakura: {mode: 'light', color: '#f9eef1', palette: 'sakura'},
    night:  {mode: 'dark',  color: '#0a0c0a', palette: 'night'},
    ocean:  {mode: 'dark',  color: '#0a1420', palette: 'ocean'},
  };
  const hex = (c) => {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || '');
    return m ? '#' + [1, 2, 3].map((i) => Number(m[i]).toString(16).padStart(2, '0')).join('') : c;
  };
  const state = (page) => page.evaluate(() => {
    const s = document.getElementById('theme'), root = document.documentElement;
    const meta = document.getElementById('themecolor');
    const body = getComputedStyle(document.body), h2 = document.querySelector('main h2');
    return {
      options: [...s.options].map((o) => o.value),
      selected: s.value,
      label: s.getAttribute('aria-label'),
      theme: root.dataset.theme || '',
      palette: root.dataset.palette || '',
      choice: root.dataset.themeChoice || '',
      scheme: getComputedStyle(root).colorScheme,
      meta: meta && meta.content,
      bg: body.backgroundColor,
      fg: body.color,
      h2: h2 ? getComputedStyle(h2).color : '',
      overflow: root.scrollWidth - root.clientWidth,
    };
  });
  const open = async (opts = {}) => {
    const ctx = await browser.newContext({viewport: {width: 390, height: 844}, serviceWorkers: 'block', ...opts});
    const page = await ctx.newPage();
    return {ctx, page};
  };
  const load = async (page) => {
    await page.goto(base + 'wiki/?g=zjmud#/stats');
    await page.waitForSelector('#coverage-table', {timeout: 15000});
    await page.waitForTimeout(250);
  };

  {
    const {ctx, page} = await open({colorScheme: 'dark'});
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await load(page);
      let s = await state(page);
      check('wiki: theme menu offers follow-system plus six named palettes with an accessible name',
        s.options.join(',') === 'auto,ink,paper,bamboo,sakura,night,ocean' && s.selected === 'auto' && /配色/.test(s.label || ''), s);
      check('wiki: a dark system follows the system appearance and resolves to ink colors',
        s.theme === '' && s.palette === '' && s.choice === 'ink' && s.meta === '#121411' && s.scheme === 'dark', s);
      const bad = [];
      for (const id of ['paper', 'bamboo', 'sakura', 'night', 'ocean', 'ink']) {
        await page.selectOption('#theme', id);
        await page.waitForTimeout(350);
        s = await state(page);
        const e = expected[id];
        const contrast = textContrast(s.fg, s.bg);
        const h2Contrast = s.h2 ? textContrast(s.h2, s.bg) : 0;
        if (s.selected !== id || s.choice !== id || s.palette !== e.palette || s.theme !== (e.mode === 'light' ? 'light' : '') ||
            hex(s.bg) !== e.color || s.meta !== e.color || s.scheme !== e.mode || contrast < 4.5 || h2Contrast < 4.5) {
          bad.push({id, ...s, contrast: Math.round(contrast * 100) / 100, h2Contrast: Math.round(h2Contrast * 100) / 100});
        }
      }
      check('wiki: every palette applies its colors, meta color and readable text', bad.length === 0, bad);
      await page.selectOption('#theme', 'bamboo');
      await page.reload();
      await page.waitForSelector('#coverage-table', {timeout: 15000});
      await page.waitForTimeout(250);
      s = await state(page);
      check('wiki: the chosen palette survives reload', s.selected === 'bamboo' && s.palette === 'bamboo' && s.theme === 'light' && s.meta === '#eff3e7', s);
      await page.selectOption('#theme', 'auto');
      await page.waitForTimeout(300);
      s = await state(page);
      const stored = await page.evaluate(() => { try { return localStorage.getItem('wiki-theme') } catch (e) { return 'x' } });
      check('wiki: choosing follow-system clears the saved palette and returns to system colors',
        s.selected === 'auto' && s.choice === 'ink' && s.theme === '' && s.palette === '' && s.meta === '#121411' && stored === null, {s, stored});
      await page.emulateMedia({colorScheme: 'light'});
      await page.waitForFunction(() => document.documentElement.dataset.palette === 'paper', null, {timeout: 5000}).catch(() => {});
      s = await state(page);
      check('wiki: follow-system keeps following appearance changes',
        s.selected === 'auto' && s.choice === 'paper' && s.theme === 'light' && s.palette === 'paper' && s.meta === '#f2ead9', s);
      // 全景图是画在 canvas 上的，换配色后必须重画成对应的深浅
      await page.goto(base + 'wiki/?g=zjmud#/atlas/huashan');
      await page.waitForSelector('#atlascanvas canvas', {state: 'attached', timeout: 15000});
      await page.waitForFunction(() => { const cv = document.querySelector('#atlascanvas canvas'); return cv && cv.width > 100; }, null, {timeout: 15000});
      await page.waitForTimeout(300);
      const pix = () => page.evaluate(() => {
        const cv = document.querySelector('#atlascanvas canvas');
        const d = cv.getContext('2d').getImageData(2, 2, 1, 1).data;
        return d[0] + d[1] + d[2];
      });
      await page.selectOption('#theme', 'paper');
      await page.waitForTimeout(500);
      const lightPix = await pix();
      await page.selectOption('#theme', 'ocean');
      await page.waitForTimeout(500);
      const darkPix = await pix();
      check('wiki: atlas canvas follows the light and dark palettes',
        lightPix > 500 && darkPix < 260, {lightPix, darkPix});
      check('wiki: switching palettes raises no page errors', errors.length === 0, errors);
    } finally { await ctx.close(); }
  }

  {
    const {ctx, page} = await open({colorScheme: 'dark'});
    try {
      await page.addInitScript(() => { try { localStorage.setItem('wiki-theme', 'light') } catch (e) {} });
      await load(page);
      const s = await state(page);
      check('wiki: the old light preference migrates to paper', s.selected === 'paper' && s.palette === 'paper' && s.theme === 'light', s);
    } finally { await ctx.close(); }
  }

  {
    // 首屏前的小脚本要先认识新主题，否则刷新时会闪一下旧配色
    const {ctx, page} = await open({colorScheme: 'dark'});
    try {
      await page.addInitScript(() => { try { localStorage.setItem('wiki-theme', 'sakura') } catch (e) {} });
      await load(page);
      const s = await state(page);
      check('wiki: the prepaint script applies the sakura palette',
        s.selected === 'sakura' && s.palette === 'sakura' && s.theme === 'light' && s.meta === '#f9eef1', s);
    } finally { await ctx.close(); }
  }

  {
    const {ctx, page} = await open({colorScheme: 'dark'});
    try {
      await load(page);
      await page.evaluate(() => { try { localStorage.setItem('wiki-theme', 'ocean') } catch (e) {} });
      await page.reload();
      await page.waitForSelector('#coverage-table', {timeout: 15000});
      await page.waitForTimeout(250);
      const s = await state(page);
      check('wiki: the prepaint script applies the ocean palette',
        s.selected === 'ocean' && s.palette === 'ocean' && s.theme === '' && s.meta === '#0a1420', s);
    } finally { await ctx.close(); }
  }

  {
    const {ctx, page} = await open({colorScheme: 'light'});
    try {
      await load(page);
      let s = await state(page);
      check('wiki: a light system follows the system appearance and resolves to paper colors',
        s.selected === 'auto' && s.palette === 'paper' && s.theme === 'light', s);
      await page.emulateMedia({colorScheme: 'dark'});
      await page.waitForFunction(() => document.documentElement.dataset.themeChoice === 'ink', null, {timeout: 5000}).catch(() => {});
      s = await state(page);
      check('wiki: an untouched palette follows the system appearance', s.selected === 'auto' && s.palette === '' && s.theme === '', s);
    } finally { await ctx.close(); }
  }

  for (const width of [320, 1280]) {
    const {ctx, page} = await open({viewport: {width, height: 900}});
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await load(page);
      const over = [];
      for (const id of ['ink', 'paper', 'bamboo', 'sakura', 'night', 'ocean']) {
        await page.selectOption('#theme', id);
        await page.waitForTimeout(300);
        const d = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (d > 1) over.push([id, d]);
      }
      check('wiki: all palettes fit ' + width + 'px with no overflow or page errors', over.length === 0 && errors.length === 0, {over, errors});
    } finally { await ctx.close(); }
  }
}
