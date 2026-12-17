// 在 Node 里用最小 DOM 桩跑一遍 wiki.js，取出其中的页面函数，给静态页复用同一份渲染文案。
import fs from 'node:fs';
import vm from 'node:vm';

const CACHE = new Map();
export function loadRenderers(extraNames = []) {
  const sig = [...new Set(extraNames)].sort().join(',');
  if (CACHE.has(sig)) return CACHE.get(sig);
  const jsPath = new URL('./wiki.js', import.meta.url);
  const js = fs.readFileSync(jsPath, 'utf8');
  const marker = '\n  setup();';
  const cutAt = js.lastIndexOf(marker);
  if (cutAt < 0) throw new Error('wiki.js: setup() tail not found');
  const names = [...new Set(extraNames)].filter((n) => new RegExp('(?:function\\s+' + n + '\\s*\\()|(?:const\\s+' + n + '\\s*=\\s*\\()').test(js));
  const needFmt = names.some((n) => ['aboutPage', 'changesPage'].includes(n)) && !/\bconst fmtMade\b/.test(js.slice(0, cutAt));
  const hook = (needFmt ? '\n  const fmtMade = (s) => { const v = String(s == null ? "" : s); if (!v) return ""; if (/^\\d{4}-\\d{2}-\\d{2}$/.test(v)) return v; const d = new Date(v); if (isNaN(d.getTime())) return v; const t = new Date(d.getTime() + 8 * 3600 * 1000); return t.toISOString().slice(0, 19).replace("T", " "); };\n' : '') +
    '\n  globalThis.__RULE_FNS = { ' + names.map((n) => n + ':' + n).join(', ') + ' };\n' +
    '  globalThis.__RULE_SETD = function (x) { D = x; };\n';
  const mkEl = () => new Proxy({
    style: { setProperty() {}, removeProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    dataset: {}, addEventListener() {}, removeEventListener() {},
    querySelector: () => mkEl(), querySelectorAll: () => [],
    getAttribute: () => null, setAttribute() {}, closest: () => null, focus() {}, remove() {}, appendChild() {}, insertAdjacentHTML() {},
    textContent: '', innerHTML: '', hidden: true,
  }, { set(t, k, v) { t[k] = v; return true; } });
  const ctx = {
    console, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval, Promise, JSON, Math, Date,
    encodeURIComponent, decodeURIComponent, Intl, Number, String, Array, Object, RegExp, Set, Map, parseInt, parseFloat, isNaN, Error, TypeError,
    window: { WIKI_GAMES: [], addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), scrollTo() {} },
    location: { search: '?g=zjmud', hash: '', href: 'https://szluyu99.github.io/zjmud/wiki/?g=zjmud', reload() {} },
    navigator: { clipboard: null, userAgent: 'node' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { getElementById: () => mkEl(), querySelector: () => mkEl(), querySelectorAll: () => [], createElement: () => mkEl(), createDocumentFragment: () => mkEl(), addEventListener() {}, body: mkEl(), documentElement: mkEl(), head: mkEl() },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    addEventListener() {}, removeEventListener() {},
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }),
  };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(js.slice(0, cutAt) + hook + '\n})();\n', ctx, { timeout: 15000 });
  const r = { fns: ctx.__RULE_FNS, setD: ctx.__RULE_SETD };
  CACHE.set(sig, r);
  return r;
}
