// 提示原文静态索引：把源码 notify_fail 抽出的全部提示原文按出处目录拆成静态页（wiki/prompts/），
// 每条给出源码行号链接、所在函数和最近一层 if 条件；能对上百科条目的附实体页链接。
// 武功组（占 60% 以上）再按武功文件首字母拆成子页，避免单个 HTML 超过 1MB。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, hashSlug, absUrl, layout, KIND } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

const SRC_ROOT = 'https://github.com/szluyu99/zjmud/blob/main/games/zjmud/mudlib';
const srcHref = (f, line) => {
  let p = String(f || '').trim().replace(/^\/+/, '');
  if (!p) return '';
  if (!/\.(c|h)$/.test(p)) p += '.c';
  const n = Number(line) || 0;
  return SRC_ROOT + '/' + p.split('/').map(encodeURIComponent).join('/') + (n > 0 ? '#L' + n : '');
};

export const PROMPT_GROUPS = [
  { slug: 'kungfu', title: '武功', desc: '来自 kungfu/ 下武功、绝招和门派人物文件的提示', test: (f) => f.startsWith('/kungfu/') },
  { slug: 'cmds', title: '指令', desc: '来自 cmds/ 下玩家和巫师指令的提示', test: (f) => f.startsWith('/cmds/') },
  { slug: 'd', title: '地点与人物', desc: '来自 d/ 下房间、任务人物和事件场景的提示', test: (f) => f.startsWith('/d/') },
  { slug: 'clone', title: '物品', desc: '来自 clone/ 下物品、礼包、宝石和任务道具的提示', test: (f) => f.startsWith('/clone/') },
  { slug: 'system', title: '系统与继承', desc: '来自 adm/、inherit/、feature/ 和 u/ 的守护进程、底层对象提示', test: (f) => /^\/(adm|inherit|feature|u)\//.test(f) },
];

// 武功组按来源文件拆子页：kungfu/skill/<首字母>，另有 class、special、other
export const KUNGFU_SUB_LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');
function kungfuBucketOf(f) {
  let m = /^\/kungfu\/skill\/([^/]+)/.exec(f);
  if (m) {
    const ch = (m[1][0] || '').toLowerCase();
    return /^[a-z]$/.test(ch) ? 'kungfu-skill-' + ch : 'kungfu-skill-other';
  }
  if (/^\/kungfu\/class\//.test(f)) return 'kungfu-class';
  if (/^\/kungfu\/special\//.test(f)) return 'kungfu-special';
  return 'kungfu-other';
}
const KF_SUB_META = {
  'kungfu-class': { title: '武功 · 门派人物', desc: '来自 kungfu/class/ 下各门派收徒人物和门派任务的提示' },
  'kungfu-special': { title: '武功 · 特殊技能', desc: '来自 kungfu/special/ 下特殊技能的提示' },
  'kungfu-other': { title: '武功 · 其他', desc: 'kungfu/ 下未归入武功或门派的提示' },
  'kungfu-skill-other': { title: '武功 · 其他文件', desc: 'kungfu/skill/ 下非字母开头的武功文件提示' },
};

export function writePromptsBook(data, gameId, out) {
  const made = data.made || '';
  const { maps } = buildMaps(data);
  const dir = path.join(out, 'wiki', 'prompts');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [], docs = [], index = [];
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const entityHref = (from, kind, key, text) => maps[kind] && maps[kind][key]
    ? '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text) + '</a>' : '';
  const fileLink = (from, f) => {
    let m;
    if ((m = /^\/kungfu\/skill\/([^/]+)/.exec(f)) && data.skills[m[1]]) return entityHref(from, 'skill', m[1], '武功页');
    if (data.items[f]) return entityHref(from, 'item', f, '物品页');
    if (data.npcs[f]) return entityHref(from, 'npc', f, '人物页');
    return '';
  };
  const groups = PROMPT_GROUPS.map((g) => ({ ...g, items: (data.prompts || []).filter((p) => g.test((p.f || [])[0] || '')) }));
  const covered = new Set();
  for (const g of groups) for (const p of g.items) covered.add(p);
  const rest = (data.prompts || []).filter((p) => !covered.has(p));
  if (rest.length) groups.push({ slug: 'other', title: '其他', desc: '没有归入以上目录的提示', items: rest });
  const list = groups.filter((g) => g.items.length);
  const totalPrompts = (data.prompts || []).length;

  const groupCards = (cur, from) => '<div class="cards">' + list.map((x) => '<a class="card" href="' + rel(from, 'prompts/' + x.slug + '.html') + '"' + (x.slug === cur ? ' aria-current="page"' : '') + '><b>' + esc(x.title) + '</b><span>' + x.items.length + ' 句 · ' + esc(x.desc) + '</span></a>').join('') + '</div>';

  const renderRows = (p, items) => items.map((x, i) => {
    const cells = (x.f || []).map((f, j) => {
      const line = (x.l || [])[j] || 0;
      const anchor = '<a class="srclink" href="' + srcHref(f, line) + '" target="_blank" rel="noopener"' + (line ? ' title="源码第 ' + line + ' 行"' : '') + '><code>' + esc(f) + '</code></a>';
      const el = fileLink(p, f);
      let ctx = '';
      if (j === 0 && x.g) {
        const c = x.g.indexOf('|');
        const fn = c < 0 ? x.g : x.g.slice(0, c);
        const cond = c < 0 ? '' : x.g.slice(c + 1);
        ctx = '<div class="muted">' + (fn ? '<code>' + esc(fn) + '</code>' : '') + (cond ? (fn ? ' · ' : '') + 'if <code>' + esc(cond) + '</code>' : '') + '</div>';
      }
      return anchor + (el ? ' <span class="tag">' + el + '</span>' : '') + ctx;
    }).join('<br>');
    return '<tr id="p' + i + '"><td><code>' + esc(x.t) + '</code></td><td>' + cells + '</td><td class="n">' + Number(x.n || 1).toLocaleString('en-US') + '</td></tr>';
  }).join('');

  const writeGroupPage = (g, items, opts = {}) => {
    const p = 'prompts/' + g.slug + '.html';
    const sorted = items.slice().sort((a, b) => (b.n || 1) - (a.n || 1) || String(a.t).localeCompare(String(b.t), 'zh'));
    const cards = opts.cards || '';
    const body = '<h1>' + esc(g.title) + '</h1><p class="lead">' + esc(g.desc) + '，共 ' + sorted.length + ' 句。从源码的 <code>notify_fail(...)</code> 里抽出的中文提示；冷门、巫师和没接上的玩法也收在内，不保证都能遇到。</p>' +
      (opts.crumbsLine || '') +
      groupCards(opts.cur, p) + cards +
      '<p class="muted">全部提示共 ' + totalPrompts.toLocaleString('en-US') + ' 句，可在<a href="' + rel(p, 'search.html') + '">全站搜索</a>里按原文查；全部分组见<a href="' + rel(p, 'prompts/index.html') + '">提示原文索引</a>。</p>' +
      '<div class="tw"><table class="verify"><thead><tr><th>提示原文</th><th>出处、函数与条件</th><th class="n">次数</th></tr></thead><tbody>' + renderRows(p, sorted) + '</tbody></table></div>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: g.title + ' · 提示原文 · 书剑江湖百科', description: g.desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: g.title + ' · 提示原文', desc: cut(g.desc + '：' + sorted.length + ' 句源码提示原文与出处。', 150), made,
      crumbs: opts.crumbs || [{ name: '书剑江湖百科', to: '' }, { name: '提示原文', to: 'prompts/index.html' }, { name: g.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.push({ n: g.title + ' · 提示原文', k: '提示原文', p, d: sorted.length + ' 句 · ' + g.desc });
    sorted.forEach((x, i) => {
      const text = [x.t, ...(x.f || [])].join(' ');
      if (text.trim()) docs.push({ n: x.t, k: '提示原文', p: p + '#p' + i, x: cut(text, 160) });
    });
  };

  for (const g of list) {
    if (g.slug !== 'kungfu') { writeGroupPage(g, g.items, { cur: g.slug }); continue; }
    // 武功组拆子页
    const buckets = new Map();
    for (const x of g.items) {
      const f0 = (x.f || [])[0] || '';
      const b = kungfuBucketOf(f0);
      if (!buckets.has(b)) buckets.set(b, []);
      buckets.get(b).push(x);
    }
    const order = [...buckets.keys()].sort((a, b) => {
      if (a === 'kungfu-other') return 1;
      if (b === 'kungfu-other') return -1;
      if (a === 'kungfu-class') return -1;
      if (b === 'kungfu-class') return 1;
      if (a === 'kungfu-special') return -1;
      if (b === 'kungfu-special') return 1;
      if (a === 'kungfu-skill-other') return 1;
      if (b === 'kungfu-skill-other') return -1;
      return a.localeCompare(b);
    });
    const subCards = '<h2>按武功文件首字母分页</h2><div class="cards">' + order.map((b) => {
      const m = KF_SUB_META[b] || { title: '武功 · ' + b.replace('kungfu-skill-', '').toUpperCase(), desc: 'kungfu/skill/ 下以「' + b.replace('kungfu-skill-', '') + '」开头的武功文件提示' };
      return '<a class="card" href="' + b + '.html"><b>' + esc(m.title) + '</b><span>' + buckets.get(b).length + ' 句 · ' + esc(m.desc) + '</span></a>';
    }).join('') + '</div>';
    const kfBody = '<h1>武功</h1><p class="lead">来自 kungfu/ 下武功、绝招和门派人物文件的提示，共 ' + g.items.length + ' 句。从源码的 <code>notify_fail(...)</code> 里抽出的中文提示；按武功文件首字母拆成 ' + order.length + ' 页，下面选一页看。</p>' +
      groupCards('kungfu', 'prompts/kungfu.html') +
      subCards +
      '<p class="muted">全部提示共 ' + totalPrompts.toLocaleString('en-US') + ' 句，可在<a href="' + rel('prompts/kungfu.html', 'search.html') + '">全站搜索</a>里按原文查；全部分组见<a href="' + rel('prompts/kungfu.html', 'prompts/index.html') + '">提示原文索引</a>。</p>';
    const kfLd = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '武功 · 提示原文 · 书剑江湖百科', description: g.desc, url: absUrl('prompts/kungfu.html'), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', 'prompts/kungfu.html'), layout({
      path: 'prompts/kungfu.html', gameId, title: '武功 · 提示原文', desc: cut(g.desc + '：共 ' + g.items.length + ' 句，按武功文件首字母分页。', 150), made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '提示原文', to: 'prompts/index.html' }, { name: '武功' }],
      body: kfBody, jsonLd: [kfLd],
    }));
    urls.push(absUrl('prompts/kungfu.html'));
    index.push({ n: '武功 · 提示原文', k: '提示原文', p: 'prompts/kungfu.html', d: g.items.length + ' 句 · 按武功文件首字母分 ' + order.length + ' 页' });
    for (const b of order) {
      const items = buckets.get(b);
      const m = KF_SUB_META[b] || { title: '武功 · ' + b.replace('kungfu-skill-', '').toUpperCase(), desc: 'kungfu/skill/ 下以「' + b.replace('kungfu-skill-', '') + '」开头的武功文件提示' };
      const siblingCards = '<p class="linklist">' + order.map((x) => {
        const mm = KF_SUB_META[x] || { title: x.replace('kungfu-skill-', '').toUpperCase() };
        return x === b ? '<span class="tag" aria-current="page">' + esc(mm.title) + '</span>' : '<a class="tag" href="' + x + '.html">' + esc(mm.title) + '</a>';
      }).join('') + '</p>';
      writeGroupPage({ slug: b, title: m.title, desc: m.desc }, items, {
        cur: 'kungfu', cards: '<p class="muted">武功组共 ' + g.items.length + ' 句，这是其中一页；<a href="kungfu.html">← 回武功提示分组</a></p>' + siblingCards,
        crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '提示原文', to: 'prompts/index.html' }, { name: '武功', to: 'prompts/kungfu.html' }, { name: m.title }],
      });
    }
  }

  // 索引页
  {
    const p = 'prompts/index.html';
    const body = '<h1>提示原文索引</h1><p class="lead">从源码 <code>notify_fail(...)</code> 里抽出的 <b>' + totalPrompts.toLocaleString('en-US') + '</b> 句中文提示，按出处目录分成 ' + list.length + ' 组（武功组再按文件首字母分页）。每句给出源码文件和行号、所在函数和最近一层 <code>if</code> 条件，能对上百科条目的附实体页链接。</p>' +
      groupCards('', p) +
      '<p class="muted">这只是原文清单，不保证都能在游戏里遇到；常见提示的解释和应对见<a href="' + rel(p, 'rule/errors.html') + '">常见提示对照</a>，可按原文在<a href="' + rel(p, 'search.html') + '">全站搜索</a>里查。</p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '提示原文索引 · 书剑江湖百科', description: '书剑江湖源码提示原文索引。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '提示原文索引', desc: '书剑江湖源码 notify_fail 提示原文索引：' + totalPrompts + ' 句提示按出处目录分组。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '提示原文索引' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.unshift({ n: '提示原文索引', k: '提示原文', p, d: totalPrompts + ' 句源码提示原文，按出处目录分组' });
  }
  return { urls, docs, index, groups: list.map((x) => ({ slug: x.slug, title: x.title, count: x.items.length })) };
}
