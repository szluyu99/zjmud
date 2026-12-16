// 提示原文静态索引：把源码 notify_fail 抽出的全部提示原文按出处目录拆成静态页（wiki/prompts/），
// 每条给出源码行号链接、所在函数和最近一层 if 条件；能对上百科条目的附实体页链接。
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
  const groupCards = (cur, from) => '<div class="cards">' + list.map((x) => '<a class="card" href="' + rel(from, 'prompts/' + x.slug + '.html') + '"' + (x.slug === cur ? ' aria-current="page"' : '') + '><b>' + esc(x.title) + '</b><span>' + x.items.length + ' 句 · ' + esc(x.desc) + '</span></a>').join('') + '</div>';
  for (const g of list) {
    const p = 'prompts/' + g.slug + '.html';
    const items = g.items.slice().sort((a, b) => (b.n || 1) - (a.n || 1) || String(a.t).localeCompare(String(b.t), 'zh'));
    const rows = items.map((x, i) => {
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
    const body = '<h1>' + esc(g.title) + ' · 提示原文</h1><p class="lead">' + esc(g.desc) + '，共 ' + items.length + ' 句。从源码的 <code>notify_fail(...)</code> 里抽出的中文提示；冷门、巫师和没接上的玩法也收在内，不保证都能遇到。</p>' +
      groupCards(g.slug, p) +
      '<p class="muted">全部提示共 ' + ((data.prompts || []).length).toLocaleString('en-US') + ' 句，可在<a href="' + rel(p, 'search.html') + '">全站搜索</a>里按原文查；交互版分页筛选见<a href="' + rel(p, '?g=' + gameId + '#/prompts') + '">提示原文索引</a>。</p>' +
      '<div class="tw"><table class="verify"><thead><tr><th>提示原文</th><th>出处、函数与条件</th><th class="n">次数</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/prompts') + '">在交互百科里筛选提示原文 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: g.title + ' · 提示原文 · 书剑江湖百科', description: g.desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: g.title + ' · 提示原文', desc: cut(g.desc + '：' + items.length + ' 句源码提示原文与出处。', 150), made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '提示原文', to: 'prompts/index.html' }, { name: g.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.push({ n: g.title + ' · 提示原文', k: '提示原文', p, d: items.length + ' 句 · ' + g.desc });
    items.forEach((x, i) => {
      const text = [x.t, ...(x.f || [])].join(' ');
      if (text.trim()) docs.push({ n: x.t, k: '提示原文', p: p + '#p' + i, x: cut(text, 160) });
    });
  }
  // 索引页
  {
    const p = 'prompts/index.html';
    const total = (data.prompts || []).length;
    const body = '<h1>提示原文索引</h1><p class="lead">从源码 <code>notify_fail(...)</code> 里抽出的 <b>' + total.toLocaleString('en-US') + '</b> 句中文提示，按出处目录分成 ' + list.length + ' 页。每句给出源码文件和行号、所在函数和最近一层 <code>if</code> 条件，能对上百科条目的附实体页链接。</p>' +
      groupCards('', p) +
      '<p class="muted">这只是原文清单，不保证都能在游戏里遇到；常见提示的解释和应对见<a href="' + rel(p, 'rule/errors.html') + '">常见提示对照</a>，交互版分页筛选见<a href="' + rel(p, '?g=' + gameId + '#/prompts') + '">交互版提示索引</a>。</p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '提示原文索引 · 书剑江湖百科', description: '书剑江湖源码提示原文索引。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '提示原文索引', desc: '书剑江湖源码 notify_fail 提示原文索引：' + total + ' 句提示按出处目录分组。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '提示原文索引' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    index.unshift({ n: '提示原文索引', k: '提示原文', p, d: total + ' 句源码提示原文，按出处目录分组' });
  }
  return { urls, docs, index, groups: list.map((x) => ({ slug: x.slug, title: x.title, count: x.items.length })) };
}
