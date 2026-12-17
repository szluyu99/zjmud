// 静态站后处理：把静态页里指向交互版（?g=…#/route）且现在已有静态等价页的链接改到静态页。
// 明确写给交互版用的入口（「在百科里打开这一页」「打开…详情」「提交反馈」「开放数据」等）保持原样。
import fs from 'node:fs';
import path from 'node:path';
import { makeStaticRouter } from './static-links.mjs';
import { buildMaps } from './static.mjs';
import { buildAtlas } from './atlas.mjs';
import { RULE_PAGES } from './rule-pages.mjs';
import { TOOL_PAGES, slotNames } from './tool-pages.mjs';
import { helpSlugs } from './help-pages.mjs';
import { cmpPagesOf } from './cmp-pages.mjs';

// 这些页面/链接是交互版的入口说明，保持不动
const KEEP = /在交互百科里打开|在百科里打开这一页|在交互百科里|打开(?:武功|人物|物品|地点|门派|所属武功|区域|入口房间)详情|打开区域页|提交反馈|在交互百科反馈|开放数据|交互百科$/;

export function relinkStatic(data, gameId, out) {
  const rooted = path.join(out, 'wiki');
  if (!fs.existsSync(rooted)) return 0;
  const { maps } = buildMaps(data);
  const guideDir = path.join(rooted, 'guide');
  const guideSet = new Set(fs.existsSync(guideDir) ? fs.readdirSync(guideDir).filter((f) => f.endsWith('.html') && !f.endsWith('-trad.html')).map((f) => f.replace(/\.html$/, '')) : []);
  const toolSet = new Set([...Object.keys(TOOL_PAGES), ...slotNames(data).map((k) => 'slot-' + k.replace(/[^a-z0-9]+/g, '-'))]);
  for (const k of slotNames(data)) toolSet.add('place-' + k);
  const cmdSet = new Set(Object.values(data.cmd || {}).map((c) => c.id));
  const router = makeStaticRouter({
    data, gameId, maps, guideSet, ruleSet: new Set(Object.keys(RULE_PAGES)), toolSet, cmdSet,
    helpSlugMap: helpSlugs(data).map || {}, atlasRegions: buildAtlas(data).regions || {}, slotPages: new Set(slotNames(data)),
    cmpPages: new Set(Object.keys(cmpPagesOf(data))),
  });
  const dirs = ['guide', 'rule', 'tool', 'cmd', 'prompts', 'region', 'fam', 'story', 'item', 'talk', 'dungeon', 'training', 'topic', 'updates',
    'p/' + gameId + '/skill', 'p/' + gameId + '/npc', 'p/' + gameId + '/item', 'p/' + gameId + '/room', 'p/' + gameId + '/fam', 'p/' + gameId + '/pfm', 'p/' + gameId + '/list', 'p/' + gameId];
  const files = [];
  for (const d of dirs) {
    const abs = path.join(rooted, d);
    if (!fs.existsSync(abs)) continue;
    for (const e of fs.readdirSync(abs)) if (e.endsWith('.html') && !e.endsWith('-trad.html')) files.push(path.posix.join(d, e));
  }
  for (const extra of ['health.html', 'feedback.html']) if (fs.existsSync(path.join(rooted, extra))) files.push(extra);
  let changed = 0, links = 0;
  for (const rel of files) {
    const abs = path.join(rooted, rel);
    const orig = fs.readFileSync(abs, 'utf8');
    const rootRel = '../'.repeat(rel.split('/').length - 1);
    let html = orig;
    const fromDir = path.posix.dirname(rel);
    const relTo = (target) => path.posix.relative(fromDir === '.' ? '' : fromDir, target) || '.';
    html = html.replace(/([^<>]{0,24})(<a\b([^>]*?)href="([^"]*)"([^>]*)>([\s\S]*?)<\/a>)/g, (m, before, anchor, pre, href, post, inner) => {
      if (!anchor) return m;
      // 跳过多重嵌套造成的残缺匹配：inner 里若还含未闭合的 <a，不做处理
      if (/<a\b/.test(inner)) return m;
      let rest = null;
      const marker = '?g=' + gameId + '#/';
      const gi = href.indexOf(marker);
      if (gi >= 0) rest = href.slice(gi + marker.length);
      else if (href.startsWith('#/')) rest = href.slice(2);
      else return m;
      const txt = inner.replace(/<[^>]+>/g, '').trim();
      if (KEEP.test(txt)) return m;
      const target = router.resolve(rest);
      if (!target) return m;
      if (target.dead) return before + inner;
      let nb = before;
      // 「见交互版<a>X</a>」「交互版的<a>X</a>」改到静态页后，去掉前面多余的「交互版(的)」
      nb = nb.replace(/(?:在|用|到|看|和|与|或|见|翻)?交互版的?$/, '');
      let ni = inner.replace(/^(\s*)交互版的?/, '$1');
      links++;
      const hi2 = target.indexOf('#');
      const tp = hi2 >= 0 ? target.slice(0, hi2) : target;
      const fr = hi2 >= 0 ? target.slice(hi2) : '';
      return nb + '<a' + pre + 'href="' + relTo(tp) + fr + '"' + post + '>' + ni + '</a>';
    });
    // 不在 <a> 标签里的裸相对链接保持原样；空 href="#" 去掉
    html = html.replace(/\shref="#"/g, '');
    html = html.replace(/href="\.\.\/zjmud\/"/g, 'href="' + rootRel + '../zjmud/"');
    if (html !== orig) { fs.writeFileSync(abs, html); changed++; }
  }
  return links;
}
