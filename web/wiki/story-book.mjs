// 静态「任务、奇遇与剧情线全书」：把随机任务、师门任务、限时活动、奇遇传说、
// 人物剧情线和暗线记号整理成可直接读、可被搜索引擎收录的静态章节。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, hashSlug, absUrl, layout, KIND } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

export const lineAnchor = (f) => hashSlug(f, 'line');
export const markAnchor = (k) => hashSlug(k, 'mark');

const oneLine = (x) => String(x || '').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim();
const strip = (h) => String(h || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const MM = (n) => String(n).padStart(2, '0');

export function writeStoryBook(data, gameId, out) {
  const { maps, regSlugs, famKeys } = buildMaps(data);
  const made = data.made || '';
  const dir = path.join(out, 'wiki', 'story');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [], docs = [], index = [];
  const addDoc = (n, k, p, x) => { x = cut(strip(x), 3500); if (n && x) docs.push({ n, k, p, x }); };

  // 从 story/xxx.html 指向静态实体页、区域页、攻略页、专题页、门派专题
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const link = (from, kind, key, text) => {
    const block = kind === 'skill' ? data.skills : kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : null;
    if (!block || !block[key] || !maps[kind] || !maps[kind][key]) return esc(text || (block && block[key] && block[key].name) || (block && block[key] && block[key].s) || key);
    return '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text || block[key].name || block[key].s || key) + '</a>';
  };
  const itemLink = (from, f, text) => link(from, 'item', f, text || ((data.items[f] || {}).name || f));
  const npcLink = (from, f, text) => link(from, 'npc', f, text || ((data.npcs[f] || {}).name || f));
  const roomLink = (from, f, text) => link(from, 'room', f, text || ((data.rooms[f] || {}).s || f));
  const skillLink = (from, f, text) => link(from, 'skill', f, text || ((data.skills[f] || {}).name || f));
  const famLink = (from, fam, text) => {
    if (!fam) return '';
    const slug = maps.fam[fam];
    return slug ? '<a href="' + rel(from, 'fam/' + slug + '.html') + '">' + esc(text || fam) + '</a>' : esc(text || fam);
  };
  const guideLink = (from, slug, text) => '<a href="' + rel(from, 'guide/' + slug + '.html') + '">' + esc(text) + '</a>';
  const topicLink = (from, slug, text) => '<a href="' + rel(from, 'topic/' + slug + '.html') + '">' + esc(text) + '</a>';
  const regionLink = (from, rk, text) => regSlugs[rk] ? '<a href="' + rel(from, 'region/' + rk + '.html') + '">' + esc(text || ((data.regions[rk] || {}).name || rk)) + '</a>' : esc(text || rk);
  const inter = (from, hash, text) => '<a href="' + rel(from, '?g=' + gameId + '#/' + hash) + '">' + esc(text) + '</a>';
  const table = (heads, rows) => '<div class="tw"><table class="cardtbl"><thead><tr>' + heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
  const writePage = (name, { title, desc, crumbs, body, jsonLd }) => {
    const p = 'story/' + name;
    const ld = jsonLd || { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title, desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '任务与剧情书', to: 'story/index.html' }, ...crumbs],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    return p;
  };

  const rquest = (data.rquest && data.rquest.types) || [];
  const events = data.events || [];
  const myth = data.myth || {};
  const mEvents = myth.events || [];
  const mStories = myth.stories || [];
  const Q = data.quests || {};
  const storyNpcs = Object.entries(data.npcs || {}).filter(([, n]) => (n.story || []).length);
  const qaOnly = Object.values(data.npcs || {}).filter((n) => (n.qa || []).length && !(n.story || []).length);
  const markKeys = [...new Set([...Object.keys(data.markSrc || {}), ...Object.keys(data.markUse || {})])];
  const markSet = new Set(markKeys);
  const markBoth = markKeys.filter((k) => ((data.markSrc || {})[k] || []).length && ((data.markUse || {})[k] || []).length);

  // ---------- 1. 任务与随机任务 ----------
  {
    const p = 'story/quests.html';
    const typeHtml = rquest.map((t) => {
      const id = 'rq-' + hashSlug(t.id || t.name, 'q');
      const gates = t.gate ? '<span class="pill">门槛：' + esc(t.gate) + '</span>' : '';
      return '<h2 id="' + id + '">' + esc(t.name || t.id) + ' <span class="muted"><code>' + esc(t.id || '') + '</code></span></h2>' +
        '<div class="muted">' + gates + '<span class="pill">地点：' + esc(t.where || '—') + '</span>' +
        (t.live ? '<span class="pill">维持 ' + esc(t.live) + ' 秒</span>' : '') + (t.cap ? '<span class="pill">同屏上限 ' + esc(t.cap) + '</span>' : '') + '</div>' +
        '<p>' + esc(t.how || '') + '</p>' +
        '<div class="note"><b>奖励：</b>' + esc(t.reward || '—') + '</div>' +
        ((t.spawn && t.spawn.length) ? '<p class="muted">刷新间隔 ' + esc(t.spawn.join('–')) + ' 分钟；' : '<p class="muted">') +
        (t.file ? '任务文件 <code>' + esc(t.file) + '</code>' : '') + (t.daemon ? '，守护进程 <code>' + esc(t.daemon) + '</code>' : '') + '</p>';
    }).join('');
    const npcById = new Map();
    for (const [f, n] of Object.entries(data.npcs || {})) if (n && n.id && !npcById.has(n.id)) npcById.set(n.id, [f, n]);
    const rcvRows2 = ((Q.supplies && Q.supplies.rcv) || []).map((x) => {
      const hit = npcById.get(x.id);
      return '<tr><td>' + esc(x.id || '') + (hit ? ' · ' + npcLink(p, hit[0], hit[1].name) : '') + '</td><td>' + roomLink(p, x.room) + '</td></tr>';
    }).join('');
    const famRows = (Q.families || []).map((x) => {
      const nf = String(x.file || '').replace(/\.c$/, '');
      const n = data.npcs[nf];
      return '<tr><td>' + famLink(p, x.fam, x.fam) + '</td><td>' + (n ? npcLink(p, nf, n.name) : '<code>' + esc(x.file || '') + '</code>') + '</td><td><code>' + esc(x.file || '') + '</code></td></tr>';
    }).join('');
    const objList = ((Q.supplies && Q.supplies.objs) || []).map((f) => itemLink(p, f)).join('、');
    const rewardList = (Q.rewards || []).map((f) => itemLink(p, f)).join('、');
    const rareList = (Q.rare || []).map((f) => itemLink(p, f)).join('、');
    const skillRewardList = (Q.skillRewards || []).map((f) => skillLink(p, f)).join('、');
    let body = '<h1>任务与随机任务</h1><p class="lead">随机任务 ' + rquest.length + ' 类、师门任务 ' + ((Q.families || []).length) + ' 个门派入口，以及跑腿物资、奖励池和技能奖励。</p>' +
      '<div class="chips"><a class="tag" href="events.html">限时活动与奇遇 →</a><a class="tag" href="legends.html">奇遇传说故事 →</a><a class="tag" href="lines.html">人物剧情线 →</a></div>' +
      '<h2>随机任务（' + rquest.length + ' 类）</h2>' +
      '<p class="muted">这些是任务守护进程按区域、时间和上限刷出来的临时任务，接法和奖励都写在源码里。</p>' + typeHtml;
    if (famRows) body += '<h2>师门任务入口（' + (Q.families || []).length + ' 个门派）</h2><div class="muted">师门任务由各门派掌门/传功人发放，下面的文件是读取任务配置的 NPC。</div>' + table(['门派', '任务 NPC', '源码文件'], famRows);
    if (rcvRows2) body += '<h2>跑腿任务的收货人（' + ((Q.supplies && Q.supplies.rcv) || []).length + ' 处）</h2>' + table(['要找的人', '所在房间'], rcvRows2);
    if (objList) body += '<h2>跑腿任务可能要求买的货</h2><p class="linklist">' + objList + '</p>';
    if (rewardList) body += '<h2>师门任务奖励池（' + (Q.rewards || []).length + ' 件）</h2><p class="linklist">' + rewardList + '</p>';
    if (rareList) body += '<h2>师门任务稀有奖励（' + (Q.rare || []).length + ' 件）</h2><p class="linklist">' + rareList + '</p>';
    if (skillRewardList) body += '<h2>师门任务技能奖励（' + (Q.skillRewards || []).length + ' 门）</h2><p class="linklist">' + skillRewardList + '</p>';
    body += '<h2>相关攻略与交互页</h2><p class="linklist">' + guideLink(p, 'quest', '任务与师门任务') + ' ' + guideLink(p, 'fams-learn', '门派与拜师') + ' ' + guideLink(p, 'clean-1800', '每日 18:00 清理') + ' ' + inter(p, 'quest', '交互版任务页') + ' ' + inter(p, 'questmap', '任务地图') + '</p>';
    writePage('quests.html', { title: '任务与随机任务', desc: '书剑江湖任务全书：' + rquest.length + ' 类随机任务、' + ((Q.families || []).length) + ' 个师门任务入口、跑腿物资和奖励池。', crumbs: [{ name: '任务与随机任务' }], body });
    addDoc('任务与随机任务 · 全书', '任务', p, body);
    for (const t of rquest) addDoc((t.name || t.id) + ' · 随机任务', '任务', p + '#rq-' + hashSlug(t.id || t.name, 'q'), [t.where, t.how, t.reward, t.gate].join(' '));
    addDoc('师门任务入口', '任务', p, famRows + ' ' + rewardList + ' ' + rareList + ' ' + skillRewardList);
    index.push({ n: '任务与随机任务', k: '任务', p, d: rquest.length + ' 类随机任务 · ' + ((Q.families || []).length) + ' 个师门任务入口' });
  }

  // ---------- 2. 限时活动与世界奇遇 ----------
  {
    const p = 'story/events.html';
    const gainOf = (g) => {
      if (g.k === 'skill' || g.k === 'perform') return skillLink(p, g.v, (data.skills[g.v] || {}).name || g.v) + (g.n ? '（' + esc(g.n) + '）' : '');
      if (g.k === 'item') return itemLink(p, g.v, (data.items[g.v] || {}).name || g.v) + (g.n ? '（' + esc(g.n) + '）' : '');
      if (g.k === 'npc') return npcLink(p, g.v) + (g.n ? '（' + esc(g.n) + '）' : '');
      return esc((g.n || '') + (g.v && !g.n ? g.v : ''));
    };
    const evRows = events.map((e) => '<tr><td class="n">' + esc(e.w || '—') + '</td><td><code>' + esc(e.f || '') + '</code></td><td>' + esc(e.t || '（源码里没写提示语）') +
      ((e.give && e.give.length) ? '<br><span class="muted">给：' + e.give.map((g) => itemLink(p, g, (data.items[g] || {}).name || g)).join('、') + '</span>' : '') + '</td></tr>').join('');
    const mEv = mEvents.map((e) => {
      const id = 'ev-' + hashSlug(e.key || e.name, 'e');
      const tiers = (e.tiers || []).map((t) => '<tr><td><b>' + esc(t.title || '') + '</b></td><td class="n">' + esc(t.odds || '') + '</td><td>' + ((t.gain || []).map(gainOf).join('、') || '<span class="muted">没有额外奖励</span>') + '</td></tr>').join('');
      return '<h3 id="' + id + '">' + esc(e.name) + '</h3><p class="muted">' + esc(e.when || '') + ' · ' + (e.room ? roomLink(p, e.room) : '') + ' · <code>' + esc(e.source || '') + '</code></p>' +
        table(['结果', '概率', '得到'], tiers);
    }).join('');
    const C = myth.challenge || {}, T = myth.thief || {}, CL = myth.clear || {};
    const block = (title, obj) => {
      if (!obj || !Object.keys(obj).length) return '';
      const rows = Object.entries(obj).map(([k, v]) => {
        if (k === 'items') return '<tr><th>涉及物品</th><td>' + v.map((x) => itemLink(p, x, (data.items[x] || {}).name || x)).join('、') + '</td></tr>';
        if (k === 'where') return '<tr><th>地点</th><td>' + (Array.isArray(v) ? v.map((x) => roomLink(p, x, (data.rooms[x] || {}).s || x)).join('、') : esc(String(v))) + '</td></tr>';
        if (k === 'source') return '<tr><th>源码</th><td><code>' + esc(String(v)) + '</code></td></tr>';
        return '<tr><th>' + esc(k) + '</th><td>' + esc(typeof v === 'string' ? v : JSON.stringify(v)) + '</td></tr>';
      }).join('');
      return '<h2>' + esc(title) + '</h2><div class="tw"><table class="kv">' + rows + '</table></div>';
    };
    const body = '<h1>限时活动与世界奇遇</h1><p class="lead">按钟点、星期或月底发生的 ' + events.length + ' 条提示、' + mEvents.length + ' 处世界奇遇，以及整点挑战、飞贼刷新和 18:00 清理。</p>' +
      '<div class="chips"><a class="tag" href="index.html">回全书目录</a><a class="tag" href="quests.html">任务与随机任务 →</a><a class="tag" href="legends.html">奇遇传说故事 →</a></div>' +
      '<h2>按时间发生的活动（' + events.length + ' 条）</h2>' + (evRows ? table(['什么时候', '所在文件', '说明'], evRows) : '<p class="muted">没有找到。</p>') +
      '<p class="muted">这是从源码条件推出来的时刻表，不是官方活动公告；以游戏内为准。</p>' +
      '<h2>世界奇遇（' + mEvents.length + ' 处）</h2>' + (mEv || '<p class="muted">没有找到。</p>') +
      block('整点挑战', C) + block('飞贼', T) + block('18:00 清掉特殊物品', CL) +
      '<h2>相关攻略与交互页</h2><p class="linklist">' + guideLink(p, 'myth', '奇遇与传说') + ' ' + guideLink(p, 'tulong', '屠龙刀与倚天剑') + ' ' + guideLink(p, 'fuben', '副本') + ' ' + inter(p, 'events', '交互版活动页') + ' ' + inter(p, 'myth', '交互版奇遇页') + ' ' + inter(p, 'today', '今天能做什么') + '</p>';
    writePage('events.html', { title: '限时活动与世界奇遇', desc: '书剑江湖奇遇全书：按钟点发生的活动、世界奇遇、整点挑战、飞贼和 18:00 清理。', crumbs: [{ name: '限时活动与世界奇遇' }], body });
    addDoc('限时活动与世界奇遇 · 全书', '活动', p, body);
    for (const e of mEvents) addDoc(e.name + ' · 世界奇遇', '奇遇', p + '#ev-' + hashSlug(e.key || e.name, 'e'), [e.name, e.when, e.room, (e.tiers || []).map((t) => t.title + ' ' + (t.gain || []).map((g) => g.n || '').join(' ')).join(' ')].join(' '));
    for (const e of events) addDoc((e.t || e.w || '') + ' · 活动', '活动', p, [e.w, e.f, e.t, (e.give || []).join(' ')].join(' '));
    addDoc('整点挑战 · 世界奇遇', '奇遇', p, Object.values(C).join(' '));
    addDoc('飞贼 · 世界奇遇', '奇遇', p, Object.values(T).join(' '));
    index.push({ n: '限时活动与世界奇遇', k: '活动', p, d: events.length + ' 条时段活动 · ' + mEvents.length + ' 处世界奇遇 · 整点挑战与飞贼' });
  }

  // ---------- 3. 奇遇传说故事 ----------
  {
    const p = 'story/legends.html';
    const cards = mStories.map((st, i) => {
      const id = 'legend-' + hashSlug(st.key || st.name || String(i), 'g');
      const lines = (st.lines || []).map((l) => '<p>' + esc(l) + '</p>').join('');
      const gifts = (st.gifts || []).map((g) => (g.k === 'skill' || g.k === 'perform') ? skillLink(p, g.v, (data.skills[g.v] || {}).name || g.v) + (g.n ? ' ' + esc(g.n) : '')
        : g.k === 'item' ? itemLink(p, g.v, (data.items[g.v] || {}).name || g.v) + (g.n ? ' ' + esc(g.n) : '') : esc((g.v || '') + ' ' + (g.n || ''))).join('、');
      return '<h2 id="' + id + '">' + esc(st.name || st.key) + '</h2>' +
        '<p><a href="../archive/legend-'+esc(st.key)+'.html">看原始戏文与程序分支</a></p>' +
        '<p class="muted">' + (st.interval ? '触发间隔：' + esc(String(st.interval)) + ' · ' : '') + (st.source ? '源码：<code>' + esc(st.source) + '</code>' : '') + '</p>' +
        (lines ? '<blockquote>' + lines + '</blockquote>' : '<p class="muted">源码里没有抽出对白。</p>') +
        (gifts ? '<div class="note"><b>给的东西：</b>' + gifts + '</div>' : '');
    }).join('');
    const body = '<h1>奇遇传说故事</h1><p class="lead">源码里写死的 ' + mStories.length + ' 段奇遇/传说小剧场，含对白、触发间隔和最终给的东西。</p>' +
      '<div class="chips"><a class="tag" href="index.html">回全书目录</a><a class="tag" href="events.html">世界奇遇时间表 →</a></div>' + cards +
      '<h2>相关攻略与交互页</h2><p class="linklist">' + guideLink(p, 'myth', '奇遇与传说') + ' ' + inter(p, 'myth', '交互版奇遇页') + '</p>';
    writePage('legends.html', { title: '奇遇传说故事', desc: '书剑江湖 ' + mStories.length + ' 段奇遇传说故事：完整对白、触发间隔和奖励。', crumbs: [{ name: '奇遇传说故事' }], body });
    addDoc('奇遇传说故事 · 全书', '奇遇', p, body);
    for (const [i, st] of mStories.entries()) {
      const id = 'legend-' + hashSlug(st.key || st.name || String(i), 'g');
      addDoc((st.name || st.key) + ' · 奇遇传说', '奇遇', p + '#' + id, [st.name, ...(st.lines || []), (st.gifts || []).map((g) => g.v + ' ' + (g.n || '')).join(' ')].join(' '));
    }
    index.push({ n: '奇遇传说故事', k: '奇遇', p, d: mStories.length + ' 段奇遇传说故事，完整对白和奖励' });
  }

  // ---------- 4. 人物剧情线 ----------
  {
    const p = 'story/lines.html';
    const stepOf = (k, f) => {
      const arr = ((data.markStep || {})[k] || []);
      const hit = arr.find((x) => x[0] === f);
      return hit ? hit[1] : 0;
    };
    const stepsOf = (n, f) => {
      const steps = [];
      for (const q of (n.qa || [])) {
        const ans = (q.ans && q.ans.length ? q.ans : [q.a]).filter(Boolean);
        steps.push({ t: 'ask', k: q.k, cond: q.cond || [], ans, give: q.give || [], items: q.items || [], ord: 0 });
      }
      for (const st of (n.story || [])) {
        const marks = st.marks || [];
        steps.push({ t: st.kind === 'give' ? 'give' : 'do', ob: st.ob || '', cond: st.cond || [],
          say: (st.lines && st.lines[0]) || (st.say || [])[0] || '', hint: st.hint || '',
          gifts: st.gifts || [], learn: st.learn || [], marks, fn: st.fn || '',
          ord: marks.length ? (stepOf(marks[0], f) || 99) : 50 });
      }
      return steps.sort((a, b) => (a.ord - b.ord) || (a.t === 'ask' ? -1 : 1));
    };
    const stepHtml = (st, i) => {
      const req = st.cond.length ? '<div class="muted">前提：' + esc(st.cond.join('；')) + '</div>' : '';
      if (st.t === 'ask') {
        return '<li><b>' + (i + 1) + '. </b>问他「<code>' + esc(st.k) + '</code>」' + req +
          (st.ans.length ? '<div>「' + esc(oneLine(st.ans[0])) + '」' + (st.ans.length > 1 ? ' <span class="muted">（也可能说：' + st.ans.slice(1, 3).map((x) => '「' + esc(oneLine(x)) + '」').join('、') + '）</span>' : '') + '</div>' : '') +
          (st.give.length ? '<div>教给你：' + st.give.map((x) => '<span class="tag">' + esc(x) + '</span>').join(' ') + '</div>' : '') +
          (st.items.length ? '<div>给：' + st.items.map((x) => itemLink(p, x, (data.items[x] || {}).name || '')).join('、') + '</div>' : '') + '</li>';
      }
      let obj = '';
      if (st.ob) obj = data.items[st.ob] ? itemLink(p, st.ob) : '<code>' + esc(st.ob.split('/').pop()) + '</code>';
      else {
        const hit = (st.cond || []).map((c) => (/^([a-z_]+)_times$/.exec(c) || [])[1]).find(Boolean);
        obj = hit ? '<span class="muted">按交过几次算（<code>' + esc(hit) + '</code>）</span>' : '<span class="muted">按源码条件交物或完成动作</span>';
      }
      return '<li><b>' + (i + 1) + '. </b>' + (st.t === 'give' ? '给他 ' + obj : '按源码动作 <code>' + esc(st.fn || '') + '</code>') + req +
        (st.say ? '<div>「' + esc(oneLine(st.say)) + '」</div>' : '') +
        (st.hint ? '<div class="muted">最后补一句：「' + esc(oneLine(st.hint)) + '」</div>' : '') +
        (st.gifts.length ? '<div>给你：' + st.gifts.map((g) => (data.items[g] ? itemLink(p, g) : (data.skills[g] ? skillLink(p, g) : '<code>' + esc(g) + '</code>'))).join('、') + '</div>' : '') +
        (st.learn.length ? '<div>教你：' + st.learn.map((x) => '<span class="tag">' + esc(x) + '</span>').join(' ') + '</div>' : '') +
        (st.marks.length ? '<div>记下：' + st.marks.map((k) => markSet.has(k) ? '<a href="marks.html#' + markAnchor(k) + '"><code>' + esc(k) + '</code></a>' : '<code>' + esc(k) + '</code>').join('、') + '</div>' : '') + '</li>';
    };
    const byFam = {};
    const items = storyNpcs.map(([f, n]) => {
      const fn = n.fam && n.fam.n;
      if (fn) (byFam[fn] = byFam[fn] || []).push([f, n]);
      return [f, n, stepsOf(n, f)];
    }).sort((a, b) => (b[1].story || []).length - (a[1].story || []).length);
    const navRows = Object.keys(byFam).sort((a, b) => byFam[b].length - byFam[a].length).map((fn) =>
      '<tr><td>' + famLink(p, fn, fn) + '</td><td class="n">' + byFam[fn].length + '</td><td>' + byFam[fn].map(([f, n]) => '<a href="#' + lineAnchor(f) + '">' + esc(n.name) + '</a>').join('、') + '</td></tr>').join('');
    const sections = items.map(([f, n, steps]) => {
      const at = (n.at || []).filter(Boolean).slice(0, 3);
      const meta = [n.title, n.fam && n.fam.n, n.gender].filter(Boolean).join(' · ');
      return '<h2 id="' + lineAnchor(f) + '">' + esc(n.name) + (n.nick ? ' <span class="muted">' + esc(n.nick) + '</span>' : '') + '</h2>' +
        '<p class="muted">' + esc(meta) + (at.length ? ' · 在 ' + at.map((r) => roomLink(p, r)).join('、') : '') + ' · ' + npcLink(p, f, '人物页') + ' · ' + inter(p, 'line/' + encodeURIComponent(f), '交互版剧情线') + '</p>' +
        (steps.length ? '<ol class="plainlist">' + steps.map(stepHtml).join('') + '</ol>' : '<p class="muted">没有问话或动作。</p>');
    }).join('');
    const body = '<h1>人物剧情线</h1><p class="lead">' + storyNpcs.length + ' 个带交物/动作剧情的 NPC，按门派和问话/动作顺序串成一条线；另有 ' + qaOnly.length + ' 个只有问话、没有动作的人。</p>' +
      '<div class="chips"><a class="tag" href="index.html">回全书目录</a><a class="tag" href="marks.html">暗线记号（' + markKeys.length + '）→</a><a class="tag" href="quests.html">任务与随机任务 →</a></div>' +
      '<h2>按门派看</h2>' + (navRows ? table(['门派', '有剧情的人', '是谁'], navRows) : '<p class="muted">没有按门派分组。</p>') +
      '<p class="muted">顺序依据源码中的记号次序、问话和交物分类整理，并非游戏内任务日志；同一条线可能有分支。</p>' + sections +
      '<h2>只有问话、没有动作的人（' + qaOnly.length + ' 位）</h2><p class="muted">这些 NPC 只回答问题和提供线索，后续动作由其他 NPC 完成；完整名单见' + inter(p, 'line?f=gap', '交互版剧情缺口页') + '。</p>' +
      '<h2>相关页面</h2><p class="linklist">' + inter(p, 'line', '交互版剧情线索引') + ' ' + inter(p, 'net', '线索关系网') + ' ' + guideLink(p, 'fams-learn', '门派与拜师') + '</p>';
    writePage('lines.html', { title: '人物剧情线', desc: '书剑江湖剧情线全书：' + storyNpcs.length + ' 个带剧情动作的 NPC，问话、交物、条件和奖励逐条列出。', crumbs: [{ name: '人物剧情线' }], body });
    addDoc('人物剧情线 · 全书', '剧情', p, body);
    for (const [f, n, steps] of items) {
      const text = [n.name, n.title, n.fam && n.fam.n, ...steps.map((st) => st.t === 'ask' ? '问 ' + st.k + ' ' + st.ans.join(' ') + ' ' + st.give.join(' ') + ' ' + st.items.join(' ') : [st.ob, st.say, st.hint, st.gifts.join(' '), st.learn.join(' '), st.marks.join(' '), st.cond.join(' ')].join(' '))].join(' ');
      addDoc(n.name + ' · 剧情线', '剧情', p + '#' + lineAnchor(f), text);
    }
    // 额外：剧情线段落按人名提供列表条目
    index.push({ n: '人物剧情线', k: '剧情', p, d: storyNpcs.length + ' 个带剧情的 NPC，按门派和先后顺序列出' });

    // 暗线记号
    const pm = 'story/marks.html';
    const who = (f) => {
      if (data.npcs[f]) return npcLink(pm, f);
      if (data.rooms[f]) return roomLink(pm, f);
      if (data.items[f]) return itemLink(pm, f);
      return '<code>' + esc(f) + '</code>';
    };
    const sortedMarks = markKeys.filter((k) => ((data.markSrc || {})[k] || []).length || ((data.markUse || {})[k] || []).length)
      .sort((a, b) => (((data.markUse || {})[b] || []).length + ((data.markSrc || {})[b] || []).length) - (((data.markUse || {})[a] || []).length + ((data.markSrc || {})[a] || []).length));
    const markRows = sortedMarks.map((k) => {
      const set = (data.markSrc || {})[k] || [], use = (data.markUse || {})[k] || [];
      return '<tr id="' + markAnchor(k) + '"><td><code>' + esc(k) + '</code>' + (!use.length ? ' <span class="pill">没人看</span>' : !set.length ? ' <span class="pill">没人写</span>' : '') + '</td>' +
        '<td>' + (set.length ? set.slice(0, 4).map(who).join('、') + (set.length > 4 ? ' 等 ' + set.length + ' 处' : '') : '<span class="muted">没人写</span>') + '</td>' +
        '<td>' + (use.length ? use.slice(0, 4).map(who).join('、') + (use.length > 4 ? ' 等 ' + use.length + ' 处' : '') : '<span class="muted">没人看</span>') + '</td></tr>';
    }).join('');
    const bodyM = '<h1>暗线记号</h1><p class="lead">游戏里用「记号」记剧情进度：一个人在问话或交物时打上记号，另一个人看到它才肯往下讲。共 ' + sortedMarks.length + ' 个记号，其中 ' + markBoth.length + ' 个既有人打上、也有人要看。</p>' +
      '<div class="chips"><a class="tag" href="index.html">回全书目录</a><a class="tag" href="lines.html">人物剧情线 →</a><a class="tag" href="' + rel(pm, '?g=' + gameId + '#/net') + '">交互版线索关系网 →</a></div>' +
      '<div class="note">记号只在当次登录里有效（重启就清），所以这里列出的是源码里谁写、谁看，不等于一次通关的固定顺序。</div>' +
      table(['记号', '谁打上', '谁要看'], markRows) +
      '<p class="muted">也有只在计数或系统逻辑里用、不涉及 NPC 的记号；上面一并列出，点记号名可以直接在表格定位。</p>';
    writePage('marks.html', { title: '暗线记号', desc: '书剑江湖剧情暗线：' + sortedMarks.length + ' 个记号，谁打上、谁要看。', crumbs: [{ name: '暗线记号' }], body: bodyM });
    addDoc('暗线记号 · 全书', '剧情', pm, sortedMarks.map((k) => k + ' ' + ((data.markSrc || {})[k] || []).join(' ') + ' ' + ((data.markUse || {})[k] || []).join(' ')).join(' ').slice(0, 20000));
    index.push({ n: '暗线记号', k: '剧情', p: pm, d: sortedMarks.length + ' 个剧情记号，谁打上、谁要看' });
  }

  // ---------- 全书目录 ----------
  {
    const p = 'story/index.html';
    const cards = [
      ['quests.html', '任务与随机任务', rquest.length + ' 类随机任务 · ' + ((Q.families || []).length) + ' 个师门任务入口 · 奖励池'],
      ['events.html', '限时活动与世界奇遇', events.length + ' 条时段活动 · ' + mEvents.length + ' 处世界奇遇 · 整点挑战、飞贼与清理'],
      ['legends.html', '奇遇传说故事', mStories.length + ' 段源码里的奇遇传说，含对白和奖励'],
      ['lines.html', '人物剧情线', storyNpcs.length + ' 个带剧情的 NPC，按门派和前后顺序列出'],
      ['marks.html', '暗线记号', markKeys.length + ' 个记号，谁打上、谁要看'],
    ];
    const body = '<h1>任务、奇遇与剧情线全书</h1><p class="lead">把书剑江湖源码里的任务、活动、奇遇、传说故事、人物剧情线和暗线记号整理成一套可连续阅读的静态章节。</p>' +
      '<div class="cards">' + cards.map(([h, t, d]) => '<a class="card" href="' + h + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>' +
      '<h2>逐项统计</h2><div class="tw"><table class="kv">' +
      '<tr><th>随机任务类型</th><td>' + rquest.length + ' 类</td></tr>' +
      '<tr><th>师门任务入口</th><td>' + ((Q.families || []).length) + ' 个门派</td></tr>' +
      '<tr><th>按时间活动</th><td>' + events.length + ' 条</td></tr>' +
      '<tr><th>世界奇遇</th><td>' + mEvents.length + ' 处</td></tr>' +
      '<tr><th>奇遇传说故事</th><td>' + mStories.length + ' 段</td></tr>' +
      '<tr><th>有剧情的人</th><td>' + storyNpcs.length + ' 位（另有 ' + qaOnly.length + ' 位只有问话）</td></tr>' +
      '<tr><th>剧情记号</th><td>' + markKeys.length + ' 个（' + markBoth.length + ' 个有来有回）</td></tr>' +
      '</table></div>' +
      '<h2>交互版对应入口</h2><p class="linklist">' + inter(p, 'quest', '任务') + ' ' + inter(p, 'questmap', '任务地图') + ' ' + inter(p, 'events', '活动') + ' ' + inter(p, 'myth', '奇遇与传说') + ' ' + inter(p, 'line', '人物剧情线') + ' ' + inter(p, 'net', '线索关系网') + ' ' + inter(p, 'labels', '记号') + '</p>' +
      '<h2>相关攻略与专题</h2><p class="linklist">' + guideLink(p, 'quest', '任务与师门任务') + ' ' + guideLink(p, 'myth', '奇遇与传说') + ' ' + guideLink(p, 'tulong', '屠龙刀与倚天剑') + ' ' + guideLink(p, 'fuben', '副本') + ' ' + topicLink(p, 'renwu', '任务与奇遇专题') + ' ' + '<a href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录</a></p>';
    writePage('index.html', { title: '任务与剧情书', desc: '书剑江湖任务、奇遇与剧情线全书目录：随机任务、师门任务、限时活动、奇遇传说、人物剧情线和暗线记号。', crumbs: [{ name: '目录' }], body });
    addDoc('任务、奇遇与剧情线全书 · 目录', '任务', p, body);
    index.unshift({ n: '任务与剧情书', k: '任务', p, d: '任务、活动、奇遇、人物剧情线与暗线记号全书' });
  }

  return { urls, docs, index };
}
