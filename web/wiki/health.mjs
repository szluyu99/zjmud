// 数据体检报告：静态页 + 机器可读 JSON，定期展示百科数据质量与缺口。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, absUrl, layout, fmtMade, madeTimeHtml } from './static-shell.mjs';
import { buildMaps } from './static.mjs';

const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const fmtN = (n) => Number(n || 0).toLocaleString('en-US');

export function buildHealthReport(data) {
  const roomEntry = data.roomEntry || {};
  const groups = data.roomEntryGroups || [];
  const entries = Object.entries(roomEntry);
  const cats = {};
  for (const [, e] of entries) cats[e.cat] = (cats[e.cat] || 0) + 1;
  const noEntry = entries.filter(([, e]) => e.cat === 'none').map(([f, e]) => ({ room: f, name: (data.rooms[f] || {}).s || f, label: e.label, short: e.short }));
  const gap = data.gap || {};
  const deadSkills = (gap.skills && gap.skills.dead) || [];
  const deadNpcs = (gap.npcs && gap.npcs.dead) || [];
  const deadItems = (gap.items && gap.items.dead) || [];
  const deadReview = data.deadReview || {}, deadNpc = data.deadNpc || {};
  const audit = data.audit || {};
  const acq = data.skillAcquire || {};
  const acqCats = {};
  for (const v of Object.values(acq)) acqCats[v.cat] = (acqCats[v.cat] || 0) + 1;
  const missingAcq = Object.entries(gap.skills && gap.skills.list ? Object.fromEntries((gap.skills.list || []).map((s) => [s.id, s])) : {})
    .filter(([id]) => !acq[id]).map(([id, s]) => ({ id, name: s.name }));
  const acqNoneGroups = {};
  for (const v of Object.values(acq)) if (v.cat === 'none') { const g = v.group || 'npc_only'; acqNoneGroups[g] = (acqNoneGroups[g] || 0) + 1; }
  const deadBookNotes = data.deadBookNotes || {};
  const deadBookList = (gap.items && gap.items.dead || []).filter((x) => deadBookNotes[x.f]);
  const deadBooks = deadBookList.length;
  const deadItemSet = new Set((gap.items && gap.items.dead || []).map((x) => x.f));
  const mallOnlyList = Object.keys(data.items || {}).filter((f) => {
    const i = data.items[f]; if (!i || deadItemSet.has(f)) return false;
    const inMall = (data.mall && data.mall.items || []).some((x) => String(x.id || '').replace(/\.c$/, '') === f);
    if (!inMall) return false;
    return !((i.sold || []).length || (i.carried || []).length || (i.found || []).length || (i.randFound || []).length || (i.drop || []).length || i.recipe || i.quest || i.askGive || i.storyGive || i.randRoom || i.randNpc || i.roomAct || i.eventGift || i.made || i.boxGive || i.gemMake || i.gemFrom || (i.fishAt || []).length || i.partOf || i.pointsShop || i.questSpawn || i.dailyGift || i.planBuy || i.marryGift || i.killGive || (i.orig || []).length || i.dyn);
  }).map((f) => ({ item: f, name: data.items[f].name, mall: (data.mall.items || []).find((x) => String(x.id || '').replace(/\.c$/, '') === f) }));
  const mallOnly = mallOnlyList.length;
  const checks = audit.checks || [];
  const totalBad = checks.reduce((s, c) => s + (c.bad || 0), 0);
  const totalChecked = checks.reduce((s, c) => s + (c.total || 0), 0);
  const noAt = (gap.npcs && gap.npcs.noAt) || [];
  const totalSkills = (data.skills && Object.keys(data.skills).length) || 0;
  const totalNpcs = (data.npcs && Object.keys(data.npcs).length) || 0;
  const totalItems = (data.items && Object.keys(data.items).length) || 0;
  const totalRooms = (data.rooms && Object.keys(data.rooms).length) || 0;
  const noRouteRooms = entries.length;
  const summary = {
    builtAt: data.made || '',
    totals: { rooms: totalRooms, npcs: totalNpcs, items: totalItems, skills: totalSkills },
    coverage: {
      pfm: data.pfmCoverage,
      roomEntry: { total: noRouteRooms, byCat: cats, noEntry: noEntry.length },
      skillAcquire: { total: Object.keys(acq).length, byCat: acqCats, missing: missingAcq.length, noneGroups: acqNoneGroups },
      deadBooks,
      mallOnlyItems: mallOnly,
      dead: {
        rooms: noEntry.length,
        skills: deadSkills.length,
        npcs: deadNpcs.length,
        npcsWithAlt: deadNpc.withAlt || 0,
        items: deadItems.length,
        itemsWithAlt: deadReview.withAlt || 0,
      },
      audit: { checked: totalChecked, bad: totalBad, checks: checks.length },
      npcNoPosition: noAt.length,
      gapSkillList: (gap.skills && gap.skills.list || []).length,
    },
  };
  summary.priorities = [
    { id: 'room-none', title: '无静态入口房间', count: noEntry.length, severity: noEntry.length > 50 ? 'high' : noEntry.length ? 'medium' : 'ok', detail: '源码里有房间但没有任何可推导的静态入口；需要核对新入口或标成旧场景/断片。' },
    { id: 'skill-none', title: '无玩家入口武功', count: acqCats.none || 0, severity: (acqCats.none || 0) > 20 ? 'high' : (acqCats.none || 0) ? 'medium' : 'ok', detail: '既没有师父、秘籍、任务后教学，也没有已核对的获取途径。' },
    { id: 'skill-quest', title: '仅师门随机传功武功', count: acqCats.quest || 0, severity: acqCats.quest ? 'medium' : 'ok', detail: '只有极低概率的师门任务传功，可考虑补充其它来源。' },
    { id: 'dead-item', title: '零引用物品', count: deadItems.length, severity: deadItems.length ? 'medium' : 'ok', detail: '没有任何来源、掉落、商店或引用；区分同名替代与真正残留。' },
    { id: 'dead-npc', title: '零引用人物', count: deadNpcs.length, severity: deadNpcs.length ? 'medium' : 'ok', detail: '源码存在但没有任何生成路径、位置或引用。' },
    { id: 'dead-book', title: '零引用无替代秘籍', count: deadBooks, severity: deadBooks ? 'medium' : 'ok', detail: '全库零引用且无同名替代的秘籍；已在物品全书和未接通库逐本核对可替代技能来源。' },
    { id: 'mall-only', title: '仅元宝商城来源物品', count: mallOnly, severity: mallOnly ? 'low' : 'ok', detail: '只在元宝商城出售；来源页已标商城与元宝价格。' },
    { id: 'dead-skill', title: '零引用武功', count: deadSkills.length, severity: deadSkills.length ? 'medium' : 'ok', detail: '源码存在但没有教学、秘籍、任务或引用。' },
    { id: 'audit-bad', title: '一致性审计问题', count: totalBad, severity: totalBad ? 'high' : 'ok', detail: '房间出口、常驻对象、人物位置、武功秘籍等引用对账发现的不一致。' },
    { id: 'npc-nopos', title: '无固定位置人物', count: noAt.length, severity: 'low', detail: '没有 at 固定位置；其中一部分是随机刷新、动态生成或源码残留。' },
    { id: 'skill-missing-acq', title: '待补获取方式的武功', count: missingAcq.length, severity: missingAcq.length ? 'medium' : 'ok', detail: '出现在无教学列表中但尚未登记获取方式结论。' },
  ];
  return { summary, noEntry, deadSkills, deadNpcs, deadItems, checks, noAt, missingAcq, acqCats, deadNpcAlts: deadNpc.alts || {}, deadItemAlts: deadReview.alts || {}, deadBookList, deadBookNotes, mallOnlyList };
}

