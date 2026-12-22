// 静态门派专题页：把门派人物、拜师条件、本门武功、师父位置、门派竞技、师门任务和剧情人物
// 汇总成一页，作为门派实体页与攻略之间的枢纽。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, layout, KIND } from './static-shell.mjs';
import { buildMaps } from './static.mjs';
import { lineAnchor } from './story-book.mjs';

const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const FAM_NO_TEACHER_NOTE = {
  '青城派': '青城派 12 位成员（余沧海、方人智等）均有门派归属，但源码里没有任何 attempt_apprentice/recruit 收徒函数。',
  '武当': '这里只有陆菲青 1 人归到「武当」（与「武当派」不是同一个 create_family 名字），源码里没有收徒入口；正常武当派请见武当派专题。',
  '太极门': '只有石双英 1 人归到「太极门」，没有 attempt_apprentice，也没有收徒入口。',
  '日月神教': '14 位成员（东方不败、向问天等）没有收徒入口；其中 5 位的 attempt_apprentice 只写拒绝回话（如「我是患难之身，怎么能收徒呢」），其余成员没有收徒函数。',
  '日月神教第': '源码里 create_family 把门派名末尾多写了一个「第」（任盈盈 1 人），没有收徒入口。',
  '恒山派': '恒山派 11 位成员（定闲、定逸、仪琳等）没有 attempt_apprentice/recruit 收徒函数。',
  '衡山派': '衡山派 7 位成员（莫大、刘正风等）没有 attempt_apprentice/recruit 收徒函数。',
  '冥府地藏王殿前': '只有地藏王 3 个文件归属，属于死亡场景 NPC，没有收徒入口。',
  '嵩山派': '嵩山派 14 位成员（左冷禅等）没有 attempt_apprentice/recruit 收徒函数。',
  '泰山派': '泰山派 9 位成员（天门道人等）没有 attempt_apprentice/recruit 收徒函数。',
  '昆仑派': '只有万安寺的何太冲 1 人归到昆仑派，没有收徒入口。',
  '波斯明教总舵': '辉月使、流云使、妙风使等 4 位成员没有收徒入口；他们的 recognize_apprentice 只允许请教 sanscrit（梵文），其余武功一律拒绝。',
  '侠客岛': '侠客岛 13 位成员（弟子、使者等）没有 attempt_apprentice/recruit 收徒函数；上岛是剧情与石室 study wall 路线，见侠客岛攻略。',
  '大理段家': '大理段家 13 位成员（巴天石、范骅、本因等）没有 attempt_apprentice/recruit 收徒函数；段家可拜师的是段氏皇族。',
  '华山前辈': '只有风清扬 1 人归到「华山前辈」；他不收徒，可用 learn 请教剑法（见风清扬与独孤九剑攻略）。',
  '金钱帮': '只有上官银票 1 人，没有固定位置，也没有收徒入口。',
  '云龙门': '云龙门 3 位成员（陈近南、马超兴、玄贞道长）都继承 F_MASTER 但没有 attempt_apprentice 收徒函数；他们可加入天地会并请教部分武功，不能走正常拜师。',
  '动物保护协会': '只有商人 1 人归到「动物保护协会」，可 learn 请教 training/huisheng-jue，不收徒。',
};
const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const MM = (n) => String(n == null ? '' : n).padStart(2, '0');

