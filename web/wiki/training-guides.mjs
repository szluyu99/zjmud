// 静态武学修炼与门派进阶全书：按门派把收徒师父、各代能教到的等级、秘籍补级、
// 绝招解锁和师门任务串成学习路线；另附基本功与内功对照。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, layout, KIND } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function writeTrainingGuides(data, gameId, out) {
  const { maps, famKeys } = buildMaps(data);
  const made = data.made || '';
  const dir = path.join(out, 'wiki', 'training');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [], docs = [], index = [];
  const addDoc = (n, k, p, x) => { x = cut(strip(x), 4500); if (n && x) docs.push({ n, k, p, x }); };
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const link = (from, kind, key, text) => {
    const block = kind === 'skill' ? data.skills : kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : kind === 'fam' ? data.fams : null;
    const kk = kind === 'fam' ? 'fam' : kind;
    if (!block || !block[key] || !maps[kk] || !maps[kk][key]) return esc(text || (block && block[key] && (block[key].name || block[key].s || block[key].n)) || key);
    return '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kk].dir + '/' + maps[kk][key] + '.html') + '">' + esc(text || block[key].name || block[key].s || block[key].n || key) + '</a>';
  };
  const skillLink = (from, id, text) => link(from, 'skill', id, text || ((data.skills[id] || {}).name || id));
  const npcLink = (from, f, text) => link(from, 'npc', f, text || ((data.npcs[f] || {}).name || f));
  const itemLink = (from, f, text) => link(from, 'item', f, text || ((data.items[f] || {}).name || f));
  const roomLink = (from, f, text) => link(from, 'room', f, text || ((data.rooms[f] || {}).s || f));
  const pfmLink = (from, key, text) => maps.pfm && maps.pfm[key]
    ? '<a href="' + rel(from, 'p/' + gameId + '/pfm/' + maps.pfm[key] + '.html') + '">' + esc(text || key) + '</a>' : esc(text || key);
  const guideLink = (from, slug, text) => '<a href="' + rel(from, 'guide/' + slug + '.html') + '">' + esc(text) + '</a>';
  const topicLink = (from, slug, text) => '<a href="' + rel(from, 'topic/' + slug + '.html') + '">' + esc(text) + '</a>';
  const inter = (from, hash, text) => '<a href="' + rel(from, '?g=' + gameId + '#/' + hash) + '">' + esc(text) + '</a>';
  const table = (heads, rows, cls) => rows ? '<div class="tw"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
  const writePage = (name, { title, desc, crumbs, body, jsonLd }) => {
    const p = 'training/' + name;
    const ld = jsonLd || { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title, desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '武学修炼全书', to: 'training/index.html' }, ...crumbs],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    return p;
  };

  const skills = data.skills || {};
  const items = data.items || {};
  const npcs = data.npcs || {};
  // 秘籍按武功归组
  const booksBySkill = new Map();
  for (const [f, i] of Object.entries(items)) if (i.book && i.book.s) {
    if (!booksBySkill.has(i.book.s)) booksBySkill.set(i.book.s, []);
    booksBySkill.get(i.book.s).push({ f, i, book: i.book });
  }
  for (const arr of booksBySkill.values()) arr.sort((a, b) => ((a.book.min || 0) - (b.book.min || 0)) || String(a.i.name).localeCompare(String(b.i.name), 'zh'));
  const BOOK_SKILLS = booksBySkill;

  const summary = [];
  for (const fam of famKeys) {
    const p = 'training/' + maps.fam[fam] + '.html';
    const memberSet = new Set((data.fams[fam] || []).filter((x) => npcs[x]));
    for (const [f, n] of Object.entries(npcs)) if (n && !n.randFam && n.fam && n.fam.n === fam) memberSet.add(f);
    const memberKeys = [...memberSet].sort((a, b) => ((npcs[a].exp || 0) - (npcs[b].exp || 0)) || String(npcs[a].name).localeCompare(String(npcs[b].name), 'zh'));
    const teachers = memberKeys.filter((f) => npcs[f].teach).map((f) => [f, npcs[f]]);
    const learnerOnly = memberKeys.filter((f) => (npcs[f].learnSk || []).length && !npcs[f].teach).map((f) => [f, npcs[f]]);

    // 师父能教的技能（从 skills.teach 反查）
    const teacherSkills = new Map();
    const famSkills = new Map();
    const ensure = (sid) => {
      let it = famSkills.get(sid);
      if (!it) { it = { sid, s: skills[sid], teachBy: [], learnBy: [], teachMap: new Map(), learnMap: new Map() }; famSkills.set(sid, it); }
      return it;
    };
    for (const [sid, s] of Object.entries(skills)) {
      for (const [f, lv] of (s.teach || [])) {
        if (!memberSet.has(f)) continue;
        const it = ensure(sid);
        it.teachBy.push([f, lv]);
        it.teachMap.set(f, Math.max(it.teachMap.get(f) || 0, lv));
        if (!teacherSkills.has(f)) teacherSkills.set(f, []);
        teacherSkills.get(f).push([sid, lv]);
      }
      for (const [f, lv] of (s.learn || [])) {
        if (!memberSet.has(f)) continue;
        const it = ensure(sid);
        it.learnBy.push([f, lv]);
        it.learnMap.set(f, Math.max(it.learnMap.get(f) || 0, lv));
      }
    }
    // NPC 有的 learnSk 可能没写进 skills.learn，也计入“不收徒也能请教”
    for (const [f, n] of Object.entries(npcs)) {
      if (!memberSet.has(f)) continue;
      for (const sid of (n.learnSk || [])) {
        if (!skills[sid]) continue;
        const it = ensure(sid);
        if (!it.learnMap.has(f)) it.learnMap.set(f, 0);
        if (!it.learnBy.some(([g]) => g === f)) it.learnBy.push([f, 0]);
      }
    }
    for (const it of famSkills.values()) {
      it.teachBy.sort((a, b) => b[1] - a[1]);
      it.learnBy.sort((a, b) => b[1] - a[1]);
      it.maxTeach = it.teachBy.length ? it.teachBy[0][1] : 0;
      it.maxLearn = it.learnBy.length ? it.learnBy[0][1] : 0;
      it.books = BOOK_SKILLS.get(it.sid) || [];
      it.pfms = (it.s.pfm || []).map((pf, j) => ({ ...pf, j, key: pf.key || it.sid + '/' + (pf.id || ('p' + j)) })).filter((pf) => pf.name);
    }
    const famSkillList = [...famSkills.values()].sort((a, b) => (Math.max(b.maxTeach, b.maxLearn) - Math.max(a.maxTeach, a.maxLearn)) || String(a.s.name).localeCompare(String(b.s.name), 'zh'));

    // 阶段：按辈分合并，再按这一代能教到的最高等级从低到高排（和交互版一致）
    const stageMap = new Map();
    for (const [f, n] of teachers) {
      const g = n.fam && n.fam.g != null ? n.fam.g : null;
      const key = g == null ? 'none' : String(g);
      if (!stageMap.has(key)) stageMap.set(key, { g, t: [], sk: new Map(), reqs: new Set(), rooms: new Set() });
      const e = stageMap.get(key);
      e.t.push([f, n]);
      for (const r of ((n.rc && n.rc.req) || [])) if (r && r.t) e.reqs.add(r.t);
      const at = (n.at || [])[0];
      if (at && data.rooms[at]) e.rooms.add(at);
      for (const [sid, lv] of (teacherSkills.get(f) || [])) e.sk.set(sid, Math.max(e.sk.get(sid) || 0, lv));
    }
    const stages = [...stageMap.values()].map((e) => ({ ...e, top: Math.max(0, ...e.sk.values()) }))
      .sort((a, b) => (a.top - b.top) || ((b.g || 0) - (a.g || 0)));
    const stageRows = stages.map((e, i) => {
      const skillBits = [...e.sk.entries()].sort((a, b) => b[1] - a[1] || String(skills[a[0]].name).localeCompare(String(skills[b[0]].name), 'zh'))
        .slice(0, 10).map(([sid, lv]) => skillLink(p, sid, skills[sid].name || sid) + ' <span class="muted">' + lv + '</span>').join('、') + (e.sk.size > 10 ? ' 等 ' + e.sk.size + ' 门' : '');
      const reps = e.t.slice(0, 6).map(([f]) => npcLink(p, f)).join('、') + (e.t.length > 6 ? ' 等 ' + e.t.length + ' 位' : '');
      const locs = [...e.rooms].slice(0, 3).map((r) => roomLink(p, r)).join('、') || '—';
      const reqs = [...e.reqs];
      return '<tr><td class="n">' + (i + 1) + '</td><td>' + (e.g == null ? '未标辈分' : '第 ' + e.g + ' 代') + '<br><span class="muted">' + e.t.length + ' 位师父</span></td>' +
        '<td>' + reps + '</td><td>' + locs + '</td><td class="n">' + e.top + '</td><td>' + skillBits + '</td>' +
        '<td>' + (reqs.length ? reqs.slice(0, 3).map(esc).join('；') + (reqs.length > 3 ? ' 等 ' + reqs.length + ' 条' : '') : '—') + '</td></tr>';
    }).join('');

    const skillRows = famSkillList.map((it) => {
      const en = (it.s.enable || []).map((x) => (skills[x] || {}).name || x).join('、') || '—';
      const maxLv = Math.max(it.maxTeach, it.maxLearn);
      const topWho = it.teachBy.length ? it.teachBy.slice(0, 3).map(([f, lv]) => npcLink(p, f) + ' ' + lv).join('、') + (it.teachBy.length > 3 ? ' 等' : '')
        : it.learnBy.slice(0, 3).map(([f, lv]) => npcLink(p, f) + (lv ? ' ' + lv : '')).join('、') + (it.learnBy.length > 3 ? ' 等' : '');
      const via = it.teachBy.length ? '师父教学' : '不收徒请教';
      const books = it.books.slice(0, 2).map((b) => itemLink(p, b.f, b.i.name) + ' <span class="muted">' + b.book.min + '–' + b.book.max + '</span>').join('、') + (it.books.length > 2 ? ' 等 ' + it.books.length + ' 本' : '');
      const pfms = it.pfms.map((pf) => pfmLink(p, pf.key, pf.name)).join('、');
      return '<tr><td>' + skillLink(p, it.sid, it.s.name) + '<br><span class="muted"><code>' + esc(it.sid) + '</code></span></td><td>' + esc(en) + '</td><td class="n">' + (maxLv || '—') + '</td>' +
        '<td>' + via + (it.teachBy.length ? ' · ' + it.teachBy.length + ' 位' : '') + (it.learnBy.length ? ' · 请教 ' + it.learnBy.length + ' 位' : '') + '</td>' +
        '<td>' + (topWho || '—') + '</td><td>' + (books || '—') + '</td><td>' + (pfms || '—') + '</td></tr>';
    }).join('');

    const bookRows = [];
    const seenBook = new Set();
    for (const it of famSkillList) for (const b of it.books) {
      if (seenBook.has(b.f)) continue; seenBook.add(b.f);
      const src = [];
      if ((b.i.sold || []).length) src.push('卖：' + b.i.sold.slice(0, 2).map((x) => npcLink(p, x)).join('、') + (b.i.sold.length > 2 ? ' 等' : ''));
      if ((b.i.found || []).length) src.push('地上：' + b.i.found.slice(0, 2).map((x) => roomLink(p, x)).join('、') + (b.i.found.length > 2 ? ' 等' : ''));
      if (b.i.askGive) src.push('问话给');
      if (b.i.storyGive) src.push('剧情给');
      if (b.i.quest) src.push(b.i.questRare ? '师门稀有奖励' : '师门奖励');
      bookRows.push('<tr><td>' + itemLink(p, b.f) + '</td><td>' + skillLink(p, it.sid, it.s.name) + '</td><td class="n">' + b.book.min + '–' + b.book.max + '</td>' +
        '<td class="n">' + (b.book.exp ? Number(b.book.exp).toLocaleString('en-US') : '—') + '</td><td class="n">' + (b.book.jing != null ? b.book.jing : '—') + '</td><td>' + (src.join('；') || '—') + '</td></tr>');
    }
    const pfmRows = [];
    for (const it of famSkillList) for (const pf of it.pfms) {
      pfmRows.push('<tr><td>' + skillLink(p, it.sid, it.s.name) + '</td><td>' + pfmLink(p, pf.key, pf.name) + '</td><td>' + esc(pf.k || '—') + '</td><td>' + esc((pf.req || []).join('；') || '—') + '</td><td class="n">' + (pf.neili != null ? pf.neili : '—') + '</td></tr>');
    }
    const reqList = teachers.length ? [...new Set(teachers.flatMap(([, n]) => ((n.rc && n.rc.req) || []).map((r) => r.t).filter(Boolean)))] : [];
    const firstAt = membersFirstRoom(teachers, npcs);

    const lead = cut(fam + ' 武学修炼路线：' + teachers.length + ' 位收徒师父、' + stages.length + ' 个辈分阶段、' + famSkillList.length + ' 门本门武功' +
      (bookRows.length ? '、' + bookRows.length + ' 本可补级秘籍' : '') + '、' + pfmRows.length + ' 个绝招。', 160);
    const body = '<h1>' + esc(fam) + ' · 武学修炼路线</h1><p class="lead">' + esc(lead) + '</p>' +
      '<div class="chips"><a class="tag" href="index.html">武学修炼全书目录</a><a class="tag" href="../fam/' + maps.fam[fam] + '.html">' + esc(fam) + ' 门派专题 →</a><a class="tag" href="../p/' + gameId + '/fam/' + maps.fam[fam] + '.html">门派实体页 →</a></div>' +
      '<div class="tw"><table class="kv">' +
      '<tr><th>收徒师父</th><td>' + (teachers.length ? teachers.length + ' 位' : '源码里没有登记收徒师父') + (learnerOnly.length ? '；另有 ' + learnerOnly.length + ' 位不收徒也能请教' : '') + '</td></tr>' +
      '<tr><th>入门条件</th><td>' + (reqList.length ? reqList.slice(0, 4).map(esc).join('；') + (reqList.length > 4 ? ' 等 ' + reqList.length + ' 条' : '') : '没有额外条件记录') + '</td></tr>' +
      '<tr><th>本门武功</th><td>' + famSkillList.length + ' 门</td></tr>' +
      '<tr><th>绝招</th><td>' + pfmRows.length + ' 个</td></tr>' +
      '<tr><th>怎么拜入</th><td>' + guideLink(p, 'fams-learn', '门派与拜师') + ' · ' + guideLink(p, 'train', '修炼') + '</td></tr>' +
      '</table></div>' +

      '<h2>按辈分的修炼阶段（从低到高）</h2>' +
      (stages.length ? '<p class="muted">同一辈分的师父合并计算：先看这一代能教到的最高等级，从低到高排；低阶段打基础，高阶段补上限。点师父看他的拜师条件和位置。</p>' +
        table(['阶段', '辈分', '代表师父', '常在', '最高等级', '能教到的主要武功（等级）', '拜师条件'], stageRows)
        : '<p class="muted">本门没有能收徒的师父，无法从数据里排出正常拜师路线；可以看下面的武功与绝招，或到' + guideLink(p, 'fams-learn', '门派与拜师') + '查其他入门方式。</p>') +
      (learnerOnly.length ? '<h3>不收徒也能请教的人（' + learnerOnly.length + ' 位）</h3>' +
        table(['人物', '位置', '可请教'], learnerOnly.map(([f, n]) => '<tr><td>' + npcLink(p, f) + (n.title ? '<br><span class="muted">' + esc(n.title) + '</span>' : '') + '</td><td>' + ((n.at || [])[0] && data.rooms[n.at[0]] ? roomLink(p, n.at[0]) : '—') + '</td><td>' + (n.learnSk || []).map((x) => skillLink(p, x)).join('、') + '</td></tr>').join('')) : '') +

      '<h2>本门武功与获取（' + famSkillList.length + ' 门）</h2>' +
      (skillRows ? table(['武功', '可激发为', '最高等级', '来源', '谁教到最高', '秘籍（可读等级）', '绝招'], skillRows) : '<p class="muted">资料里没有门中人物教武功的记录。</p>') +

      '<h2>哪本书能补等级（' + bookRows.length + ' 本）</h2>' +
      (bookRows.length ? table(['秘籍', '对应武功', '可读等级', '经验', '精神', '获取来源'], bookRows.join('')) + '<p class="muted">完整读书门槛、随机子剑法和 18:00 清理见' + guideLink(p, 'books', '秘籍与读书') + '与<a href="' + rel(p, 'item/books.html') + '">秘籍读书表</a>。</p>'
        : '<p class="muted">本门武功在本版资料里没有对应秘籍，只能靠师父或任务提升。全部秘籍见<a href="' + rel(p, 'item/books.html') + '">秘籍读书表</a>。</p>') +

      '<h2>绝招解锁（' + pfmRows.length + ' 个）</h2>' +
      (pfmRows.length ? table(['武功', '绝招', '使用方式', '条件', '内力'], pfmRows.join('')) + '<p class="muted">perform/exert 的读法和通用条件见' + guideLink(p, 'pfms', '绝招总览') + '。</p>'
        : '<p class="muted">本门武功没有抽出绝招。</p>') +

      '<h2>修炼与门派资源</h2><p class="linklist">' + guideLink(p, 'fams-learn', '门派与拜师') + ' ' + guideLink(p, 'train', '修炼') + ' ' + guideLink(p, 'books', '秘籍与读书') + ' ' + guideLink(p, 'pfms', '绝招总览') + ' ' + guideLink(p, 'quest', '任务与师门任务') + ' ' +
      '<a href="' + rel(p, 'story/quests.html') + '">任务全书</a> ' + '<a href="' + rel(p, 'fam/' + maps.fam[fam] + '.html') + '">' + esc(fam) + ' 门派专题</a> ' +
      inter(p, 'fam/' + encodeURIComponent(fam), '交互版门派页') + ' ' + inter(p, 'tree/' + encodeURIComponent(fam), '师承图') + ' ' + inter(p, 'choose', '选门派对比') + '</p>';
    const desc = cut(fam + ' 武学修炼路线：收徒师父、各辈分能教到的武功等级、秘籍补级与绝招解锁。', 150);
    writePage(maps.fam[fam] + '.html', { title: fam + ' · 武学修炼路线', desc, crumbs: [{ name: fam + ' 修炼路线' }], body });
    summary.push({ fam, slug: maps.fam[fam], teachers: teachers.length, stages: stages.length, skills: famSkillList.length, books: bookRows.length, pfms: pfmRows.length });
    addDoc(fam + ' · 武学修炼路线', '修炼', p, body);
    addDoc(fam + ' · 秘籍与绝招', '修炼', p + '#books-pfms', stampRows(fam, famSkillList, bookRows, pfmRows));
    index.push({ n: fam + ' · 武学修炼路线', k: '修炼', p, d: teachers.length + ' 位师父 · ' + stages.length + ' 个阶段 · ' + famSkillList.length + ' 门武功 · ' + bookRows.length + ' 本秘籍' });
  }

  // ---------- 基本功与内功对照 ----------
  {
    const p = 'training/basics.html';
    const allSkills = Object.entries(skills);
    const basics = allSkills.filter(([, s]) => /^基本/.test(s.name || '')).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'zh'));
    const forces = allSkills.filter(([, s]) => !/^基本/.test(s.name || '') && (s.enable || []).includes('force')).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name), 'zh'));
    const rowOf = ([sid, s]) => {
      const teach = (s.teach || []).slice().sort((a, b) => b[1] - a[1]);
      const maxT = teach.length ? teach[0][1] : 0;
      const who = teach.slice(0, 3).map(([f, lv]) => npcLink(p, f) + ' ' + lv).join('、') + (teach.length > 3 ? ' 等 ' + teach.length + ' 位' : '');
      const books = (BOOK_SKILLS.get(sid) || []).map((b) => itemLink(p, b.f, b.i.name) + ' <span class="muted">' + b.book.min + '–' + b.book.max + '</span>').join('、');
      return '<tr><td>' + skillLink(p, sid, s.name) + '</td><td>' + esc((s.enable || []).map((x) => (skills[x] || {}).name || x).join('、') || '—') + '</td><td class="n">' + (maxT || '—') + '</td><td>' + (who || '—') + '</td><td>' + (books || '—') + '</td></tr>';
    };
    const body = '<h1>基本功与内功对照</h1><p class="lead">' + basics.length + ' 门基本功和 ' + forces.length + ' 门内功：谁能教到几级、哪本书补到哪一级。</p>' +
      '<div class="chips"><a class="tag" href="index.html">武学修炼全书目录</a><a class="tag" href="../item/books.html">全部秘籍读书表 →</a><a class="tag" href="../guide/train.html">修炼攻略 →</a></div>' +
      '<h2>基本功（' + basics.length + ' 门）</h2>' + table(['武功', '可激发为', '师父最高', '谁教到最高', '秘籍（可读等级）'], basics.map(rowOf).join('')) +
      '<h2>内功（' + forces.length + ' 门）</h2>' + table(['内功', '可激发为', '师父最高', '谁教到最高', '秘籍（可读等级）'], forces.map(rowOf).join('')) +
      '<p class="muted">打坐、请教、读书和内力上限规则见' + guideLink(p, 'train', '修炼') + '、' + guideLink(p, 'books', '秘籍与读书') + '与' + inter(p, 'neili', '内功与内力上限') + '。</p>';
    writePage('basics.html', { title: '基本功与内功对照', desc: '书剑江湖基本功与内功对照：' + basics.length + ' 门基本功、' + forces.length + ' 门内功的师父最高等级与秘籍。', crumbs: [{ name: '基本功与内功对照' }], body });
    addDoc('基本功与内功对照 · 武学修炼全书', '修炼', p, body);
    index.push({ n: '基本功与内功对照', k: '修炼', p, d: basics.length + ' 门基本功 · ' + forces.length + ' 门内功的师父与秘籍' });
  }

  // ---------- 全书目录 ----------
  {
    const p = 'training/index.html';
    const rows = summary.map((x) => '<tr><td><a href="' + x.slug + '.html"><b>' + esc(x.fam) + '</b></a></td><td class="n">' + x.teachers + '</td><td class="n">' + x.stages + '</td><td class="n">' + x.skills + '</td><td class="n">' + (x.books || '—') + '</td><td class="n">' + (x.pfms || '—') + '</td>' +
      '<td><a href="../fam/' + x.slug + '.html">门派专题</a></td></tr>').join('');
    const body = '<h1>武学修炼与门派进阶全书</h1><p class="lead">按 ' + famKeys.length + ' 个门派整理收徒师父、辈分阶段、能教到的武功等级、秘籍补级和绝招解锁，方便从入门一路照着练。</p>' +
      '<div class="cards">' +
      '<a class="card" href="basics.html"><b>基本功与内功对照</b><span>基本功和内功的师父最高等级、秘籍可读范围</span></a>' +
      '<a class="card" href="' + rel(p, 'item/books.html') + '"><b>全部秘籍读书表</b><span>154 本秘籍的对应武功、等级与来源</span></a>' +
      '<a class="card" href="' + rel(p, 'fam/index.html') + '"><b>门派专题</b><span>收徒条件、本门武功、竞技场与剧情</span></a>' +
      '<a class="card" href="' + rel(p, 'guide/train.html') + '"><b>修炼攻略</b><span>请教、打坐、读书与内力上限规则</span></a>' +
      '</div>' +
      '<h2>按门派选路线</h2>' + table(['门派', '收徒师父', '阶段', '本门武功', '秘籍', '绝招', '相关'], rows) +
      '<h2>相关页面</h2><p class="linklist">' + guideLink(p, 'fams-learn', '门派与拜师') + ' ' + guideLink(p, 'train', '修炼') + ' ' + guideLink(p, 'books', '秘籍与读书') + ' ' + guideLink(p, 'pfms', '绝招总览') + ' ' + guideLink(p, 'skill-acquire', '62 门武功获取方式核对') + ' ' + topicLink(p, 'wuxue', '武学与绝招专题') + ' ' +
      '<a href="' + rel(p, 'p/' + gameId + '/list/skills.html') + '">全部武功列表</a> ' + '<a href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录</a> ' + inter(p, 'choose', '交互版选门派对比') + '</p>';
    writePage('index.html', { title: '武学修炼与门派进阶全书', desc: '书剑江湖武学修炼与门派进阶全书：' + famKeys.length + ' 个门派的师父阶段、武功等级、秘籍补级与绝招解锁。', crumbs: [{ name: '目录' }], body });
    addDoc('武学修炼与门派进阶全书 · 目录', '修炼', p, body);
    index.unshift({ n: '武学修炼与门派进阶全书', k: '修炼', p, d: famKeys.length + ' 个门派的师父阶段、武功等级、秘籍补级与绝招解锁' });
  }

  return { urls, docs, index, families: summary.length };
}

function stampRows(fam, famSkillList, bookRows, pfmRows) {
  return [fam + ' 秘籍与绝招',
    '本门武功：' + famSkillList.map((it) => it.s.name).join('、'),
    '可补级秘籍与绝招解锁：' + bookRows.map((h) => strip(h)).join(' '),
    '绝招：' + pfmRows.map((h) => strip(h)).join(' ')].join(' ');
}

function membersFirstRoom(teachers, npcs) {
  for (const [, n] of teachers) { const at = (n.at || [])[0]; if (at) return at; }
  return '';
}