export function writeHealthReport(data, gameId, out) {
  const made = data.made || '';
  const r = buildHealthReport(data);
  const s = r.summary;
  const p = 'health.html';
  const { maps } = buildMaps(data);
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const itemLink = (f, text) => (data.items[f] && maps.item[f] ? '<a href="' + rel(p, 'p/' + gameId + '/item/' + maps.item[f] + '.html') + '">' + esc(text || data.items[f].name) + '</a>' : '<code>' + esc(f) + '</code>');
  const roomLink = (f, text) => (data.rooms[f] && maps.room[f] ? '<a href="' + rel(p, 'p/' + gameId + '/room/' + maps.room[f] + '.html') + '">' + esc(text || data.rooms[f].s) + '</a>' : '<code>' + esc(f) + '</code>');
  const skillLink = (id, text) => (data.skills[id] && maps.skill[id] ? '<a href="' + rel(p, 'p/' + gameId + '/skill/' + maps.skill[id] + '.html') + '">' + esc(text || data.skills[id].name) + '</a>' : esc(text || id));
  const npcLink = (f, text) => (data.npcs[f] && maps.npc[f] ? '<a href="' + rel(p, 'p/' + gameId + '/npc/' + maps.npc[f] + '.html') + '">' + esc(text || data.npcs[f].name) + '</a>' : '<code>' + esc(f) + '</code>');
  const table = (heads, rows) => rows ? '<div class="tw"><table class="cardtbl"><thead><tr>' + heads.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '';
  const sev = (x) => x === 'high' ? '<span class="pill">高</span>' : x === 'medium' ? '<span class="pill">中</span>' : x === 'low' ? '<span class="pill">低</span>' : '<span class="muted">正常</span>';
  const catNames = { clue: '条件门/动作线索', event: '场景事件', transport: '交通/航线', instance: '副本', special: '特殊入口', system: '系统房间', none: '无静态入口' };
  const acqNames = { obtainable: '可获取', quest: '仅师门随机传功', none: '无玩家入口' };
  const priorityRows = s.priorities.map((x) => '<tr><td><b>' + esc(x.title) + '</b><br><span class="muted">' + esc(x.detail) + '</span></td><td class="n">' + fmtN(x.count) + '</td><td>' + sev(x.severity) + '</td><td>' + (x.count ? '<a href="#' + x.id + '">查看明细 ↓</a>' : '<span class="muted">—</span>') + '</td></tr>').join('');
  const catRows = Object.entries(s.coverage.roomEntry.byCat).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<tr><td>' + esc(catNames[k] || k) + '</td><td class="n">' + fmtN(n) + '</td><td>' + (k === 'none' ? '<span class="pill">优先</span>' : '<span class="muted">—</span>') + '</td></tr>').join('');
  const acqRows = Object.entries(r.acqCats).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<tr><td>' + esc(acqNames[k] || k) + '</td><td class="n">' + fmtN(n) + '</td></tr>').join('');
  const auditRows = r.checks.map((c) => '<tr><td>' + esc(c.name) + '</td><td class="n">' + fmtN(c.total) + '</td><td class="n">' + (c.bad ? '<b>' + fmtN(c.bad) + '</b>' : '0') + '</td><td class="muted">' + esc(c.note || '') + (c.samples && c.samples.length ? '<br>' + c.samples.slice(0, 3).map(esc).join('<br>') : '') + '</td></tr>').join('');
  const noneRows = r.noEntry.map((x) => '<tr><td>' + roomLink(x.room) + '<br><span class="muted"><code>' + esc(x.room) + '</code></span></td><td>' + esc(x.label || '') + '</td><td>' + esc(x.short || '') + '</td></tr>').join('');
  const deadNotes = data.deadNotes || { npc: {}, item: {} };
  const deadSkillRows = r.deadSkills.slice(0, 400).map((x) => '<tr><td>' + skillLink(x.id, x.name) + '</td><td>' + esc(x.type || '') + '</td></tr>').join('');
  const deadNpcRows = r.deadNpcs.slice(0, 400).map((x) => '<tr><td>' + npcLink(x.f, x.name) + '<br><span class="muted"><code>' + esc(x.f) + '</code></span></td><td>' + (r.deadNpcAlts[x.f] && r.deadNpcAlts[x.f].length ? '有同名替代：' + r.deadNpcAlts[x.f].slice(0, 2).map((f) => npcLink(f)).join('、') : '无替代') + (deadNotes.npc && deadNotes.npc[x.f] ? '<br><span class="muted">' + esc(deadNotes.npc[x.f]) + '</span>' : '') + '</td></tr>').join('');
  const deadItemRows = r.deadItems.slice(0, 400).map((x) => '<tr><td>' + itemLink(x.f, x.name) + '<br><span class="muted"><code>' + esc(x.f) + '</code></span></td><td>' + (r.deadItemAlts[x.f] && r.deadItemAlts[x.f].length ? '有同名替代：' + r.deadItemAlts[x.f].slice(0, 2).map((f) => itemLink(f)).join('、') : '无替代') + (deadNotes.item && deadNotes.item[x.f] ? '<br><span class="muted">' + esc(deadNotes.item[x.f]) + '</span>' : '') + '</td></tr>').join('');
  const missingRows = r.missingAcq.slice(0, 60).map((x) => '<tr><td>' + skillLink(x.id, x.name) + '</td></tr>').join('');
  const body = '<h1>数据体检报告</h1><p class="lead">构建于 ' + madeTimeHtml(s.builtAt) + '。汇总百科资料质量、缺口和一致性问题；数据由构建自动生成，每次构建更新。</p>' +
    '<div class="cards">' +
    '<a class="card" href="p/' + gameId + '/index.html"><b>资料总目录</b><span>回到静态百科入口</span></a>' +
    '<a class="card" href="guide/unconnected.html"><b>未接通内容库</b><span>无入口房间、零引用条目归档</span></a>' +
    '<a class="card" href="feedback.html"><b>反馈与纠错</b><span>发现错误可提交 GitHub Issue</span></a>' +
    '<a class="card" href="?g=' + gameId + '#/audit"><b>交互版一致性审计</b><span>查看逐项对账</span></a>' +
    '</div>' +
    '<h2>概览</h2><div class="tw"><table class="kv">' +
    '<tr><th>房间</th><td>' + fmtN(s.totals.rooms) + ' 间（无常规路线房间 ' + fmtN(noRouteRooms(r)) + ' 间）</td></tr>' +
    '<tr><th>人物</th><td>' + fmtN(s.totals.npcs) + ' 位</td></tr>' +
    '<tr><th>物品</th><td>' + fmtN(s.totals.items) + ' 件</td></tr>' +
    '<tr><th>武功</th><td>' + fmtN(s.totals.skills) + ' 门</td></tr>' +
    (s.coverage.pfm ? '<tr><th>绝招脚本</th><td>' + s.coverage.pfm.included + ' / ' + s.coverage.pfm.total +
      (s.coverage.pfm.missing.length ? '<details><summary>未收录脚本</summary>' + s.coverage.pfm.missing.map((f) => '<code>' + esc(f) + '</code>').join('<br>') + '</details>' : '') + '</td></tr>' : '') +
    '<tr><th>一致性审计</th><td>检查 ' + fmtN(s.coverage.audit.checked) + ' 项，问题 ' + fmtN(s.coverage.audit.bad) + ' 项</td></tr>' +
    '<tr><th>机器可读</th><td><a href="health.json">health.json</a></td></tr>' +
    '</table></div>' +
    '<h2 id="priorities">优先处理项</h2>' + table(['问题', '数量', '优先级', '明细'], priorityRows) +
    '<h2 id="room-none">无静态入口房间（' + s.coverage.roomEntry.noEntry + '）</h2>' +
    '<p class="muted">按入口核对分类：</p>' + table(['分类', '数量', '备注'], catRows) +
    table(['房间', '分组', '结论'], noneRows) +
    '<h2 id="skill-none">武功获取缺口</h2><h3 id="skill-quest">按获取类别</h3>' + table(['类别', '数量'], acqRows) +
    '<h3>无玩家入口武功按原因</h3>' + table(['原因', '数量'], Object.entries(s.coverage.skillAcquire.noneGroups || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) =>
      '<tr><td>' + esc(({ sect: '门派/门派 NPC 无收徒入口', template: '生成 NPC 模板专属', npc_only: '仅 NPC 持有、无教学/秘籍', unplaced: '持有者未放置/前置不可达', system: '系统槽位/类型/无持有者' })[k] || k) + '</td><td class="n">' + fmtN(n) + '</td></tr>').join('')) +
    '<h3 id="skill-missing-acq">待补获取方式的武功（' + r.missingAcq.length + '）</h3>' + (missingRows ? table(['武功'], missingRows) : '<p class="muted">所有无教学武功均已登记获取方式结论。</p>') +
    '<h2 id="dead-book">零引用无替代秘籍（' + r.deadBookList.length + ' 本）</h2>' + (r.deadBookList.length ? table(['秘籍', '核对结论'], r.deadBookList.map((x) => '<tr><td>' + itemLink(x.f, x.name) + '<br><span class="muted"><code>' + esc(x.f) + '</code></span></td><td>' + esc(r.deadBookNotes[x.f] || '') + '</td></tr>').join('')) : '<p class="muted">没有。</p>') +
    '<h2 id="mall-only">仅元宝商城来源物品（' + r.mallOnlyList.length + ' 件）</h2>' + (r.mallOnlyList.length ? table(['物品', '商城价格'], r.mallOnlyList.map((x) => '<tr><td>' + itemLink(x.item, x.name) + '<br><span class="muted"><code>' + esc(x.item) + '</code></span></td><td>' + (x.mall && x.mall.yuanbao != null ? x.mall.yuanbao + ' 元宝' : '—') + (x.mall && x.mall.noShop ? '（不摆出来）' : '') + '</td></tr>').join('')) : '<p class="muted">没有。</p>') +
    '<h2 id="dead-skill">零引用武功（' + r.deadSkills.length + '）</h2>' + (deadSkillRows ? table(['武功', '类型'], deadSkillRows) : '<p class="muted">没有零引用武功。</p>') +
    '<h2 id="dead-npc">零引用人物（' + r.deadNpcs.length + '）</h2>' + (deadNpcRows ? table(['人物', '同名替代'], deadNpcRows) : '<p class="muted">没有零引用人物。</p>') +
    '<h2 id="dead-item">零引用物品（' + r.deadItems.length + '）</h2>' + (deadItemRows ? table(['物品', '同名替代'], deadItemRows) : '<p class="muted">没有零引用物品。</p>') +
    '<h2 id="npc-nopos">无固定位置人物（' + s.coverage.npcNoPosition + '）</h2>' +
    '<p class="muted">其中部分为随机刷新、动态生成或源码残留，详见' + '<a href="?g=' + gameId + '#/gap">缺口说明</a>。</p>' +
    table(['人物', '路径'], r.noAt.slice(0, 200).map((x) => '<tr><td>' + npcLink(x.f, x.name) + '</td><td><code>' + esc(x.f) + '</code></td></tr>').join('')) + (r.noAt.length > 200 ? '<p class="muted">只列前 200 位，全部见<a href="guide/unconnected.html">未接通内容库</a>。</p>' : '') +
    '<h2 id="audit-bad">一致性审计（' + fmtN(s.coverage.audit.bad) + ' 个问题）</h2>' + table(['检查项', '检查数', '问题', '说明与样例'], auditRows) +
    '<p class="muted">相关页面：' + '<a href="guide/room-entry.html">入口核对攻略</a> · <a href="guide/unconnected.html">未接通内容库</a> · <a href="guide/skill-acquire.html">62 门武功获取核对</a> · <a href="?g=' + gameId + '#/audit">交互版一致性审计</a></p>';
  const desc = '书剑江湖百科数据体检报告：构建时间、数据量、缺口与一致性问题汇总，每次构建自动更新。';
  fs.writeFileSync(path.join(out, 'wiki', p), layout({
    path: p, gameId, title: '数据体检报告', desc, made,
    crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '数据体检报告' }],
    body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: '数据体检报告 · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
  }));
  fs.writeFileSync(path.join(out, 'wiki', 'health.json'), JSON.stringify({ ...s, generatedAt: made }, null, 2));
  return { urls: [absUrl(p)], json: absUrl('health.json'), summary: s };
}

function noRouteRooms(r) { return r.summary.coverage.roomEntry.total; }