export function writeFamilyGuides(data, gameId, out) {
  const { maps, famKeys, regSlugs } = buildMaps(data);
  const made = data.made || '';
  const dir = path.join(out, 'wiki', 'fam');
  fs.mkdirSync(dir, { recursive: true });
  const urls = [], docs = [], index = [];
  const addDoc = (n, k, p, x) => { x = cut(strip(x), 4000); if (n && x) docs.push({ n, k, p, x }); };
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const link = (from, kind, key, text) => {
    const block = kind === 'skill' ? data.skills : kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : null;
    if (!block || !block[key] || !maps[kind] || !maps[kind][key]) return esc(text || (block && block[key] && (block[key].name || block[key].s)) || key);
    return '<a href="' + rel(from, 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html') + '">' + esc(text || block[key].name || block[key].s || key) + '</a>';
  };
  const npcLink = (from, f, text) => link(from, 'npc', f, text || ((data.npcs[f] || {}).name || f));
  const itemLink = (from, f, text) => link(from, 'item', f, text || ((data.items[f] || {}).name || f));
  const roomLink = (from, f, text) => link(from, 'room', f, text || ((data.rooms[f] || {}).s || f));
  const skillLink = (from, f, text) => link(from, 'skill', f, text || ((data.skills[f] || {}).name || f));
  const regionLink = (from, rk, text) => regSlugs[rk] ? '<a href="' + rel(from, 'region/' + rk + '.html') + '">' + esc(text || ((data.regions[rk] || {}).name || rk)) + '</a>' : esc(text || rk);
  const guideLink = (from, slug, text) => '<a href="' + rel(from, 'guide/' + slug + '.html') + '">' + esc(text) + '</a>';
  const topicLink = (from, slug, text) => '<a href="' + rel(from, 'topic/' + slug + '.html') + '">' + esc(text) + '</a>';
  const inter = (from, hash, text) => '<a href="' + rel(from, '?g=' + gameId + '#/' + hash) + '">' + esc(text) + '</a>';
  const table = (heads, rows, cls) => rows ? '<div class="tw"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
  const roomOf = (f) => String(f || '').split('/')[2] || '';
  const regionName = (rk) => ((data.regions || {})[rk] || {}).name || rk || '';

  const famData = {};
  for (const fam of famKeys) {
    const p = 'fam/' + maps.fam[fam] + '.html';
    const memberSet = new Set((data.fams[fam] || []).filter((x) => data.npcs[x]));
    for (const [f, n] of Object.entries(data.npcs || {})) if (n && !n.randFam && n.fam && n.fam.n === fam) memberSet.add(f);
    const memberKeys = [...memberSet].sort((a, b) => ((data.npcs[a].exp || 0) - (data.npcs[b].exp || 0)) || String(data.npcs[a].name).localeCompare(String(data.npcs[b].name), 'zh'));
    const members = memberKeys.map((f) => [f, data.npcs[f]]);
    const teachers = members.filter(([, n]) => n.teach);
    const teacherSet = new Set(teachers.map(([f]) => f));

    // 拜师条件：按原文汇总
    const reqMap = new Map();
    for (const [f, n] of teachers) {
      for (const r of ((n.rc && n.rc.req) || [])) {
        const t = String(r && r.t || '').trim();
        if (!t) continue;
        if (!reqMap.has(t)) reqMap.set(t, new Set());
        reqMap.get(t).add(f);
      }
    }
    const reqRows = [...reqMap.entries()].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0], 'zh'));

    // 本门武功：从 skills[].teach / learn 反查
    const skillMap = new Map();
    for (const [sid, s] of Object.entries(data.skills || {})) {
      for (const entry of (s.teach || [])) {
        const f = entry[0], lv = entry[1];
        if (!memberSet.has(f)) continue;
        let it = skillMap.get(sid);
        if (!it) { it = { teachMax: 0, teachBy: [], teachCount: 0, learnMax: 0, learnBy: [], learnCount: 0 }; skillMap.set(sid, it); }
        it.teachCount++;
        if (lv > it.teachMax) it.teachMax = lv;
        it.teachBy.push([f, lv]);
      }
      for (const entry of (s.learn || [])) {
        const f = entry[0], lv = entry[1];
        if (!memberSet.has(f)) continue;
        let it = skillMap.get(sid);
        if (!it) { it = { teachMax: 0, teachBy: [], teachCount: 0, learnMax: 0, learnBy: [], learnCount: 0 }; skillMap.set(sid, it); }
        it.learnCount++;
        if (lv > it.learnMax) it.learnMax = lv;
        it.learnBy.push([f, lv]);
      }
    }
    const skills = [...skillMap.entries()].map(([sid, it]) => {
      it.teachBy.sort((a, b) => b[1] - a[1]);
      it.learnBy.sort((a, b) => b[1] - a[1]);
      return { sid, s: data.skills[sid], ...it };
    }).sort((a, b) => (Math.max(b.teachMax, b.learnMax) - Math.max(a.teachMax, a.learnMax)) || String(a.s.name).localeCompare(String(b.s.name), 'zh'));

    const learnerOnly = members.filter(([, n]) => (n.learnSk || []).length);

    // 成员位置：区域与房间
    const regCount = new Map(), roomCount = new Map();
    for (const [f, n] of members) {
      const at = (n.at || [])[0];
      if (at && data.rooms[at]) {
        const rk = roomOf(at);
        regCount.set(rk, (regCount.get(rk) || 0) + 1);
        roomCount.set(at, (roomCount.get(at) || 0) + 1);
      }
    }
    const regions = [...regCount.entries()].sort((a, b) => b[1] - a[1] || regionName(a[0]).localeCompare(regionName(b[0]), 'zh'));
    const roomsTop = [...roomCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);

    const storyMembers = members.filter(([, n]) => (n.story || []).length);

    // 门派竞技
    const arenas = ((data.jj && data.jj.arenas) || []).filter((a) => a.fam === fam);

    // 师门任务入口
    const qf = ((data.quests && data.quests.families) || []).filter((q) => q.fam === fam || memberSet.has(String(q.file || '').replace(/\.c$/, '')));
    const qRows = qf.map((q) => {
      const nf = String(q.file || '').replace(/\.c$/, '');
      const n = data.npcs[nf];
      return '<tr><td>' + (n ? npcLink(p, nf, n.name) : '<span class="muted">—</span>') + '</td><td><code>' + esc(q.file || '') + '</code></td></tr>';
    }).join('');

    const memberRows = members.map(([f, n]) => {
      const at = (n.at || [])[0];
      const tags = [n.teach ? '<span class="pill">收徒</span>' : '', (n.learnSk || []).length ? '<span class="pill">可请教</span>' : '', (n.story || []).length ? '<span class="pill">有剧情</span>' : ''].filter(Boolean).join('');
      return '<tr><td>' + npcLink(p, f, n.name) + ' ' + tags + (n.title ? '<br><span class="muted">' + esc(n.title) + '</span>' : '') + '</td>' +
        '<td>' + esc([n.fam && n.fam.g != null ? '第 ' + n.fam.g + ' 代' : '', n.fam && n.fam.t].filter(Boolean).join(' · ') || '—') + '</td>' +
        '<td>' + (at && data.rooms[at] ? roomLink(p, at) : '<span class="muted">位置未记</span>') + '</td>' +
        '<td class="n">' + (n.exp ? Number(n.exp).toLocaleString('en-US') : '—') + '</td></tr>';
    }).join('');

    const teachRows = teachers.map(([f, n]) => {
      const reqs = ((n.rc && n.rc.req) || []).map((r) => r.t).filter(Boolean);
      const at = (n.at || [])[0];
      return '<tr><td>' + npcLink(p, f, n.name) + (n.title ? '<br><span class="muted">' + esc(n.title) + '</span>' : '') + '</td>' +
        '<td>' + (at && data.rooms[at] ? roomLink(p, at) : '—') + '</td>' +
        '<td class="n">' + (n.exp ? Number(n.exp).toLocaleString('en-US') : '—') + '</td>' +
        '<td>' + (reqs.length ? reqs.map((t) => esc(t)).join('；') : '<span class="muted">没有额外条件</span>') + '</td></tr>';
    }).join('');

    const reqTable = reqRows.length ? table(['拜师条件（源码原文）', '涉及师父', '哪些师父'], reqRows.map(([t, set]) =>
      '<tr><td>' + esc(t) + '</td><td class="n">' + set.size + '</td><td>' + [...set].slice(0, 8).map((f) => npcLink(p, f)).join('、') + (set.size > 8 ? ' 等' : '') + '</td></tr>').join('')) : '';

    const skillRows = skills.slice(0, 80).map((it) => {
      const maxLv = Math.max(it.teachMax, it.learnMax);
      const who = (it.teachBy.length ? it.teachBy : it.learnBy).slice(0, 3).map(([f, lv]) => npcLink(p, f) + ' ' + lv).join('、');
      const via = it.teachBy.length ? '师父教学' : '不收徒请教';
      const books = (it.s.books || []).map((b) => itemLink(p, b)).join('、');
      const pfms = (it.s.pfm || []).filter((x) => x.name).map((x) => x.name);
      return '<tr><td>' + skillLink(p, it.sid, it.s.name) + '<br><span class="muted"><code>' + esc(it.sid) + '</code></span></td>' +
        '<td class="n">' + (maxLv || '—') + '</td><td>' + who + ((it.teachBy.length || it.learnBy.length) > 3 ? ' 等' : '') + '</td>' +
        '<td>' + via + (it.teachCount ? ' · ' + it.teachCount + ' 位' : '') + (it.learnCount ? ' · 请教 ' + it.learnCount + ' 位' : '') + '</td>' +
        '<td>' + (books || '—') + '</td><td>' + (pfms.length ? pfms.map((x) => '<span class="tag">' + esc(x) + '</span>').join(' ') : '—') + '</td></tr>';
    }).join('');

    const learnerRows = learnerOnly.map(([f, n]) => '<tr><td>' + npcLink(p, f, n.name) + '</td><td>' + (n.learnSk || []).map((x) => skillLink(p, x)).join('、') + '</td></tr>').join('');

    const arenaRows = arenas.map((a) => {
      const when = (a.day != null ? WD[a.day] : '—') + (a.hour != null ? ' ' + MM(a.hour) + ':00' : '') + (a.pre != null ? '–' + MM(a.hour) + ':' + MM(a.pre) : '');
      return '<tr><td>' + (a.enter && data.rooms[a.enter] ? roomLink(p, a.enter) : '<code>' + esc(a.enter || '') + '</code>') + '</td>' +
        '<td class="n">' + ((a.rooms || []).length || '—') + '</td><td>' + esc(when) + (a.cmd ? ' · <code>' + esc(a.cmd) + '</code>' : '') + '</td>' +
        '<td>' + esc([a.age != null ? a.age + ' 岁' : '', a.exp != null ? '经验 ' + Number(a.exp).toLocaleString('en-US') : ''].filter(Boolean).join('、') || '—') + '</td></tr>';
    }).join('');

    const storyLinks = storyMembers.map(([f, n]) => '<a href="' + rel(p, 'story/lines.html') + '#' + lineAnchor(f) + '">' + esc(n.name) + '</a>').join('、');

    const regionList = regions.map(([rk, c]) => regionLink(p, rk) + ' <span class="muted">' + c + ' 人</span>').join('、');
    const roomRows = roomsTop.map(([f, c]) => '<tr><td>' + roomLink(p, f) + '</td><td class="n">' + c + '</td></tr>').join('');

    const lead = cut(fam + ' 门派专题：' + members.length + ' 位门中人物，' + teachers.length + ' 位收徒师父，涉及 ' + skills.length + ' 门武功' +
      (arenas.length ? '，有门派竞技场' : '') + (storyMembers.length ? '，' + storyMembers.length + ' 位门人有剧情线' : '') + '。', 150);
    // 辈分只作索引，收徒与否仍以各人的条件为准。
    const generations = new Map();
    for (const [f, n] of teachers) {
      const g = Number(n.fam?.g) || 0;
      if (!generations.has(g)) generations.set(g, []);
      generations.get(g).push([f, n]);
    }
    const stages = [...generations].sort(([a], [b]) => b - a).map(([g, group]) => {
      const best = new Map();
      for (const [, n] of group) for (const [sid, level] of Object.entries(n.sk || {})) {
        if (data.skills[sid]?.pfm?.length) best.set(sid, Math.max(level, best.get(sid) || 0));
      }
      const focus = [...best].sort((a,b) => b[1] - a[1]).slice(0, 4);
      return '<li><b>' + (g ? '第 ' + g + ' 代' : '辈分未记') + '</b>　' +
        group.map(([f,n]) => npcLink(p,f) + (n.at?.[0] ? ' · <a href="' + rel(p, '?g=' + gameId + '#/route?to=' + encodeURIComponent(n.at[0])) + '">路线</a>' : '')).join('、') +
        (focus.length ? '<p>可重点查 ' + focus.map(([sid]) => skillLink(p, sid)).join('、') + '</p>' : '') + '</li>';
    });
    const study = stages.length ? '<h2>入门与进阶清单</h2><p>按辈分从晚到早列出可收徒者。先看下方收徒条件，选符合要求的师父，不必逐代改拜。武功按师父身上的等级排序，实际可学上限还受角色条件限制。</p>' +
      '<ol class="trail">' + stages.join('') + '</ol><p>入门后先练对应基本功，再查绝招门槛。' +
      (qf.length ? '本门任务发放人见下方师门任务。' : '未查到本门任务发放人。') +
      '离开前先看' + inter(p, 'school', '出师与改拜代价') + '，避免丢失秘学。</p>' : '';
    const body = '<h1>' + esc(fam) + ' · 门派专题</h1><p class="lead">' + esc(lead) + '</p>' +
      '<div class="tw"><table class="kv">' +
      '<tr><th>门中人物</th><td>' + members.length + ' 位（' + (teachers.length ? teachers.length + ' 位收徒' : '暂无登记收徒师父') + '）</td></tr>' +
      '<tr><th>可学武功</th><td>' + skills.length + ' 门</td></tr>' +
      '<tr><th>主要分布</th><td>' + (regionList || '<span class="muted">资料没有固定位置</span>') + '</td></tr>' +
      '<tr><th>门派竞技</th><td>' + (arenas.length ? '有（' + arenas.length + ' 处）' : '资料里没有') + '</td></tr>' +
      '<tr><th>师门任务入口</th><td>' + (qf.length ? qf.length + ' 个' : '资料里没有') + '</td></tr>' +
      '<tr><th>门派实体页</th><td><a href="' + rel(p, 'p/' + gameId + '/fam/' + maps.fam[fam] + '.html') + '">' + esc(fam) + ' 实体页</a> · <a href="' + rel(p, 'p/' + gameId + '/list/npcs-' + maps.fam[fam] + '.html') + '">' + esc(fam) + ' 人物列表</a></td></tr>' +
      '</table></div>' +
      '<h2>怎么拜入</h2>' +
      (teachers.length
        ? '<p>找下表任一收徒师父，满足他列出的条件后拜师；条件原文来自各 NPC 的 <code>rc.req</code>，同一个门派不同师父可能要求不同。</p>' +
          '<h3>收徒条件汇总（' + reqRows.length + ' 条）</h3>' + reqTable +
          '<h3>收徒师父（' + teachers.length + ' 位，按经验从低到高）</h3>' + table(['师父', '在哪', '经验', '拜师条件'], teachRows)
        : '<p class="muted">源码里本门没有登记收徒的师父，玩家无法通过正常拜师加入。通用规则见' + guideLink(p, 'fams-learn', '门派与拜师') + '。</p>' +
          '<h3>为什么没有收徒入口</h3><p class="muted">' + esc(FAM_NO_TEACHER_NOTE[fam] || '这些成员在源码里只设置了门派归属和武功，没有 attempt_apprentice 收徒函数；部分成员的 attempt_apprentice 只写拒绝回话。') + '</p>' +
            '<p class="muted">相关：' + guideLink(p, 'skill-acquire', '无入口武功核对') + ' · ' + '<a href="' + rel(p, 'guide/unconnected.html') + '">未接通内容库</a> · ' + '<a href="' + rel(p, 'health.html') + '">数据体检报告</a></p>') +
      (learnerRows ? '<h3>不收徒也能请教（' + learnerOnly.length + ' 位）</h3>' + table(['人物', '可请教的武功'], learnerRows) : '') +
      '<p><a data-interactive href="' + rel(p, '?g=' + gameId + '#/fam/' + encodeURIComponent(fam)) + '">在交互百科里打开门派</a></p>' +
      study + '<h2>本门武功（' + skills.length + ' 门）</h2>' +
      (skillRows ? table(['武功', '最高等级', '谁教', '方式', '秘籍', '绝招'], skillRows) + (skills.length > 80 ? '<p class="muted">这里只列前 80 门，其余可按武功页里的门派反查。</p>' : '') : '<p class="muted">源码里没有找到门中人物教武功的记录。</p>') +
      '<h2>门中人物（' + members.length + ' 位）</h2>' + (memberRows ? table(['人物', '辈分／身份', '位置', '经验'], memberRows) : '<p class="muted">没有记录。</p>') +
      (storyLinks ? '<h2>门中剧情线（' + storyMembers.length + ' 位）</h2><p class="linklist">' + storyLinks + '</p>' : '') +
      (arenas.length ? '<h2>门派竞技</h2>' + table(['入口', '比武房', '时间', '门槛'], arenaRows) + '<p class="muted">报名命令是 <code>jjsign</code>，必须是本门弟子；完整规则见' + guideLink(p, 'pvp', 'PK 与竞技') + '。</p>' : '') +
      (qf.length ? '<h2>师门任务</h2>' + table(['任务 NPC', '源码文件'], qRows) + '<p class="muted">任务接法与奖励见' + guideLink(p, 'quest', '任务与师门任务') + '和<a href="' + rel(p, 'story/quests.html') + '">任务全书</a>。</p>' : '') +
      (roomsTop.length ? '<h2>门人常在哪</h2>' + table(['地点', '人数'], roomRows) : '') +
      '<h2>相关攻略与页面</h2><p class="linklist">' + guideLink(p, 'fams-learn', '门派与拜师') + ' ' + guideLink(p, 'quest', '任务与师门任务') + ' ' + guideLink(p, 'pvp', 'PK 与竞技') + ' ' + topicLink(p, 'menpai', '门派与师承专题') + ' ' +
      '<a href="' + rel(p, 'training/' + maps.fam[fam] + '.html') + '">' + esc(fam) + ' 武学修炼路线</a> ' + '<a href="' + rel(p, 'training/index.html') + '">武学修炼全书</a> ' +
      inter(p, 'fam/' + encodeURIComponent(fam), '交互版门派页') + ' ' + inter(p, 'choose', '选门派对比') + ' ' + inter(p, 'graph/' + encodeURIComponent(fam), '师承图') + ' ' +
      '<a href="index.html">全部门派专题</a></p>';
    const desc = cut(fam + ' 门派专题：收徒师父与条件、' + skills.length + ' 门本门武功、' + members.length + ' 位门人位置、门派竞技与任务入口。', 150);
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: fam + ' · 门派专题 · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: fam + ' · 门派专题', desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '门派专题', to: 'fam/index.html' }, { name: fam }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
    famData[fam] = { p, members: members.length, teachers: teachers.length, skills: skills.length, arenas: arenas.length, qf: qf.length, story: storyMembers.length, regions };
    addDoc(fam + ' · 门派专题', '门派专题', p, body);
    index.push({ n: fam + ' · 门派专题', k: '门派专题', p, d: members.length + ' 位门人 · ' + teachers.length + ' 位师父 · ' + skills.length + ' 门武功' + (arenas.length ? ' · 有竞技场' : '') });
  }

  // 门派专题索引
  {
    const p = 'fam/index.html';
    const rows = famKeys.map((fam) => {
      const x = famData[fam];
      const regs = x.regions.slice(0, 3).map(([rk, c]) => regionLink(p, rk) + ' ' + c).join('、') + (x.regions.length > 3 ? '…' : '');
      return '<tr><td><a href="' + rel(p, x.p) + '"><b>' + esc(fam) + '</b></a></td><td class="n">' + x.members + '</td><td class="n">' + x.teachers + '</td><td class="n">' + x.skills + '</td><td>' + (x.arenas ? '有' : '—') + '</td><td class="n">' + (x.story || '—') + '</td><td>' + (regs || '<span class="muted">—</span>') + '</td></tr>';
    }).join('');
    const body = '<h1>门派专题</h1><p class="lead">按门派汇总拜师条件、收徒师父、本门武功、门人位置、门派竞技、师门任务和门中剧情，共 ' + famKeys.length + ' 个门派。</p>' +
      '<div class="tw"><table class="cardtbl"><thead><tr><th>门派</th><th class="n">门人</th><th class="n">收徒师父</th><th class="n">武功</th><th>竞技场</th><th class="n">剧情</th><th>主要分布</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted">通用入门规则见' + guideLink(p, 'fams-learn', '门派与拜师') + '；另有' + topicLink(p, 'menpai', '门派与师承专题') + '、<a href="' + rel(p, 'p/' + gameId + '/list/fams.html') + '">门派实体列表</a>、' + inter(p, 'choose', '交互版选门派对比') + '。</p>';
    const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '门派专题 · 书剑江湖百科', description: '书剑江湖门派专题索引：各门派收徒条件、武功、竞技场与剧情。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '门派专题', desc: '书剑江湖各门派专题索引：收徒师父、武功、竞技场与剧情。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '门派专题' }],
      body, jsonLd: [ld],
    }));
    urls.unshift(absUrl(p));
    addDoc('门派专题 · 目录', '门派专题', p, body);
    index.unshift({ n: '门派专题', k: '门派专题', p, d: famKeys.length + ' 个门派：拜师条件、师父、武功、竞技场与剧情' });
  }
  return { urls, docs, index };
}
