import { cabinet } from './collections.mjs';
import { portraits } from './archive.mjs';
// 给搜索引擎和读者看的静态内容站：详情页（武功/人物/物品/地点/门派/绝招）、
// 分类归档页、资料总目录。交互仍跳回百科；这些页不进 service worker 清单。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, cut, slug, hashSlug, wikiRel, absUrl, KIND, STATIC_CSS, layout, fmtMade, madeTimeHtml, srcAnchor, withToc } from './static-shell.mjs';
import { buildAtlas } from './atlas.mjs';
import { makeItemSources } from './item-sources.mjs';
import { cmpPagesOf } from './cmp-pages.mjs';
import { loadRenderers } from './vm-render.mjs';
import { BROKEN_WHY, roomAuditIssues } from './room-audit-notes.mjs';

const FAM_SLUG = {
  '欧阳世家': 'ouyang', '华山派': 'huashan', '武当派': 'wudang', '峨嵋派': 'emei', '全真教': 'quanzhen',
  '少林派': 'shaolin', '青城派': 'qingcheng', '武当': 'wudang-misc', '太极门': 'taiji',
  '日月神教': 'riyue', '日月神教第': 'riyue-2', '恒山派': 'hengshan', '衡山派': 'hengshan-s',
  '灵鹫宫': 'lingjiu', '明教': 'mingjiao', '冥府地藏王殿前': 'difu', '嵩山派': 'songshan',
  '泰山派': 'taishan', '桃花岛': 'taohua', '昆仑派': 'kunlun', '波斯明教总舵': 'bosi-mingjiao',
  '侠客岛': 'xiakedao', '逍遥派': 'xiaoyao', '星宿派': 'xingxiu', '慕容世家': 'murong',
  '大理段家': 'dali-duan', '段氏皇族': 'duan', '丐帮': 'gaibang', '古墓派': 'gumu',
  '关外胡家': 'guanwai-hu', '华山剑宗': 'huashan-jian', '华山前辈': 'huashan-qianbei',
  '血刀门': 'xuedao', '雪山寺': 'xueshan', '金钱帮': 'jinqianbang', '神龙教': 'shenlong',
  '云龙门': 'yunlongmen', '动物保护协会': 'dongwu',
};

const itemKind = (i) => {
  if (i.book) return '秘籍';
  if (i.wp || i.dmg) return '武器';
  if (i.ap || i.arm != null) return '防具';
  if (i.food) return '食物';
  if (i.water) return '饮水';
  if (i.material) return '材料';
  return '其他';
};

const DIRS = { north: '北', south: '南', east: '东', west: '西', northeast: '东北', northwest: '西北', southeast: '东南', southwest: '西南',
  up: '上', down: '下', enter: '进', out: '出', northup: '北上', southup: '南上', eastup: '东上', westup: '西上',
  northdown: '北下', southdown: '南下', eastdown: '东下', westdown: '西下' };
const MED_K = { qi: '气血', jing: '精神', neili: '内力', max_qi: '气血上限', max_jing: '精神上限', max_neili: '内力上限', combat_exp: '实战经验', potential: '潜能', int: '先天悟性', str: '先天臂力', con: '先天根骨', dex: '先天身法', per: '先天容貌' };
const MAT_K = { wood: '木质', cloth: '布料', bamboo: '竹子', meat: '肉', plant: '植物', iron: '铁', steel: '钢', copper: '铜', silver: '银', gold: '金', jade: '玉', stone: '石', paper: '纸', glass: '玻璃', leather: '皮革', silk: '丝绸', porcelain: '瓷', bone: '骨', shell: '贝壳', coral: '珊瑚' };
const FLAG_K = { no_get: '不能捡起', no_drop: '不能丢下', no_sell: '商店不收', no_give: '不能给别人', no_put: '不能放进容器', no_steal: '偷不走' };
const medBits = (m) => {
  const out = [];
  if (m.text) out.push(m.text);
  if ((m.full || []).length) out.push((m.full || []).map((k) => MED_K[k] + '回满').join('、'));
  if ((m.heal || []).length) out.push((m.heal || []).map(([k, v]) => '回复／治愈' + MED_K[k] + ' ' + v).join('、'));
  if ((m.add || []).length) out.push((m.add || []).map(([k, v]) => MED_K[k] + ' +' + Number(v).toLocaleString('en-US')).join('、'));
  if ((m.cure || []).length) out.push('解除 ' + m.cure.join('、'));
  if (m.cooldown) out.push('同一颗药冷却 ' + m.cooldown + ' 秒');
  if (m.noFight) out.push('战斗中不能用');
  if (m.noBusy) out.push('忙的时候不能用');
  return out;
};

export function buildMaps(data) {
  const maps = {};
  for (const kind of Object.keys(KIND)) {
    const keys = kind === 'skill' ? Object.keys(data.skills)
      : kind === 'npc' ? Object.keys(data.npcs)
      : kind === 'item' ? Object.keys(data.items)
      : kind === 'room' ? Object.keys(data.rooms)
      : kind === 'fam' ? Object.keys(data.fams || {})
      : [];
    const used = new Set(), m = {};
    for (const key of keys.slice().sort()) {
      let s;
      if (kind === 'fam') s = FAM_SLUG[key] || hashSlug(key, 'fam');
      else {
        s = slug(key);
        if (!s || /^[^a-z0-9]/.test(s)) s = hashSlug(key, kind === 'pfm' ? 'pfm' : kind);
      }
      if (used.has(s)) { let n = 2; while (used.has(s + '-' + n)) n++; s += '-' + n; }
      used.add(s); m[key] = s;
    }
    maps[kind] = m;
  }
  // 绝招：使用相对源码路径区分同名外招和内功。
  const pfmItems = [];
  for (const [sid, s] of Object.entries(data.skills)) {
    (s.pfm || []).forEach((p, j) => {
      if (!p.name) return;
      const key = p.key || sid + '/' + (p.id || ('p' + j));
      const s2 = (slug(sid) || 'skill') + '-' + (slug(p.id || ('p' + j)) || String(j + 1));
      pfmItems.push({ key, skillId: sid, pfm: p, slugBase: s2 });
    });
  }
  {
    const used = new Set();
    for (const it of pfmItems.slice().sort((a, b) => a.key.localeCompare(b.key))) {
      let s = it.slugBase;
      if (used.has(s)) { let n = 2; while (used.has(s + '-' + n)) n++; s += '-' + n; }
      used.add(s); maps.pfm[it.key] = s;
    }
  }
  const pfmByKey = new Map(pfmItems.map((x) => [x.key, x]));
  const famKeys = Object.keys(data.fams || {}).sort((a, b) => a.localeCompare(b, 'zh'));
  const regionKeys = Object.keys(data.regions || {}).sort((a, b) => String((data.regions[a] || {}).name || a).localeCompare(String((data.regions[b] || {}).name || b), 'zh'));
  const regSlug = (rk) => slug(rk) || hashSlug(rk, 'region');
  const usedReg = new Set();
  const regSlugs = {};
  for (const rk of regionKeys) {
    let s = regSlug(rk);
    if (usedReg.has(s)) { let n = 2; while (usedReg.has(s + '-' + n)) n++; s += '-' + n; }
    usedReg.add(s); regSlugs[rk] = s;
  }
  return { maps, pfmItems, pfmByKey, famKeys, regionKeys, regSlugs };
}

export function writeStatic(data, gameId, out, opts = {}) {
  const ties = portraits(data);
  const root = path.join(out, 'wiki', 'p', gameId);
  for (const k of Object.keys(KIND)) fs.mkdirSync(path.join(root, KIND[k].dir), {recursive: true});
  fs.mkdirSync(path.join(root, 'list'), {recursive: true});
  fs.mkdirSync(path.join(out, 'wiki', 'p'), {recursive: true});
  fs.writeFileSync(path.join(out, 'wiki', 'p', 'style.css'), STATIC_CSS);

  const { maps, pfmItems, pfmByKey, famKeys, regionKeys, regSlugs } = buildMaps(data);
  // 复用交互版 wiki.js 的渲染片段（问话表、强弱评价、提示原文等），保证静态页同源
  const { fns: wf, setD: setWikiD } = loadRenderers(['askTable', 'storyReplies', 'npcPower', 'skillTable', 'helpSkillArts', 'pfmCmd', 'money', 'pfmTable', 'skillMoves']);
  setWikiD(data);
  const askTableHtml = (n) => String(wf.askTable(n) || '').replace(/<div class="ask-sim">[\s\S]*?<\/div>/, '').replace(/<input\b[^>]*>/g, '')
    .replace(/href="#\/ask\/([^"]*)"/g, 'href="../../../search.html?q=$1"')
    .replace(/href="#\/([^"]*)"/g, 'href="../../../?g=' + gameId + '#/$1"');
  const toughOf = (exp) => { const T = data.tough; if (!T || !T.desc) return ''; if (exp < 500) return T.desc[0]; for (let i = 0; i < T.desc.length - 1; i++) if (exp >= T.exp[i] && exp < T.exp[i + 1]) return T.desc[i + 1]; return T.desc[T.desc.length - 1]; };
  const toughIdx = (exp) => { const T = data.tough; if (!T || !T.desc) return 0; return T.desc.indexOf(toughOf(exp)); };
  const promptRows = (list, cap) => list.slice(0, cap || 40).map((x) => '<tr><td>' + esc(x.t) + '</td><td class="n">' + Number(x.n || 1).toLocaleString('en-US') + '</td></tr>').join('') + '';
  const promptSection = (title, list, cap) => !list.length ? '' : '<h2>' + title + '（' + list.length + ' 条）</h2><div class="tw"><table><thead><tr><th>提示原文</th><th class="n">次数</th></tr></thead><tbody>' + promptRows(list, cap || 40) + '</tbody></table></div>' + (list.length > (cap || 40) ? '<p class="muted">另有 ' + (list.length - (cap || 40)) + ' 条，去<a href="' + rel(pagePath('room', Object.keys(data.rooms)[0] || ''), 'prompts/index.html') + '">提示原文索引</a>搜文件路径。</p>' : '');
  const atlasRegions = (buildAtlas(data).regions) || {};
  const regionOf = (f) => String(f || '').split('/')[2] || '';
  const regionName = (rk) => ((data.regions || {})[rk] || {}).name || rk || '';

  const pagePath = (kind, key) => 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html';
  const listPath = (name) => 'p/' + gameId + '/list/' + name;
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const href = (from, kind, key) => {
    if (!maps[kind] || !maps[kind][key]) return '';
    if (/^p\/[^/]+\/(skill|npc|item|room|fam|pfm)\//.test(from)) return '../' + KIND[kind].dir + '/' + maps[kind][key] + '.html';
    return rel(from, pagePath(kind, key));
  };
  const link = (from, kind, key, text) => {
    const h = href(from, kind, key);
    const label = text || key;
    return h ? '<a href="' + h + '">' + esc(label) + '</a>' : esc(label);
  };
  const named = (kind, key) => {
    const block = kind === 'npc' ? data.npcs : kind === 'item' ? data.items : kind === 'room' ? data.rooms : kind === 'skill' ? data.skills : {};
    if (kind === 'room' && block[key]) return block[key].s || key;
    return block[key] && block[key].name ? block[key].name : key.split('/').pop();
  };
  const rows = (pairs) => '<div class="tw"><table class="kv">' + pairs.filter((p) => p[1]).map((p) => '<tr><th>' + esc(p[0]) + '</th><td>' + p[1] + '</td></tr>').join('') + '</table></div>';
  const list = (items) => items.length ? '<ul>' + items.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '';
  const linkList = (items) => items.length ? '<ul class="linklist">' + items.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '';
  const table = (head, body, cls) => '<div class="tw"><table' + (cls ? ' class="' + cls + '"' : '') + '><thead><tr>' + head.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  const urls = [];
  const made = data.made || '';
  const add = (p) => urls.push(absUrl(p));

  const guideLink = (from, slugName, label) => '<a href="' + rel(from, 'guide/' + slugName + '.html') + '">' + esc(label) + '</a>';

  const helpRefs = (from, kind, key) => {
    const arr = opts.helpByEntity && opts.helpByEntity.get(kind + ':' + key);
    if (!arr || !arr.length) return '';
    return '<h2>帮助原文里提到</h2><p class="linklist">' + arr.slice(0, 14).map((x) => '<a href="' + rel(from, 'help/' + x.slug + '.html') + '">' + esc(x.t || x.k) + '</a>').join('') + '</p>';
  };
  const pfmLabel = (k) => (pfmByKey.get(k) ? pfmByKey.get(k).pfm.name : k);
  const pager = (from, kind, order, key, labelFn) => {
    const i = order.indexOf(key);
    if (i < 0) return '';
    const prev = i > 0 ? order[i - 1] : null, next = i < order.length - 1 ? order[i + 1] : null;
    if (!prev && !next) return '';
    const mk = (k, relAttr, pre, post) => {
      const r = href(from, kind, k);
      return r ? '<a href="' + r + '" rel="' + relAttr + '">' + pre + esc(labelFn(k)) + post + '</a>' : '';
    };
    return '<nav class="pager" aria-label="相邻条目">' + (prev ? mk(prev, 'prev', '← 上一项：', '') : '<span></span>') + '<span class="sp"></span>' + (next ? mk(next, 'next', '下一项：', ' →') : '<span></span>') + '</nav>';
  };
  const skillOrder = Object.entries(data.skills).sort((a, b) => (a[1].name || '').localeCompare(b[1].name || '', 'zh')).map(([k]) => k);
  const itemOrder = Object.entries(data.items).sort((a, b) => (a[1].name || '').localeCompare(b[1].name || '', 'zh')).map(([k]) => k);
  const pfmOrder = pfmItems.slice().sort((a, b) => ((data.skills[a.skillId] || {}).name || '').localeCompare((data.skills[b.skillId] || {}).name || '', 'zh') || a.pfm.name.localeCompare(b.pfm.name, 'zh')).map((x) => x.key);
  const npcOrder = [];
  {
    const by = new Map();
    for (const [k, n] of Object.entries(data.npcs)) {
      const fn = n.fam && n.fam.n && !n.randFam && maps.fam[n.fam.n] ? n.fam.n : '';
      if (!by.has(fn)) by.set(fn, []);
      by.get(fn).push([k, n]);
    }
    for (const fam of [...famKeys, '']) {
      const arr = (by.get(fam) || []).slice().sort((a, b) => (a[1].exp || 0) - (b[1].exp || 0));
      for (const [k] of arr) npcOrder.push(k);
    }
  }
  const roomOrder = [];
  {
    const inReg = new Set();
    for (const rk of regionKeys) {
      const rooms = (((data.regions || {})[rk] || {}).rooms || []).filter((f) => data.rooms[f])
        .sort((a, b) => (data.rooms[a].s || '').localeCompare(data.rooms[b].s || '', 'zh'));
      for (const f of rooms) { roomOrder.push(f); inReg.add(f); }
    }
    for (const f of Object.keys(data.rooms).sort((a, b) => (data.rooms[a].s || '').localeCompare(data.rooms[b].s || '', 'zh'))) if (!inReg.has(f)) roomOrder.push(f);
  }
  // 相关推荐用的轻量索引：同类武功 / 同类物品 / 同一房间的人物
  const byEnable = new Map();
  for (const [id, sk] of Object.entries(data.skills)) {
    for (const e of (sk.enable || [])) {
      if (!maps.skill[e]) continue;
      if (!byEnable.has(e)) byEnable.set(e, []);
      if (!byEnable.get(e).includes(id)) byEnable.get(e).push(id);
    }
  }
  for (const arr of byEnable.values()) arr.sort((a, b) => String(data.skills[a].name || a).localeCompare(String(data.skills[b].name || b), 'zh'));
  const itemsByKind = new Map();
  for (const [f, i] of Object.entries(data.items)) {
    const k = itemKind(i);
    if (!itemsByKind.has(k)) itemsByKind.set(k, []);
    itemsByKind.get(k).push(f);
  }
  for (const arr of itemsByKind.values()) arr.sort((a, b) => String(data.items[a].name || a).localeCompare(String(data.items[b].name || b), 'zh'));
  const npcsByRoom = new Map();
  for (const [f, n] of Object.entries(data.npcs)) {
    for (const r of ((n.at || []).slice(0, 1))) {
      if (!data.rooms[r]) continue;
      if (!npcsByRoom.has(r)) npcsByRoom.set(r, []);
      npcsByRoom.get(r).push(f);
    }
  }
  const recipeItems = new Set((data.recipes || []).map((r) => r.f));
  const recipeByF = new Map((data.recipes || []).map((r) => [r.f, r]));
  // NPC 能教的武功与最高等级（来自武功详情的 teach/learn/kt 反查）
  const npcTeach = new Map();
  for (const [sid, sk] of Object.entries(data.skills)) {
    for (const [kind, list] of [['teach', sk.teach || []], ['learn', sk.learn || []], ['kt', sk.kt || []]]) {
      for (const [nf, lv] of list) {
        if (!npcTeach.has(nf)) npcTeach.set(nf, []);
        npcTeach.get(nf).push({ id: sid, lv, kind });
      }
    }
  }
  for (const arr of npcTeach.values()) arr.sort((a, b) => b.lv - a.lv || a.id.localeCompare(b.id));

  const promptsByFile = new Map();
  for (const pr of (data.prompts || [])) for (const f2 of (pr.f || [])) { if (!promptsByFile.has(f2)) promptsByFile.set(f2, []); promptsByFile.get(f2).push(pr); }

  // ---------- 武功 ----------
  const cmpSlugs = new Set(Object.keys(cmpPagesOf(data)));
  for (const [id, s] of Object.entries(data.skills)) {
    const p = pagePath('skill', id);
    const enable = (s.enable || []).map((x) => named('skill', x));
    const masters = (s.teach || []).filter(([f])=>data.npcs[f]?.teach);
    const teach = masters.slice(0, 40).map(([f, lv]) => link(p, 'npc', f, named('npc', f)) + ' 最高 ' + lv + ' 级');
    const learn = (s.learn || []).slice(0, 20).map(([f, lv]) => link(p, 'npc', f, named('npc', f)) + ' 最高 ' + lv + ' 级');
    const kt = (s.kt || []).slice(0, 20).map(([f, lv]) => link(p, 'npc', f, named('npc', f)));
    const books = (s.books || []).map((b) => link(p, 'item', b, named('item', b)));
    const pfm = (s.pfm || []).map((pf, j) => {
      if (!pf.name) return '';
      const pk = pf.key || id + '/' + (pf.id || ('p' + j));
      const nm = link(p, 'pfm', pk, pf.name);
      return nm + (pf.k ? '（' + esc(pf.k) + '）' : '') + ((pf.req || []).length ? '：' + esc(pf.req.join('、')) : '');
    }).filter(Boolean);
    const desc = cut(s.name + '（' + id + '）：书剑江湖' + (s.type === 'knowledge' ? '知识' : (s.type === 'martial' ? '武学' : (s.type || '武学'))) +
      (enable.length ? '，可激发为' + enable.join('、') : '') + (teach.length ? '，' + masters.length + ' 位收徒者有此武功' : '') +
      (books.length ? '，有秘籍可读' : '') + ((s.pfm || []).filter((x) => x.name).length ? '，' + s.pfm.filter((x) => x.name).length + ' 个绝招' : '') +
      ((s.kt || []).length ? '，' + s.kt.length + ' 位有特殊传授条件' : '') +
      ((s.learn || []).length ? '，' + s.learn.length + ' 位不收徒也能请教' : '') + '。', 180);
    // 哪些门派的人会教
    const famSet = new Map();
    for (const [f] of masters) {
      const n = data.npcs[f];
      const fn = n && n.fam && n.fam.n;
      if (fn && maps.fam[fn]) famSet.set(fn, (famSet.get(fn) || 0) + 1);
    }
    const famLinks = [...famSet.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([fn, c]) => link(p, 'fam', fn, fn) + '<span class="muted"> ' + c + ' 人</span>');
    const acq = data.skillAcquire && data.skillAcquire[id];
    const ACQ_LABEL = { obtainable: '可获取', quest: '仅师门随机传功', none: '无玩家入口' };
    const TYPE_LABEL = { martial: '武学', knowledge: '知识', art: '艺术', technic: '技艺', fly: '飞行', poison: '毒技', special: '特技' };
    const acqHtml = acq ? '<h2>获取方式（逐条核对：' + esc(ACQ_LABEL[acq.cat] || acq.cat) + '）</h2><div class="note">' + acq.detail +
      ((acq.files && acq.files.length) ? '<p class="muted">依据：' + acq.files.map((f) => '<code>' + esc(f) + '</code>').join('、') + '</p>' : '') +
      '</div><p class="muted">完整说明见' + guideLink(p, 'skill-acquire', '62 门武功获取方式核对') + '。</p>' : '';
    const relSkills = [];
    for (const e of (s.enable || [])) for (const id2 of (byEnable.get(e) || [])) if (id2 !== id && !relSkills.includes(id2)) relSkills.push(id2);
    const relSkillHtml = relSkills.length ? '<h2>同类武功</h2><p class="linklist">' + relSkills.slice(0, 12).map((x) => link(p, 'skill', x, named('skill', x))).join(' ') + '</p>' +
      '<p class="muted">按可激发栏位找同类武功，更多路线见<a href="' + rel(p, 'training/index.html') + '">武学修炼与门派进阶全书</a>。</p>' : '';
    // 练习／演练门槛、招式表与内功线索（st 字段）
    const st0 = s.st || {};
    const COST_K = { qi: '气血', jing: '精', neili: '内力', jingli: '精力' };
    const stRows = [['学的门槛', (st0.learn || []).length ? esc(st0.learn.join('；')) : ''],
      ['练的门槛', (st0.prac || []).length ? esc(st0.prac.join('；')) : ''],
      ['练一次花', st0.cost ? esc(Object.entries(st0.cost).map(([k, v]) => (COST_K[k] || k) + ' ' + v).join('、')) : ''],
      ['不能学', st0.nolearn ? '源码只允许学或用：<code>learn</code>／绝招，不能靠练习涨' : ''],
      ['不能练', st0.noprac ? '源码标了 <code>noprac</code>：不能 <code>practice</code>' : ''],
      ['内力加成', st0.ni ? '每级给内力上限加成：<code>' + esc(st0.ni) + '</code>' : ''],
      ['兼容内功', st0.vf === 'any' ? '不拦：任何内功都能接着学' : Array.isArray(st0.vf) && st0.vf.length ? '会了这门内功后，再学别的内功只放行：' + st0.vf.map((x) => link(p, 'skill', x, named('skill', x))).join('、') : '']];
    const stHtml0 = stRows.some((x) => x[1]) ? '<h2>学习与练习门槛（源码）</h2>' + rows(stRows) +
      '<p class="muted">门槛从源码 <code>valid_learn</code> / <code>practice_skill</code> 读出；「（有效）」指激发后的有效等级。完整规则见' + guideLink(p, 'train', '修炼与练功') + '和<a href="' + rel(p, 'rule/exp.html') + '">武功等级怎么涨</a>。</p>' : '';
    const acts = st0.act || [];
    const moveCols = ['damage', 'force', 'attack', 'dodge', 'parry'].filter((k) => acts.some((x) => x[k] != null));
    const MH = { damage: 'damage%', force: 'force%', attack: '命中', dodge: '躲闪', parry: '招架' };
    const moveHtml = acts.length ? '<h2 id="moves">招式数值（' + acts.length + ' 招）</h2>' +
      '<div class="tw"><table><thead><tr><th class="n">lvl</th><th>招式</th>' + moveCols.map((k) => '<th class="n">' + MH[k] + '</th>').join('') + '<th>类型</th></tr></thead><tbody>' +
      acts.map((x) => '<tr><td class="n">' + (x.lvl == null ? '—' : x.lvl) + '</td><td>' + esc(x.n || '—') + '</td>' +
        moveCols.map((k) => '<td class="n">' + (x[k] == null ? '—' : x[k] + (k === 'damage' || k === 'force' ? '%' : '')) + '</td>').join('') +
        '<td>' + esc(x.t || '') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="muted">来自源码静态 action 表；普通命中里 damage／force 是比例加成，不是最终伤害点数。全部武功的招式汇总见<a href="' + rel(p, 'rule/moves.html') + '">招式数值总表</a>。</p>' : '';
    const sameName = Object.entries(data.skills).filter(([k2, s2]) => k2 !== id && s2.name === s.name);
    const sameNameHtml = sameName.length ? '<h2>同名的另一门武功</h2><p class="muted">源码里还有 ' + sameName.length + ' 门武功同样叫「' + esc(s.name) + '」，但 id、会教的人和秘籍是分开的，不是同一门：</p><p class="linklist">' + sameName.map(([k2]) => link(p, 'skill', k2, named('skill', k2)) + ' <code>' + esc(k2) + '</code>').join(' ') + '</p>' : '';
    const skillPrompts = promptsByFile.get('/kungfu/skill/' + id) || [];
    const skillSubPrompts = [];
    const basePath = '/kungfu/skill/' + id + '/';
    for (const [k2, arr] of promptsByFile) if (k2.startsWith(basePath)) for (const pr of arr) if (!skillSubPrompts.includes(pr)) skillSubPrompts.push(pr);
    const allSkillPrompts = [...new Set([...skillPrompts, ...skillSubPrompts])];
    const helpArts = (wf.helpSkillArts ? String(wf.helpSkillArts(id, s) || '') : '').replace(/href="#\/find\/([^"]*)"/g, (m, q) => 'href="' + rel(p, 'search.html?q=' + q) + '"').replace(/href="#\/([a-z]+)\/([^"]*)"/g, (m, k, rest) => 'href="' + rel(p, '?g=' + gameId + '#/' + k + '/' + rest) + '"').replace(/href="#\/([a-z]+)"/g, (m, k) => 'href="' + rel(p, '?g=' + gameId + '#/' + k) + '"');
    const body = '<h1>' + esc(s.name) + '</h1><p class="lead">' + esc(s.name+'属于'+(s.type==='knowledge'?'知识类技能':'江湖武学')+'。'+(enable.length?'可用于'+enable.join('、')+'。':'')+(masters.length?'传授记录中可以找到'+masters.slice(0,3).map(([f])=>data.npcs[f].name).join('、')+'。':'')) + '</p>' +
      '<p><a href="' + rel(p, 'archive/art-'+s.pageSlug+'.html') + '">武学大典 · 出招原文与人物记录</a></p>' +
      rows([['类型', esc(s.type === 'knowledge' ? '知识' : (s.type === 'martial' ? '武学' : (s.type || '武学')))], ['可激发为', enable.map(esc).join('、')],
        ['绝招', (s.pfm || []).filter((x) => x.name).length + ' 个'], ['有此武功的收徒者', masters.length + ' 位'],
        ['源码', srcAnchor('/kungfu/skill/' + id + '.c', 'kungfu/skill/' + id + '.c')],
        ['修炼全书', '<a href="' + rel(p, 'training/index.html') + '">武学修炼与门派进阶全书</a>'],
        ['所在列表', '<a href="' + rel(p, listPath('skills.html')) + '">全部武功</a>']]) + acqHtml + stHtml0 + moveHtml +
      (famLinks.length ? '<h2>哪些门派的人会教</h2><p class="linklist">' + famLinks.join(' ') + '</p>' : '') +
      (teach.length ? '<h2>谁会教</h2>' + list(teach) : '') +
      (learn.length ? '<h2>不收徒也能请教</h2>' + list(learn) : '') +
      (id==='jiuyin-shengong' ? '<h2>传授条件</h2><p>黄裳要求光明磊落且为大宗师，九阴神功达到 180 级后不再传授。</p>'+list(kt) : kt.length ? '<h2>做完任务才会教</h2>' + list(kt) : '') +
      (books.length ? '<h2>秘籍</h2>' + list(books) + '<p class="muted">读书的条件和读法见' + guideLink(p, 'books', '秘籍与读书') + '。</p>' : '') +
      (data.journeys?.[id] ? '<p>' + guideLink(p, 'path-' + id, '查看分步攻略与通行条件') + '</p>' : '') +
      (pfm.length ? '<h2>绝招</h2>' + list(pfm) + '<p class="muted">绝招用法见' + guideLink(p, 'pfms', '绝招总览') + '。</p>' : '') +
      (helpArts ? '<h2>游戏里的说法</h2>' + helpArts : '') +
      promptSection('这门功夫的提示原文', allSkillPrompts, 40) +
      sameNameHtml +
      relSkillHtml +
      pager(p, 'skill', skillOrder, id, (k) => named('skill', k)) + helpRefs(p, 'skill', id) +
      '<h2>在交互百科里</h2><p class="linklist"><a href="' + rel(p, '?g=' + gameId + '#/skill/' + encodeURIComponent(id)) + '">打开武功详情</a>' +
      (cmpSlugs.has(id) ? '<a href="' + rel(p, 'cmp/' + id + '.html') + '">武功对比</a>' : '') + '</p>' +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/skill/' + encodeURIComponent(id)) + '">在百科里打开这一页 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: s.name + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    const ldCourse = { '@context': 'https://schema.org', '@type': 'Course', name: s.name, description: cut(desc, 200), inLanguage: 'zh-CN', url: absUrl(p), provider: { '@type': 'Organization', name: '书剑江湖百科' } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: s.name, desc, made,
      crumbs: [{name: '书剑江湖百科', to: ''}, {name: '武功', to: listPath('skills.html')}, {name: s.name}],
      body, jsonLd: [ld, ldCourse],
    }));
    add(p);
  }

  // ---------- 人物 ----------
  for (const [f, n] of Object.entries(data.npcs)) {
    const p = pagePath('npc', f);
    const at = (n.at || []).map((x) => link(p, 'room', x, named('room', x)));
    const teach = (npcTeach.get(f) || []).filter((x) => x.kind === 'teach' && data.skills[x.id]).map((x) => link(p, 'skill', x.id, named('skill', x.id)) + ' 最高 ' + x.lv + ' 级');
    const learnOnly = (npcTeach.get(f) || []).filter((x) => x.kind !== 'teach' && data.skills[x.id]).map((x) => link(p, 'skill', x.id, named('skill', x.id)) + (x.kind === 'kt' ? '（任务后）' : '') + ' 最高 ' + x.lv + ' 级');
    const sell = (n.sell || []).slice(0, 30).map((x) => link(p, 'item', x, named('item', x)));
    const drop = (n.drop || []).slice(0, 30).map((x) => link(p, 'item', x, named('item', x)));
    const famName = n.fam && n.fam.n;
    const desc = cut(n.name + (n.title ? '（' + n.title + '）' : '') + (n.nick ? '「' + n.nick + '」' : '') + '：书剑江湖' + (famName ? famName + '人物' : '人物') +
      (at.length ? '，常在' + (n.at || []).map((x) => named('room', x)).slice(0, 2).join('、') : '') +
      (teach.length ? '，可教 ' + teach.length + ' 门武功' : '') +
      (n.long ? '。' + cut(n.long, 80) : (n.rc && n.rc.req && n.rc.req.length ? '。拜师条件：' + n.rc.req.map((r) => r.t).filter(Boolean).slice(0, 2).join('；') : '')) + '。', 180);
    const famCell = famName ? (maps.fam[famName] ? link(p, 'fam', famName, famName) : esc(famName)) : '';
    // 同一门派其他人物
    const siblings = famName && data.fams && data.fams[famName] ? data.fams[famName].filter((x) => x !== f && data.npcs[x]).slice(0, 30) : [];
    const stance = typeof n.shen === 'number' ? (n.shen > 0 ? '正派' : n.shen < 0 ? '邪派' : '中立') : '';
    const rcreq = ((n.rc && n.rc.req) || []).map((r) => r && r.t).filter(Boolean);
    const learnSk = (n.learnSk || []).map((x) => link(p, 'skill', x, named('skill', x)));
    const randAt = (n.randAt || []).map((x) => link(p, 'room', x, named('room', x)));
    const guardHtml = n.guard && n.guard.rooms && n.guard.rooms.length
      ? '<h2>守门</h2><p class="muted">带 <code>F_GUARDER</code>：在下列房间离开时会按门派拦路（本门放行，当前门派和出生门派都对不上就拒绝）。</p><ul>' +
        n.guard.rooms.map((g) => '<li>' + link(p, 'room', g.f, named('room', g.f)) + (g.d && g.d.length ? '：' + g.d.map((d) => esc(DIRS[d] || d)).join('、') + ' 方向' : '') + '</li>').join('') + '</ul>'
      : '';
    const chatHtml = (n.chat || []).length ? '<h2>他会念叨的话</h2><ul class="plainlist">' + n.chat.map((c) => '<li>「' + esc(c) + '」</li>').join('') + '</ul>' : '';
    // 同名的另一个人
    const nameSibs = Object.entries(data.npcs).filter(([f2, n2]) => f2 !== f && n2.name === n.name);
    const sibHtml = nameSibs.length ? '<h2>同名的另一个人（' + nameSibs.length + '）</h2><p class="muted">资料里有 ' + nameSibs.length + ' 个同名 NPC，身份和位置可能不同：</p><p class="linklist">' + nameSibs.map(([f2, n2]) => link(p, 'npc', f2, n2.title ? n2.name + '（' + n2.title + '）' : n2.name)).join(' ') + '</p>' : '';
    // 问他的话 / 能引出的事 / 提示原文
    let askHtml = '';
    try { askHtml = askTableHtml(n); } catch (e) { askHtml = ''; }
    const storyHtml = (n.story || []).length ? '<h2>能引出的事（' + n.story.length + '）</h2><div class="tw"><table><thead><tr><th>条件</th><th>要什么 / 给什么</th></tr></thead><tbody>' + n.story.map((st) => {
      const cond = (st.cond || []).length ? '要' + esc(st.cond.join('、')) : '不限条件';
      const bits = [];
      if (st.kind === 'give' && st.ob) bits.push('收 ' + (data.items[st.ob] ? link(p, 'item', st.ob, named('item', st.ob)) : '<code>' + esc(String(st.ob).split('/').pop()) + '</code>'));
      const replies = wf.storyReplies(st);
      if (replies) bits.push(replies);
      if ((st.gifts || []).length) bits.push('给 ' + st.gifts.map((g) => data.items[g] ? link(p, 'item', g, named('item', g)) : '<code>' + esc(g) + '</code>').join('、'));
      if ((st.learn || []).length) bits.push('教 ' + st.learn.map(esc).join('、'));
      return '<tr><td>' + cond + '</td><td>' + (bits.join('；') || '<span class="muted">动作见剧情线</span>') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '';
    const npcPrompts = promptsByFile.get(f) || [];
    const powerHtml = n.exp ? (() => {
      const top = Object.entries(n.sk || {}).filter(([k]) => data.skills[k] && data.skills[k].type === 'martial').sort((a, b) => b[1] - a[1]).slice(0, 3);
      const rank = Object.values(data.npcs).filter((x) => x.exp > n.exp).length + 1;
      return rows([['游戏里看他', '<b>' + esc(toughOf(n.exp)) + '</b>（look 他时显示的评价，第 ' + (toughIdx(n.exp) + 1) + ' / ' + ((data.tough && data.tough.desc) || []).length + ' 档' + (n.expRange ? '，按本次抓到的那次数值' : '') + '）'],
        ['经验排名', '全部 ' + Object.keys(data.npcs).length + ' 个 NPC 里第 ' + rank + ' · <a href="' + rel(p, 'tool/power.html') + '">同档的人</a>' + (n.expRange ? '（按本次抓到的经验排）' : '')],
        ['最拿手', top.map(([k, v]) => link(p, 'skill', k, named('skill', k)) + ' ' + v).join('、') + (top.some(([k]) => n.skRange && n.skRange[k]) ? '（按本次抓到的等级排，实际等级见下面的区间）' : '')]]) ;
    })() : '<p class="muted">源码没有给这个人战斗经验，属于非战斗人物（商人、路人或任务 NPC），不是数据缺失。</p>';
    const skRows = Object.entries(n.sk || {}).sort((a, b) => b[1] - a[1]);
    const skillHtml = skRows.length ? '<div class="tw"><table><thead><tr><th>武功</th><th class="n">等级</th></tr></thead><tbody>' + skRows.map(([k, v]) => '<tr><td>' + link(p, 'skill', k, named('skill', k)) + '</td><td class="n">' + ((n.skRange && n.skRange[k]) ? (n.skRange[k][0] + '–' + n.skRange[k][1]) : String(v)) + ' 级</td></tr>').join('') + '</tbody></table></div>' + (skRows.some(([k]) => n.skRange && n.skRange[k]) ? '<p class="muted">带区间的武功等级是每次生成时 random() 出来的。</p>' : '') : '';
    const sellPriceHtml = (x) => { const v = n.sellPrice && n.sellPrice[x] != null ? n.sellPrice[x] : ((data.items[x] || {}).value || 0); return wf.money ? String(wf.money(v) || '—') : esc(String(v)); };
    const sellHtml = (n.sell || []).length ? '<div class="tw"><table><thead><tr><th>卖的东西</th><th class="n">价格</th></tr></thead><tbody>' + n.sell.slice(0, 60).map((x) => '<tr><td>' + link(p, 'item', x, named('item', x)) + '</td><td class="n">' + sellPriceHtml(x) + '</td></tr>').join('') + '</tbody></table></div>' + (n.sellMissing ? '<p class="muted">源码里还登记了 ' + n.sellMissing + ' 样货，但物品文件已经找不到；游戏里的伙计也会跳过这些，实际买不到。</p>' : '') : '';
    const invList = n.inv || [], invNpcList = n.invNpc || [];
    const invHtml = (invList.length || invNpcList.length || n.invMissing) ? ((invList.length ? '<p class="linklist">' + [...new Set(invList)].map((x) => link(p, 'item', x, named('item', x))).join(' ') + '</p>' : '') + (invNpcList.length ? '<p class="muted">随身还带着（NPC）：' + invNpcList.map((x) => link(p, 'npc', x, named('npc', x))).join('、') + '</p>' : '') + (n.invMissing ? '<p class="muted">另有 ' + n.invMissing + ' 件随身物品对不上资料。</p>' : '')) : '';
    const dropFb = Object.entries(data.items).filter(([, it]) => (it.fuben || []).some((x) => x.f.replace(/\.c$/, '') === f));
    const dropHtml = (n.drop || []).length ? '<div class="tw"><table><thead><tr><th>掉落</th><th>条件</th></tr></thead><tbody>' + n.drop.map((i) => '<tr><td>' + link(p, 'item', i, named('item', i)) + '</td><td class="muted">' + esc((n.dropCond || {})[i] || '打倒后必掉') + '</td></tr>').join('') + '</tbody></table></div>' : (dropFb.length ? '<p class="muted">副本 random_ob 名单里的随机掉落：</p>' + dropFb.map(([k, it]) => '<div>' + link(p, 'item', k, named('item', k)) + ' <span class="muted">' + ((it.fuben.find((x) => x.f.replace(/\.c$/, '') === f) || {}).chance || '') + '%</span></div>').join('') : '');
    const randGivesHtml = Array.isArray(n.randGives) && n.randGives.length ? '<p class="linklist">' + n.randGives.map((o) => link(p, 'item', o, named('item', o))).join(' ') + '</p><p class="muted">源码里这个人会从这批物品中随机取一件；触发条件、次数和概率看问话／剧情或对应文件。</p>' : '';
    const body = '<h1>' + esc(n.name) + '</h1><p class="lead">' + esc(n.name+(famName&&!n.randFam?'出自'+famName:'在江湖中留有一份人物记录')+'。'+(n.at.length?'常驻地点有'+n.at.map(k=>data.rooms[k]?.s||k).join('、')+'。':'')+(n.sell.length?'货单上列有'+n.sell.length+'种物品。':'')) + (n.nick ? ' 绰号「' + esc(n.nick) + '」。' : '') + '</p>' +
      '<p><a href="' + rel(p, 'archive/people.html') + '">江湖人物志</a>' +
      (n.story?.length ? ' · <a href="' + rel(p,'archive/encounters.html') + '#' + n.pageSlug + '">人物支线</a>' : '') +
      (n.long ? ' · <a href="' + rel(p, 'archive/faces.html') + '#' + n.pageSlug + '">人物白描</a>' : '') +
      (n.chat?.length ? ' · <a href="' + rel(p, 'archive/voices.html') + '#' + n.pageSlug + '">闲言碎语</a>' : '') + '</p>' +
      (ties.has(f) ? '<h2>人物原文中的亲属与师承</h2>' + list(ties.get(f).map(x=>esc(x.label)+' · '+link(p,'npc',x.to,named('npc',x.to))+'　「'+esc(x.evidence)+'」')) : '') +
      rows([['门派', famCell], ['立场', stance], ['性别', esc(n.gender)], ['年龄', n.age ? String(n.age) : ''],
        ['经验', n.exp ? Number(n.exp).toLocaleString('en-US') : ''], ['气血', n.qi ? String(n.qi) : ''], ['精神', n.jing ? String(n.jing) : ''], ['内力', n.neili ? String(n.neili) : ''],
        ['收徒', n.teach && n.fam ? '可以拜师：<code>apprentice ' + esc(n.id || f.split('/').pop()) + '</code>' : ''],
        ['拜师条件', rcreq.length ? esc(rcreq.join('；')) : ''],
        ['不拜师能学', learnSk.length ? learnSk.join('、') + ' <span class="muted">（' + esc(n.learnGate ? '只传' + (n.learnGate === '同门' ? '同门' : n.learnGate) : 'recognize_apprentice 放行') + '）</span>' : ''],
        ['源码', srcAnchor(f, f)],
        ['所在列表', '<a href="' + rel(p, listPath('npcs.html')) + '">全部人物</a>' + (famName && maps.fam[famName] ? ' · <a href="' + rel(p, listPath('npcs-' + maps.fam[famName] + '.html')) + '">' + esc(famName) + '人物列表</a>' : '')]]) +
      (at.length ? '<h2>在哪</h2>' + list(at) : '') +
      (randAt.length ? '<h2>随机刷新位置</h2><p class="muted">这些房间每次加载从名单里随机刷出，不是固定位置。</p>' + list(randAt) : '') +
      (teach.length ? '<h2>收徒教什么</h2>' + list(teach) + '<p class="muted">拜师和收徒条件见' + guideLink(p, 'fams-learn', '门派与拜师') + '。</p>' : '') +
      (learnOnly.length ? '<h2>不收徒也能请教</h2>' + list(learnOnly) : '') +
      (sell.length ? '<h2>卖什么</h2>' + list(sell) : '') +
      (drop.length ? '<h2>会掉什么</h2>' + list(drop) : '') +
      (n.long ? '<h2 id="desc">描述</h2><p>' + esc(n.long) + '</p>' : '<a href="'+rel(p,'archive/evidence.html')+'#npc-'+n.pageSlug+'">未导出外貌 · 查校勘</a>') +
      (askHtml ? '<h2>问他的话</h2>' + askHtml : '') +
      storyHtml + chatHtml + guardHtml +
      (npcPrompts.length ? promptSection('这个人的提示原文', npcPrompts, 30) : '') +
      sibHtml +
      '<h2>强弱</h2>' + powerHtml +
      (skillHtml ? '<h2>武功</h2>' + skillHtml : '') +
      (sellHtml ? '<h2>出售</h2>' + sellHtml : '') +
      (invHtml ? '<h2>身上带着</h2>' + invHtml : '') +
      (dropHtml ? '<h2>倒下会掉</h2>' + dropHtml : '') +
      (randGivesHtml ? '<h2>他会随机给的东西</h2>' + randGivesHtml : '') +
      (siblings.length ? '<h2>同一门派的其他人物</h2>' + linkList(siblings.map((x) => link(p, 'npc', x, named('npc', x)))) : '') +
      ((n.story || []).length || (n.qa || []).length ? '<p class="muted">问话与剧情：' + ((n.story || []).length ? '<a href="' + rel(p, 'story/lines.html#' + hashSlug(f, 'line')) + '">人物剧情线里这一条</a>' : '') +
        ((n.qa || []).length ? (((n.story || []).length ? ' · ' : '')) + '<a href="' + rel(p, 'talk/region-' + (regSlugs[regionOf((n.at || [])[0] || (n.randAt || [])[0] || '')] || slug(regionOf((n.at || [])[0] || (n.randAt || [])[0] || '')) || 'other') + '.html#npc-' + hashSlug(f, 'talk')) + '">问话与回答（' + n.qa.length + ' 条）</a> · <a href="' + rel(p, '?g=' + gameId + '#/line/' + encodeURIComponent(f)) + '">交互版剧情线</a>' : '') + '</p>' : '') +
      (() => {
        const room0 = (n.at || [])[0];
        const same = room0 ? (npcsByRoom.get(room0) || []).filter((x) => x !== f).slice(0, 12) : [];
        return same.length ? '<h2>同一地点的人物</h2><p class="linklist">' + same.map((x) => link(p, 'npc', x, named('npc', x))).join(' ') + '</p>' : '';
      })() +
      pager(p, 'npc', npcOrder, f, (k) => named('npc', k)) +
      '<h2>在交互百科里</h2><p class="linklist"><a href="' + rel(p, '?g=' + gameId + '#/npc/' + encodeURIComponent(f)) + '">打开人物详情</a>' +
      (famName && maps.fam[famName] ? '<a href="' + rel(p, '?g=' + gameId + '#/fam/' + encodeURIComponent(famName)) + '">门派页</a>' : '') + '</p>' +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/npc/' + encodeURIComponent(f)) + '">在百科里打开这一页 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: n.name + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    const ldPerson = { '@context': 'https://schema.org', '@type': 'Person', name: n.name, ...(n.nick ? { alternateName: n.nick } : {}), ...(n.title ? { jobTitle: n.title } : {}), ...(n.long ? { description: cut(n.long, 200) } : {}), url: absUrl(p) };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: n.name, desc, made,
      crumbs: [{name: '书剑江湖百科', to: ''}, {name: '人物', to: listPath('npcs.html')}, {name: n.name}],
      body, jsonLd: [ld, ldPerson],
    }));
    add(p);
  }

  // ---------- 物品 ----------
  const clearSet = new Set(((data.myth || {}).clear || {}).items || []);
  const deadBookNotes = data.deadBookNotes || {};
  const sceneNotes = data.itemSceneNotes || {};
  const sceneNoteHtml = (from, html) => String(html || '');
  const mallList = (data.mall && data.mall.items) || [];
  const mallByPath = new Map(mallList.map((x) => [String(x.id || '').replace(/\.c$/, ''), x]));
  const sourceGroups = makeItemSources(data, (from, kind, key) => link(from, kind, key, named(kind, key)));
  for (const [f, i] of Object.entries(data.items)) {
    const p = pagePath('item', f);
    const sold = (i.sold || []).slice(0, 30).map((x) => link(p, 'npc', x, named('npc', x)));
    const found = (i.found || []).slice(0, 30).map((x) => link(p, 'room', x, named('room', x)));
    const drop = (i.drop || []).slice(0, 30).map((x) => link(p, 'npc', x, named('npc', x)));
    const orig = (i.orig || []).slice(0, 20).map(([k, x]) => (KIND[k] ? link(p, k, x, named(k, x)) : esc(x)));
    const bk = i.book;
    const desc = cut(i.name + '：书剑江湖' + (bk ? '秘籍' : itemKind(i)) + (i.value ? '，价值 ' + i.value : '') + (i.w ? '，重 ' + i.w : '') +
      (bk ? '，可读到 ' + bk.min + '–' + bk.max + ' 级' : '') + (i.dmg ? '，伤害 ' + i.dmg.join('–') : '') + (i.arm != null ? '，护甲 ' + i.arm : '') +
      (i.long ? '。' + cut(i.long, 80) : (i.ids && i.ids.length ? '，游戏 id：' + i.ids.join(' / ') : '')) + '。', 180);
    const bkRow = bk ? ('可读 ' + bk.min + '–' + bk.max + ' 级' + (bk.exp ? '，需经验 ' + Number(bk.exp).toLocaleString('en-US') : '') +
      (bk.s && data.skills[bk.s] ? '（' + link(p, 'skill', bk.s, named('skill', bk.s)) + '）' : '')) : '';
    const itemBookLinks = ['<a href="' + rel(p, 'item/where.html#src-' + hashSlug(f, 'isrc')) + '">来源索引</a>', '<a href="' + rel(p, 'item/index.html') + '">物品获取全书</a>'];
    if ((i.sold || []).length) itemBookLinks.push('<a href="' + rel(p, 'item/shops.html') + '">商店清单</a>');
    if (bk) itemBookLinks.push('<a href="' + rel(p, 'item/books.html') + '">秘籍读书表</a>');
    if (recipeItems.has(f)) itemBookLinks.push('<a href="' + rel(p, 'item/craft.html') + '">配方与采集</a>');
    const relItems = (itemsByKind.get(itemKind(i)) || []).filter((x) => x !== f).slice(0, 12);
    const relItemHtml = relItems.length ? '<h2>同类物品</h2><p class="linklist">' + relItems.map((x) => link(p, 'item', x, named('item', x))).join(' ') + '</p>' : '';
    const body = '<h1>' + esc(i.name) + '</h1><p class="lead">' + esc(i.name+'是书剑里的一种'+(bk?'秘籍':itemKind(i)==='其他'?'物件':itemKind(i))+'。'+(i.sold.length?'可以在'+i.sold.slice(0,3).map(k=>data.npcs[k]?.name||k).join('、')+'的货单上找到。':i.carried.length?'携带者包括'+i.carried.slice(0,3).map(k=>data.npcs[k]?.name||k).join('、')+'。':cut(i.long,60))) + '</p>' +
      '<p><a href="' + rel(p,'archive/'+cabinet(f,i)+'.html')+'#'+i.pageSlug+'">器物馆 · 查阅同类藏品</a></p>' +
      rows([['游戏 id', (i.ids || []).map(esc).join('、')], ['价值', i.value ? String(i.value) : ''], ['重量', i.w != null ? String(i.w) : ''],
        ['类别', esc(itemKind(i))], ['武器伤害', i.dmg ? i.dmg.join('–') : ''], ['护甲', i.arm != null ? String(i.arm) : ''],
        ['读书', bkRow], ['食物/饮水', i.food ? String(i.food) : (i.water ? '可装水' : '')],
        ['获取方式', itemBookLinks.join(' · ')],
        ['源码', srcAnchor(f, f)],
        ['所在列表', '<a href="' + rel(p, listPath('items.html')) + '">全部物品</a>']]) +
      (clearSet.has(f) ? '<div class="note">这件东西在每天 <b>18:00</b> 的特殊物品清理名单里：直接放在玩家背包第一层会被守护进程 <code>autonpc</code> 删掉。详见' + guideLink(p, 'clean-1800', '18:00 清包说明') + '。</div>' : '') +
      (() => { const m = mallByPath.get(f); return m ? '<div class="note">元宝商城商品：' + esc(m.name || i.name) + '，' + (m.noShop ? '不摆出来' : '商城列表可见') + '，' + (m.yuanbao != null ? m.yuanbao + ' 元宝' : '价格见商城') + '。' + (m.bind ? '绑定买家。' : '') + '</div>' : ''; })() +
      (deadBookNotes[f] ? '<div class="note">零引用秘籍核对：' + esc(deadBookNotes[f]) + '</div>' : '') +
      (sceneNotes[f] ? '<div class="note"><b>怎么拿到（源码核对）</b>：' + sceneNoteHtml(p, sceneNotes[f]) + '</div>' : '') +
      (i.baseUnit ? '<p>基础单位　'+esc(i.baseUnit)+(i.unit==='Щ'?'　<a href="'+rel(p,'archive/versions.html')+'">原字段 Щ 的由来</a>':'')+'</p>':'') +
      (i.long ? '<h2 id="desc">描述</h2><p>' + esc(i.long) + '</p>' : '') +
      (() => {
        const gs = sourceGroups(f, i, p, 30);
        if (gs.length) return '<h2>来源</h2>' + list(gs.map((g) => '<b>' + esc(g.label) + '</b>：' + g.links.join('、') + (g.more ? ' 等 ' + g.more + ' 处' : '')));
        return orig.length ? '<h2>来源</h2>' + list(orig) : '';
      })() +
      (bk ? '<p class="muted">读书的条件和读法见' + guideLink(p, 'books', '秘籍与读书') + '。</p>' : '') +
      (i.med ? '<h2>药效（源码）</h2><ul class="plainlist">' + medBits(i.med).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul><p class="muted">按 <code>do_effect()</code> 里的字面值整理；完整丹药表见<a href="' + rel(p, 'rule/medicine.html') + '">丹药与药效</a>。</p>' : '') +
      ((i.box || []).length ? '<h2>打开会得到什么</h2><p class="muted">箱子的打开函数里写死了一份名单，每次从里面随机取一件。</p><p class="linklist">' + i.box.map((x) => link(p, 'item', x, named('item', x)) || '<code>' + esc(x) + '</code>').join(' ') + '</p>' : '') +
      ((i.acts || []).length ? '<h2>能打什么命令</h2><p class="linklist">' + i.acts.map((a) => '<code>' + esc(a) + '</code>').join(' ') + '</p>' : '') +
      ((i.flags || []).length ? '<h2>不能做的事</h2><div class="tw"><table><thead><tr><th>限制</th><th>源码说明</th></tr></thead><tbody>' +
        i.flags.map((x) => '<tr><td><b>' + esc(FLAG_K[x.k] || x.k) + '</b></td><td class="muted">' + (x.why ? esc(x.why) : '源码只标了 <code>' + esc(x.k) + '</code>') + '</td></tr>').join('') + '</tbody></table></div>' : '') +
      ((i.fuben || []).length ? '<h2>副本掉落</h2><div class="tw"><table><thead><tr><th>来源</th><th class="n">概率</th></tr></thead><tbody>' +
        i.fuben.map((x) => '<tr><td>' + esc(x.n) + '<br><span class="muted"><code>' + esc(x.f) + '</code> · ' + (x.kind === 'chest' ? '宝箱' : 'NPC') + '</span></td><td class="n">' + (x.chance ? x.chance + '%' : '—') + '</td></tr>').join('') + '</tbody></table></div>' : '') +
      (i.questSpawn ? '<h2>任务生成</h2><p class="muted">' + esc(i.questSpawn === 'search' ? '寻找物品任务' : i.questSpawn === 'deliver' ? '送货任务' : i.questSpawn === 'explore' ? '探索任务' : '任务') + '的守护进程会创建这件任务物品。</p>' : '') +
      (i.dyn ? '<h2>动态产出</h2><p class="muted">' + esc(i.dyn.how || '按源码随机生成') + '（源码 <code>' + esc(i.dyn.f || '') + '</code>）。</p>' : '') +
      (i.killGive ? '<h2>打倒他会交出来</h2><p class="muted">打倒 ' + link(p, 'npc', i.killGive.npc, named('npc', i.killGive.npc)) + ((i.killGive.cond || []).length ? '，条件：' + esc(i.killGive.cond.join('；')) : '') + '。</p>' : '') +
      (i.marryGift ? '<h2>结婚时赠送</h2><p class="muted">有证婚人主持的婚礼上，证婚人会为两位新人各写一枚带名字的戒指直接放进对方身上；不是商店货，也不是打怪掉落。</p>' : '') +
      (() => {
        const r = recipeByF.get(f);
        if (!r) return '';
        const reqTxt = ((r.reqs || []).map(([sid, lv]) => (data.skills[sid] ? named('skill', sid) : sid) + ' ' + lv + ' 级').join(' · ') || '无技能门槛') + (r.min ? ' · 内功 ' + r.min : '');
        return '<h2>药方（配药）</h2><p class="muted">' + esc(reqTxt) + '；耗内力 ' + r.neili + ' · 精力 ' + r.jing + ' · 需要 ' + r.time + ' 分' + (i.value ? ' · 成品值 ' + i.value : '') + '。配药流程见<a href="' + rel(p, 'guide/life.html') + '">生活技能</a>。</p><p class="linklist">' + r.herbs.map(([h, n]) => (data.items[h] ? link(p, 'item', h, named('item', h)) : '<code>' + esc(h) + '</code>') + ' <span class="muted">×' + n + '</span>').join(' ') + '</p>';
      })() +
      ((i.use || []).length ? '<h2>能配什么药（' + i.use.length + '）</h2><div class="tw"><table><thead><tr><th>成品</th><th>药材数</th><th>门槛</th></tr></thead><tbody>' + i.use.map((mf) => { const m = data.items[mf], r = recipeByF.get(mf); return '<tr><td>' + (m ? link(p, 'item', mf, m.name) : esc(mf)) + '</td><td class="n">' + (r ? r.herbs.length : '—') + '</td><td>' + (r ? esc(((r.reqs || []).map(([sid, lv]) => (data.skills[sid] ? named('skill', sid) : sid) + ' ' + lv + ' 级').join(' · ') || '无技能门槛') + (r.min ? ' · 内功 ' + r.min : '')) : '—') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
      (() => {
        const sib = Object.entries(data.items).filter(([f2, j]) => f2 !== f && j.name === i.name);
        if (!sib.length) return '';
        return '<h2>同名的另一个文件（' + sib.length + '）</h2><p class="muted">源码里同一件东西写在几个文件里，数值可能不同：</p><p class="linklist">' + sib.slice(0, 60).map(([f2, j]) => link(p, 'item', f2, f2) + (j.value ? ' <span class="muted">' + esc(wf.money ? String(wf.money(j.value) || '') : String(j.value)) + '</span>' : '')).join(' ') + '</p>';
      })() +
      promptSection('这件东西的提示原文', promptsByFile.get(f) || [], 30) +
      relItemHtml +
      pager(p, 'item', itemOrder, f, (k) => named('item', k)) + helpRefs(p, 'item', f) +
      '<h2>在交互百科里</h2><p class="linklist"><a href="' + rel(p, '?g=' + gameId + '#/item/' + encodeURIComponent(f)) + '">打开物品详情</a></p>' +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/item/' + encodeURIComponent(f)) + '">在百科里打开这一页 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: i.name + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: i.name, desc, made,
      crumbs: [{name: '书剑江湖百科', to: ''}, {name: '物品', to: listPath('items.html')}, {name: i.name}],
      body, jsonLd: [ld],
    }));
    add(p);
  }

  // ---------- 地点 ----------
  // 条件门（gated）反查：从哪间房出去会被拦、需要什么
  const goutOf = new Map();
  for (const [to, list] of Object.entries(data.gated || {})) for (const e of (list || [])) {
    if (!goutOf.has(e.f)) goutOf.set(e.f, []);
    goutOf.get(e.f).push({ to, d: e.d, c: e.c || '', r: e.r || [] });
  }
  const howIn = data.howIn || {}, arranged = data.arranged || {}, roomActs = data.roomActs || {};
  const arenaSet = new Set(data.arena || []);
  for (const [f, r] of Object.entries(data.rooms)) {
    const p = pagePath('room', f);
    const lvOf = (dir) => (r.lv || []).filter((g) => (g.d || []).includes(dir));
    const exits = Object.entries(r.e || {}).map(([dir, to]) => {
      const gs = lvOf(dir);
      return esc(dir) + ' → ' + link(p, 'room', to, named('room', to)) +
        (gs.length ? ' <span class="muted">（会被拦下：' + esc(gs.map((g) => (g.m || '') + ((g.r || []).length ? '（需要 ' + g.r.join('、') + '）' : '')).filter(Boolean).join('；')) + '）</span>' : '') +
        (!data.rooms[to] ? ' <span class="muted">（目标源码不存在' + (BROKEN_WHY[to] ? '：' + esc(BROKEN_WHY[to]) : '') + '）</span>' : '');
    });
    for (const x of (r.x || [])) exits.push(esc(x.d || '特殊动作') + ' → ' + link(p, 'room', x.t, named('room', x.t)));
    const here = (r.n || []).map((x) => (data.npcs[x] ? link(p, 'npc', x, named('npc', x)) : data.items[x] ? link(p, 'item', x, named('item', x)) : esc(x)));
    const rk = regionOf(f);
    const reg = (data.regions || {})[rk];
    const regLabel = reg && reg.name ? reg.name : '';
    const regPage = regSlugs[rk] ? listPath('rooms-' + regSlugs[rk] + '.html') : listPath('rooms.html');
    const go = r.go ? 'fly ' + r.go.fly + ' 后走 ' + ((r.go.steps || []).join(' ') || '（已在落脚点）') : '';
    const ent = data.roomEntry && data.roomEntry[f];
    const desc = cut(r.s + '：书剑江湖' + (regLabel || '场景') + '，' + exits.length + ' 个出口' +
      (r.nf ? '，禁止战斗' : '') + (r.o ? '，户外' : '') +
      ((r.d || []).length ? '，可以看' + (r.d || []).slice(0, 3).map((x) => x[0]).join('、') : '') +
      (r.lg ? '。' + cut(r.lg, 70) : '') + '。', 180);
    const sib = ((reg && reg.rooms) || []).filter((x) => x !== f && data.rooms[x]).slice(0, 36);
    const lookHtml = (r.d || []).length ? '<h2>可以看的</h2><ul class="plainlist">' + r.d.map(([k, v]) => '<li><b>' + esc(k) + '</b>：' + esc(cut(v, 400)) + '</li>').join('') + '</ul>' : '';
    const actsHtml = (r.al || []).length ? '<h2>能做的事</h2><p class="linklist">' + r.al.map((a) => '<span class="tag">' + esc(a) + '</span>').join(' ') + '</p>' : '';
    const actList = roomActs[f] || [];
    const actHtml = actList.length ? '<h2>在这间屋能触发的动作</h2><div class="tw"><table><thead><tr><th>敲什么</th><th>会发生什么</th></tr></thead><tbody>' +
      actList.map((a) => {
        const bits = [];
        if ((a.cond || []).length) bits.push('要' + esc(a.cond.join('、')));
        if ((a.say || []).length) bits.push('说「' + esc(a.say[0]) + '」');
        if ((a.give || []).length) bits.push('给' + a.give.map((g) => data.items[g] ? link(p, 'item', g, named('item', g)) : '<code>' + esc(g) + '</code>').join('、'));
        if ((a.mark || []).length) bits.push('记下「' + esc(a.mark.join('、')) + '」');
        if ((a.to || []).length) bits.push('送到' + a.to.map((t) => data.rooms[t] ? link(p, 'room', t, named('room', t)) : esc(t)).join('、'));
        return '<tr><td><code>' + esc(a.v) + '</code></td><td>' + (bits.length ? bits.join('；') : '<span class="muted">只是句台词</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '';
    const exitHelp = [];
    for (const e of (howIn[f] || [])) {
      const npc = data.npcs[e.f], ro = data.rooms[e.f];
      const nm = npc ? link(p, 'npc', e.f, named('npc', e.f)) : ro ? link(p, 'room', e.f, named('room', e.f)) : '<code>' + esc(String(e.f || '').split('/').pop()) + '</code>';
      if (e.k === 'open') exitHelp.push('跟 ' + nm + ' 打过招呼，他会开出一条往' + esc(DIRS[e.a] || e.a || '') + '的路');
      else if (String(e.f || '').startsWith('/u/') || String(e.f || '').startsWith('/d/wizard/')) exitHelp.push('巫师测试房间（' + nm + '）里用 <code>' + esc(e.a || 'move') + '</code> 能挪到这边，普通玩家通常到不了');
      else if (e.k === 'ask') exitHelp.push('对 ' + nm + ' 说 ' + esc(e.a || ''));
      else if (e.k === 'do') exitHelp.push('找 ' + nm + ' 用 <code>' + esc(e.a || '') + '</code>');
      else exitHelp.push('找 ' + nm + ' 带进去');
    }
    for (const e of (arranged[f] || [])) {
      const nm = '<code>' + esc(String(e.f || '').split('/').pop()) + '</code>';
      exitHelp.push(e.k === 'daemon' ? '由 ' + nm + ' 安排进场，不是走过去的' : e.k === 'startroom' ? '死后（或在阴曹地府重新登录）落在这里' : '副本：由 ' + nm + ' 按需生成');
    }
    if (arenaSet.has(f)) exitHelp.push('门派竞技场：在自己门派报名，每周固定时段到点自动进场');
    const exitHelpHtml = exitHelp.length ? '<h2>怎么进来的</h2><ul>' + exitHelp.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '';
    const gout = (goutOf.get(f) || []).map((e) => {
      const cmd = String(e.c || '').replace(/^do_/, '');
      return '往' + esc(DIRS[e.d] || e.d) + ' → ' + link(p, 'room', e.to, named('room', e.to)) + (cmd ? '：先 <code>' + esc(cmd) + '</code>' : '') + (e.r.length ? '（需要 ' + esc(e.r.join('、')) + '）' : '');
    });
    const goutHtml = gout.length ? '<h2>从这儿出去要先开门</h2><ul>' + gout.map((x) => '<li>' + x + '</li>').join('') + '</ul>' : '';
    const ocEntries = Object.entries(r.oc || {});
    const rnNpc = (r.rn || []).filter((o) => data.npcs[o]), rnItem = (r.rn || []).filter((o) => data.items[o]);
    const refreshBits = [];
    if (ocEntries.length) refreshBits.push('<p class="muted">固定刷新：</p><ul>' + ocEntries.map(([o, c]) => '<li>' + (data.npcs[o] ? link(p, 'npc', o, named('npc', o)) : data.items[o] ? link(p, 'item', o, named('item', o)) : '<code>' + esc(o) + '</code>') + '：' + esc(c) + '</li>').join('') + '</ul>');
    if (rnNpc.length) refreshBits.push('<p class="muted">随机刷新人物：</p><p class="linklist">' + rnNpc.map((o) => link(p, 'npc', o, named('npc', o))).join(' ') + '</p>');
    if (rnItem.length) refreshBits.push('<p class="muted">随机刷出物品：</p><p class="linklist">' + rnItem.map((o) => link(p, 'item', o, named('item', o))).join(' ') + '</p>');
    if ((r.rand || []).length) refreshBits.push('<p class="muted">随机得到：</p><p class="linklist">' + r.rand.map((o) => link(p, 'item', o, named('item', o))).join(' ') + '</p>');
    if ((r.fish || []).length) refreshBits.push('<p class="muted">能钓到：</p><p class="linklist">' + r.fish.map((o) => link(p, 'item', o, named('item', o))).join(' ') + '</p>');
    if (refreshBits.length) refreshBits.push('<p class="muted">驱动按 <code>config.zj</code> 的 <code>time to reset</code>' + (data.resetSec ? '（' + data.resetSec + ' 秒，约 ' + Math.round(data.resetSec / 60) + ' 分钟）' : '') + '重置房间，被拿走或打倒的固定对象会补回来；随机名单每次加载抽一部分。</p>');
    const refreshHtml = refreshBits.length ? '<h2>刷新与产出</h2>' + refreshBits.join('') : '';
    const guardHtml2 = (r.guard || []).length ? '<h2>谁会把守</h2><ul>' + r.guard.map((g) => '<li>' + link(p, 'npc', g.n, named('npc', g.n)) + '：' + ((g.d || []).length ? esc(g.d.map((d) => DIRS[d] || d).join('、')) + ' 方向' : '不限方向') + '</li>').join('') + '</ul>' : '';
    const rprompts = promptsByFile.get(f) || [];
    const rpromptHtml = rprompts.length ? '<h2>这间房的提示原文（' + rprompts.length + ' 条）</h2><div class="tw"><table><thead><tr><th>提示原文</th><th class="n">次数</th></tr></thead><tbody>' +
      rprompts.slice(0, 30).map((x) => '<tr><td>' + esc(x.t) + '</td><td class="n">' + Number(x.n || 1).toLocaleString('en-US') + '</td></tr>').join('') +
      '</tbody></table></div><p class="muted">只列署名到本文件的提示；更多见<a href="' + rel(p, 'prompts/index.html') + '">提示原文索引</a>。</p>' : '';
    const body = '<h1>' + esc(r.s) + '</h1><p class="lead">' + esc(r.s+(regLabel?'位于'+regLabel:'是江湖中的一处场景')+'。'+(Object.values(r.e).some(k=>data.rooms[k])?'从这里可以通往'+Object.values(r.e).filter(k=>data.rooms[k]).slice(0,4).map(k=>data.rooms[k].s).join('、')+'等地。':'')+cut(r.lg,48)) + '</p>' +
      '<p><a href="' + rel(p,'archive/world-'+f.split('/')[2]+'.html')+'">读本地风物与人物</a></p>' +
      rows([['区域', regLabel ? '<a href="' + rel(p, regPage) + '">' + esc(regLabel) + '</a>' : ''], ['出口', String(exits.length)], ['禁止战斗', r.nf ? '是' : ''], ['户外', r.o ? '是' : ''],
        ['源码', srcAnchor(f, f)], ['所在列表', '<a href="' + rel(p, listPath('rooms.html')) + '">全部区域</a>']]) +
      (regLabel && regSlugs[rk] ? '<p class="muted">区域枢纽页：<a href="' + rel(p, 'region/' + rk + '.html') + '">' + esc(regLabel) + ' 区域导览</a></p>' : '') +
      (r.lg ? '<h2 id="desc">描述</h2><p>' + esc(r.lg) + '</p>' : '') +
      lookHtml + actsHtml + actHtml +
      (exits.length ? '<h2>出口</h2>' + list(exits) : '') +
      goutHtml + exitHelpHtml +
      (here.length ? '<h2>这里有什么</h2>' + list(here) : '') +
      refreshHtml + guardHtml2 + rpromptHtml +
      (() => {
        const iss = roomAuditIssues(data, f);
        if (!iss.length) return '';
        return '<h2>资料里对不上的地方（一致性审计）</h2><ul>' + iss.map((x) => '<li>' + (x.kind === 'exit' ? '往' + esc(DIRS[x.d] || x.d || '') + ' → <code>' + esc(x.target) + '</code>' : '常驻对象 <code>' + esc(x.target) + '</code>') + '：' + esc(x.why) + '</li>').join('') + '</ul><p class="muted">数据表之间对不上，不代表游戏里一定走不通或缺东西；全库清单见<a href="' + rel(p, 'tool/audit.html') + '">一致性审计</a>。</p>';
      })() +
      '<h2>怎么去</h2><p><a href="' + rel(p, '?g=' + gameId + '#/route?to=' + encodeURIComponent(f)) + '">规划到这里</a> · <a href="' + rel(p, '?g=' + gameId + '#/route?from=' + encodeURIComponent(f)) + '">从这里出发</a></p>' +
      (go ? '<p><code>' + esc(go) + '</code></p>' : '') +
      (ent ? '<h2>入口核对（路线图外）</h2><div class="note"><b>' + esc(ent.label) + '</b>：' + esc(ent.short) +
        '<div>' + ent.detail + '</div>' +
        ((ent.files || []).length ? '<p class="muted">依据：' + ent.files.map((f) => '<code>' + esc(f) + '</code>').join('、') + '</p>' : '') +
        '<p class="muted">全部 ' + Object.keys(data.roomEntry || {}).length + ' 间未推导路线的房间见' + guideLink(p, 'room-entry', '入口核对说明') + '。</p></div>' : '') +
      (f.startsWith('/d/xiakedao/') ? '<p class="muted">上岛路线和石室规则见' + guideLink(p, 'xiakedao', '侠客岛与太玄功') + '。</p>' : '') +
      (sib.length ? '<h2>同一区域的其他地点</h2>' + linkList(sib.map((x) => link(p, 'room', x, named('room', x)))) +
        (reg && (reg.rooms || []).length > sib.length + 1 ? '<p class="muted"><a href="' + rel(p, regPage) + '">看' + esc(regLabel || '这一带') + '全部 ' + (reg.rooms || []).length + ' 处 →</a></p>' : '') : '') +
      pager(p, 'room', roomOrder, f, (k) => named('room', k)) +
      '<h2>在交互百科里</h2><p class="linklist"><a href="' + rel(p, '?g=' + gameId + '#/room/' + encodeURIComponent(f)) + '">打开地点详情</a>' +
      (rk && data.regions && data.regions[rk] && atlasRegions[rk] ? '<a href="' + rel(p, '?g=' + gameId + '#/atlas/' + encodeURIComponent(rk)) + '">看全景图</a>' : '') + '</p>' +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/room/' + encodeURIComponent(f)) + '">在百科里打开这一页 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: r.s + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    const ldPlace = { '@context': 'https://schema.org', '@type': 'Place', name: r.s, ...(r.lg ? { description: cut(r.lg, 200) } : {}), ...(regLabel ? { containedInPlace: { '@type': 'Place', name: regLabel } } : {}), url: absUrl(p) };
    const crumbs = [{name: '书剑江湖百科', to: ''}, {name: '地点', to: listPath('rooms.html')}];
    if (regLabel) crumbs.push({name: regLabel, to: regPage});
    crumbs.push({name: r.s});
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: r.s, desc, made, crumbs,
      body, jsonLd: [ld, ldPlace],
    }));
    add(p);
  }

  // ---------- 门派 ----------
  const famInfo = {};
  for (const fam of famKeys) {
    const p = pagePath('fam', fam);
    const memberKeys = (data.fams[fam] || []).filter((x) => data.npcs[x]);
    const members = memberKeys.map((x) => [x, data.npcs[x]]);
    const teachers = members.filter(([, n]) => n.teach);
    const skillCount = new Map();
    for (const [, n] of members) for (const sk of Object.keys(n.sk || {})) if (data.skills[sk]) skillCount.set(sk, (skillCount.get(sk) || 0) + 1);
    const topSkills = [...skillCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    famInfo[fam] = { members, teachers, topSkills };
    const desc = cut(fam + '：书剑江湖门派，资料里能找到 ' + members.length + ' 位门中人物' + (teachers.length ? '，其中 ' + teachers.length + ' 位收徒' : '') +
      (topSkills.length ? '，涉及 ' + topSkills.length + ' 门武功' : '') + '。', 150);
    const body = '<h1>' + esc(fam) + '</h1><p class="lead">' + esc(desc) + '</p>' +
      rows([['门中人物', members.length + ' 位'], ['收徒的人', teachers.length + ' 位'], ['涉及武功', topSkills.length + ' 门'],
        ['门派专题', '<a href="' + rel(p, 'fam/' + maps.fam[fam] + '.html') + '">' + esc(fam) + ' 门派专题（拜师条件、本门武功、竞技场与剧情）</a>'],
        ['修炼路线', '<a href="' + rel(p, 'training/' + maps.fam[fam] + '.html') + '">' + esc(fam) + ' 武学修炼路线（辈分阶段、秘籍补级与绝招）</a>'],
        ['成员列表', '<a href="' + rel(p, listPath('npcs-' + maps.fam[fam] + '.html')) + '">' + esc(fam) + '人物列表</a>'],
        ['所在列表', '<a href="' + rel(p, listPath('fams.html')) + '">全部门派</a>']]) +
      (members.length ? '<h2>门中人物</h2>' + linkList(members.map(([x, n]) => link(p, 'npc', x, n.name) + (n.teach ? ' <span class="pill">收徒</span>' : ''))) : '') +
      (topSkills.length ? '<h2>门派里出现的武功</h2>' + linkList(topSkills.slice(0, 60).map(([sk, c]) => link(p, 'skill', sk, named('skill', sk)) + '<span class="muted"> ' + c + ' 人</span>')) : '') +
      '<p class="muted">拜师、收徒和师承规则见' + guideLink(p, 'fams-learn', '门派与拜师') + '。</p>' +
      pager(p, 'fam', famKeys, fam, (k) => k) + helpRefs(p, 'fam', fam) +
      '<h2>在交互百科里</h2><p class="linklist"><a href="' + rel(p, '?g=' + gameId + '#/fam/' + encodeURIComponent(fam)) + '">打开门派详情</a>' +
      '<a href="' + rel(p, '?g=' + gameId + '#/graph/' + encodeURIComponent(fam)) + '">师承图</a></p>' +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/fam/' + encodeURIComponent(fam)) + '">在百科里打开这一页 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: fam + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: fam, desc, made,
      crumbs: [{name: '书剑江湖百科', to: ''}, {name: '门派', to: listPath('fams.html')}, {name: fam}],
      body, jsonLd: [ld],
    }));
    add(p);
  }

  // ---------- 绝招 ----------
  for (const it of pfmItems) {
    const p = pagePath('pfm', it.key);
    const s = data.skills[it.skillId], pf = it.pfm;
    const desc = cut(pf.name + '：书剑江湖武功「' + (s.name || it.skillId) + '」的绝招' + (pf.k ? '（' + pf.k + '）' : '') +
      ((pf.req || []).length ? '，条件：' + pf.req.join('、') : '') + '。', 150);
    const cmd = wf.pfmCmd ? String(wf.pfmCmd(s, pf) || '') : '';
    const eff = (data.pfmEffects || {})[pf.f] || {};
    const effBits = [];
    if (pf.dmg) effBits.push('伤害公式 <code>' + esc(pf.dmg) + '</code>');
    if (pf.hit) effBits.push('命中条件 <code>' + esc(pf.hit) + '</code>');
    if (pf.tbusy) effBits.push('目标忙乱 <code>' + esc(pf.tbusy) + '</code>');
    if (eff.dmgTarget) effBits.push('对目标造成伤害／创伤');
    if (eff.busyTarget) effBits.push('让目标忙乱');
    if (eff.buff) effBits.push('自身临时加成（add_temp／set_temp）');
    if (eff.heal) effBits.push('自身回复（疗伤／回气）');
    if (eff.dmgSelf) effBits.push('自身也要付伤害代价');
    if (eff.busySelf) effBits.push('自身忙乱');
    if (eff.targetCond && eff.targetCond.length) effBits.push('目标状态：' + eff.targetCond.map(esc).join('、'));
    if (pf.need) effBits.push('玩家要先学会这招（师父传授或奇遇）才能用');
    const unlockHtml = (pf.unlock || []).length ? '<ul>' + pf.unlock.map((u) => '<li>' + (data.npcs[u] ? link(p, 'npc', u, named('npc', u)) : data.rooms[u] ? link(p, 'room', u, named('room', u)) : '<code>' + esc(u) + '</code>') + '</li>').join('') + '</ul><p class="muted">这些是源码里设置解锁标记的地点／人物；没标记时这招要在战斗里按条件解锁。完整名单见<a href="' + rel(p, 'tool/unlock.html') + '">绝招怎么解锁</a>。</p>' : '';
    const pfmPrompts = promptsByFile.get(pf.f) || [];
    const body = '<h1>' + esc(pf.name) + '</h1><p class="lead">' + esc(desc) + '</p>' +
      rows([['所属武功', link(p, 'skill', it.skillId, s.name || it.skillId)], ['使用方式', pf.k ? '<code>' + esc(pf.k) + '</code>' : ''],
        ['游戏里怎么发', cmd ? '<code>' + esc(cmd) + '</code>' : ''],
        ['条件', (pf.req || []).length ? (pf.req || []).map(esc).join('；') : ''], ['内力消耗', pf.neili != null ? String(pf.neili) : ''],
        ['忙时', pf.busy != null ? String(pf.busy) : ''], ['已在运功时', pf.once ? esc(pf.once) : ''],
        ['源码效果（静态归纳）', effBits.length ? effBits.join('；') : '文件里没有可直接归纳的伤害／状态／增益调用，看武功页原文'],
        ['源码', pf.f ? srcAnchor(pf.f, pf.f) : ''],
        ['所在列表', '<a href="' + rel(p, listPath('pfms.html')) + '">全部绝招</a>']]) +
      (unlockHtml ? '<h2>解锁与设置点</h2>' + unlockHtml : '') +
      promptSection('这个绝招的提示原文', pfmPrompts, 30) +
      '<p class="muted">绝招的基本用法见' + guideLink(p, 'pfms', '绝招总览') + '；效果对照见<a href="' + rel(p, 'rule/effects.html') + '">绝招效果总表</a>。</p>' +
      pager(p, 'pfm', pfmOrder, it.key, pfmLabel) +
      '<h2>在交互百科里</h2><p class="linklist"><a href="' + rel(p, '?g=' + gameId + '#/skill/' + encodeURIComponent(it.skillId)) + '">打开所属武功</a>' +
      '<a href="' + rel(p, '?g=' + gameId + '#/pfm') + '">绝招索引</a></p>' +
      '<p class="go"><a class="btn" href="' + rel(p, '?g=' + gameId + '#/skill/' + encodeURIComponent(it.skillId)) + '">在百科里打开这一页 →</a></p>';
    const ld = { '@context': 'https://schema.org', '@type': 'WebPage', name: pf.name + ' · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: pf.name, desc, made,
      crumbs: [{name: '书剑江湖百科', to: ''}, {name: '绝招', to: listPath('pfms.html')}, {name: pf.name}],
      body, jsonLd: [ld],
    }));
    add(p);
  }

  // ---------- 静态页生成函数（归档 / 总目录用） ----------
  const writeList = (name, {title, desc, crumbName, body, jsonLd = [], crumbsTail}) => {
    const p = listPath(name);
    const crumbs = [{name: '书剑江湖百科', to: ''}, {name: '分类归档', to: listPath('index.html')}];
    if (crumbsTail) crumbs.push(...crumbsTail); else crumbs.push({name: crumbName || title});
    const collectionLd = {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: title + ' · 书剑江湖百科', description: desc, url: absUrl(p),
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title, desc, made, crumbs, body, jsonLd: [collectionLd, ...jsonLd],
    }));
    add(p);
    return p;
  };
  const itemListLd = (name, items) => ({
    '@context': 'https://schema.org', '@type': 'ItemList', name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 300).map(([url, nm], i) => ({ '@type': 'ListItem', position: i + 1, url, name: nm })),
  });

  // 归档总览
  {
    const p = listPath('index.html');
    const cards = [
      ['skills.html', '全部武功', Object.keys(data.skills).length + ' 门武功、知识，按类型和可激发栏位查'],
      ['pfms.html', '全部绝招', pfmItems.length + ' 个绝招，按所属武功分组'],
      ['fams.html', '门派一览', famKeys.length + ' 个门派，人数、收徒和武功'],
      ['npcs.html', '人物', Object.keys(data.npcs).length + ' 位人物，按门派分组'],
      ['items.html', '物品', Object.keys(data.items).length + ' 件物品，含秘籍、兵器、食物和材料'],
      ['rooms.html', '地点', Object.keys(data.rooms).length + ' 处地点，按 ' + regionKeys.length + ' 个区域分组'],
    ];
    const body = '<h1>分类归档</h1><p class="lead">按类别和区域列出的全部静态资料，每项链接到详情页。</p>' +
      '<div class="cards">' + cards.map(([h, t, d]) => '<a class="card" href="' + rel(p, listPath(h)) + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></a>').join('') + '</div>' +
      '<p class="muted">攻略和更新日志见 <a href="' + rel(p, 'guide/index.html') + '">攻略</a>、<a href="' + rel(p, 'updates/index.html') + '">更新日志</a>；资料总目录见 <a href="' + rel(p, 'p/' + gameId + '/index.html') + '">总目录</a>。</p>';
    writeList('index.html', {title: '分类归档', desc: '书剑江湖百科分类归档：武功、绝招、门派、人物、物品、地点的静态列表。', crumbName: '分类归档', body, crumbsTail: [{name: '分类归档'}]});
  }

  // 全部武功
  {
    const p0 = listPath('skills.html');
    const sorted = skillOrder.map((id) => [id, data.skills[id]]);
    const body = '<h1>全部武功</h1><p class="lead">游戏里能学到的 ' + sorted.length + ' 门武功和知识，包含可激发栏位、会教的人数和绝招数。</p>' +
      table(['武功', '类型', '可激发为', '会教', '绝招'],
        sorted.map(([id, s]) => '<tr><td>' + link(p0, 'skill', id, s.name) + '<br><span class="muted"><code>' + esc(id) + '</code></span></td>' +
          '<td>' + (s.type === 'knowledge' ? '知识' : '武学') + '</td>' +
          '<td>' + esc((s.enable || []).map((x) => named('skill', x)).join('、') || '—') + '</td>' +
          '<td class="n">' + ((s.teach || []).length || '—') + '</td>' +
          '<td class="n">' + ((s.pfm || []).filter((x) => x.name).length || '—') + '</td></tr>').join('')) +
      '<p class="muted">同类对比见<a href="' + rel(p0, 'camp/index.html'.replace('camp','cmp')) + '">武功对比</a>；按条件组合筛选见<a href="' + rel(p0, 'tool/combo.html') + '">组合筛</a>。秘籍读书见' + guideLink(p0, 'books', '秘籍与读书') + '。</p>';
    writeList('skills.html', {title: '全部武功', desc: '书剑江湖全部武功列表，含类型、可激发栏位、会教人数和绝招。', crumbName: '全部武功', body, jsonLd: [itemListLd('全部武功', sorted.map(([id, s]) => [absUrl(pagePath('skill', id)), s.name]))]});
  }

  // 全部门派
  {
    const p0 = listPath('fams.html');
    const body = '<h1>门派一览</h1><p class="lead">书剑江湖源码里出现的 ' + famKeys.length + ' 个门派与人物归属，列出人数、收徒人数和涉及武功数。</p>' +
      table(['门派', '门中人物', '收徒', '涉及武功'],
        famKeys.map((fam) => {
          const info = famInfo[fam];
          return '<tr><td>' + link(p0, 'fam', fam, fam) + '</td><td class="n">' + info.members.length + '</td><td class="n">' + info.teachers.length + '</td><td class="n">' + info.topSkills.length + '</td></tr>';
        }).join('')) +
      '<p class="muted">逐门派看拜师条件、本门武功、竞技场和剧情见<a href="' + rel(p0, 'fam/index.html') + '">门派专题</a>；通用拜师和收徒条件见' + guideLink(p0, 'fams-learn', '门派与拜师') + '；<a href="' + rel(p0, 'rule/choose.html') + '">选门派对比</a>和<a href="' + rel(p0, 'training/index.html') + '">师承图</a>。</p>';
    writeList('fams.html', {title: '门派一览', desc: '书剑江湖门派列表：人数、收徒人数和涉及武功。', crumbName: '门派一览', body, jsonLd: [itemListLd('门派一览', famKeys.map((fam) => [absUrl(pagePath('fam', fam)), fam]))]});
  }

  // 全部绝招（按武功分组）
  {
    const p0 = listPath('pfms.html');
    const bySkill = new Map();
    for (const it of pfmItems) { if (!bySkill.has(it.skillId)) bySkill.set(it.skillId, []); bySkill.get(it.skillId).push(it); }
    const sections = [...bySkill.entries()].sort((a, b) => (data.skills[a[0]].name || '').localeCompare(data.skills[b[0]].name || '', 'zh'))
      .map(([sid, list2]) => '<h2>' + link(p0, 'skill', sid, data.skills[sid].name || sid) + '</h2>' +
        table(['绝招', '方式', '条件', '内力'], list2.map((it) => {
          const pf = it.pfm;
          return '<tr><td>' + link(p0, 'pfm', it.key, pf.name) + '</td><td>' + esc(pf.k || '') + '</td><td>' + esc((pf.req || []).join('；')) + '</td><td class="n">' + (pf.neili != null ? pf.neili : '—') + '</td></tr>';
        }).join(''))).join('');
    const body = '<h1>全部绝招</h1><p class="lead">从武功文件里抽出的 ' + pfmItems.length + ' 个绝招，按所属武功分组，列出使用方式和条件。</p>' + sections +
      '<p class="muted">用法说明见' + guideLink(p0, 'pfms', '绝招总览') + '。</p>';
    writeList('pfms.html', {title: '全部绝招', desc: '书剑江湖全部绝招列表，按武功分组，含使用条件和内力消耗。', crumbName: '全部绝招', body, jsonLd: [itemListLd('全部绝招', pfmItems.map((it) => [absUrl(pagePath('pfm', it.key)), it.pfm.name]))]});
  }

  // 人物：按门派分页
  {
    const p0 = listPath('npcs.html');
    const byFam = new Map();
    for (const [k, n] of Object.entries(data.npcs)) {
      const fn = n.fam && n.fam.n && !n.randFam && maps.fam[n.fam.n] ? n.fam.n : '';
      if (!byFam.has(fn)) byFam.set(fn, []);
      byFam.get(fn).push([k, n]);
    }
    const famRows = famKeys.filter((fam) => byFam.has(fam)).map((fam) => {
      const list2 = byFam.get(fam);
      return '<tr><td>' + link(p0, 'fam', fam, fam) + '</td><td class="n">' + list2.length + '</td><td><a href="' + rel(p0, listPath('npcs-' + maps.fam[fam] + '.html')) + '">看这 ' + list2.length + ' 人</a></td></tr>';
    }).join('');
    const none = byFam.get('') || [];
    const noneRow = none.length ? '<tr><td>无门派</td><td class="n">' + none.length + '</td><td><a href="' + rel(p0, listPath('npcs-none.html')) + '">看这 ' + none.length + ' 人</a></td></tr>' : '';
    const body = '<h1>人物</h1><p class="lead">' + Object.keys(data.npcs).length + ' 位人物按门派分成 ' + (famKeys.filter((fam) => byFam.has(fam)).length + (none.length ? 1 : 0)) + ' 组，点门派看名单。</p>' +
      table(['门派', '人物数', '名单'], famRows + noneRow) +
      '<p class="muted">按经验、师父、掉落排序见<a href="' + rel(p0, 'tool/npcvalue.html') + '">NPC 经验与掉落</a>；师承关系见<a href="' + rel(p0, 'training/index.html') + '">修炼全书</a>。</p>';
    writeList('npcs.html', {title: '人物', desc: '书剑江湖人物列表，按门派分组查看全部 NPC。', crumbName: '人物', body});
    const famWithMembers = famKeys.filter((fam) => byFam.has(fam));
    for (const fam of famWithMembers) {
      const list2 = byFam.get(fam).sort((a, b) => (a[1].exp || 0) - (b[1].exp || 0));
      const fprev = famWithMembers[famWithMembers.indexOf(fam) - 1], fnext = famWithMembers[famWithMembers.indexOf(fam) + 1];
      const famPager = '<nav class="pager" aria-label="相邻门派">' + (fprev ? '<a href="npcs-' + maps.fam[fprev] + '.html" rel="prev">← ' + esc(fprev) + '</a>' : '<span></span>') + '<span class="sp"></span>' + (fnext ? '<a href="npcs-' + maps.fam[fnext] + '.html" rel="next">' + esc(fnext) + ' →</a>' : '<span></span>') + '</nav>';
      const p = listPath('npcs-' + maps.fam[fam] + '.html');
      const body2 = '<h1>' + esc(fam) + ' · 人物</h1><p class="lead">' + esc(fam) + ' 的 ' + list2.length + ' 位人物，按经验从低到高。</p>' +
        table(['人物', '头衔', '经验', '收徒', '教什么'],
          list2.map(([k, n]) => {
            const skills = Object.entries(n.map || {}).filter(([sk]) => data.skills[sk]).sort((a, b) => (b[1] || 0) - (a[1] || 0)).slice(0, 5)
              .map(([sk]) => link(p, 'skill', sk, named('skill', sk))).join('、');
            return '<tr><td>' + link(p, 'npc', k, n.name) + '</td><td>' + esc(n.title || n.nick || '') + '</td><td class="n">' + (n.exp ? Number(n.exp).toLocaleString('en-US') : '') + '</td>' +
              '<td>' + (n.teach ? '是' : '') + '</td><td>' + skills + '</td></tr>';
          }).join('')) +
        famPager + '<p><a href="' + rel(p, listPath('npcs.html')) + '">← 全部人物</a> · ' + (maps.fam[fam] ? link(p, 'fam', fam, fam + ' 门派页') : '') + '</p>';
      writeList('npcs-' + maps.fam[fam] + '.html', {
        title: fam + ' · 人物', desc: fam + ' 的 ' + list2.length + ' 位人物名单。', body: body2,
        crumbsTail: [{name: '人物', to: listPath('npcs.html')}, {name: fam}],
      });
    }
    if (none.length) {
      const p = listPath('npcs-none.html');
      const sorted = none.sort((a, b) => (a[1].exp || 0) - (b[1].exp || 0));
      const body2 = '<h1>无门派 · 人物</h1><p class="lead">资料里没有门派归属的 ' + sorted.length + ' 位人物，按经验从低到高。</p>' +
        table(['人物', '头衔', '经验', '在哪'],
          sorted.map(([k, n]) => '<tr><td>' + link(p, 'npc', k, n.name) + '</td><td>' + esc(n.title || n.nick || '') + '</td><td class="n">' + (n.exp ? Number(n.exp).toLocaleString('en-US') : '') + '</td><td>' + (n.at || []).slice(0, 2).map((x) => link(p, 'room', x, named('room', x))).join('、') + '</td></tr>').join('')) +
        '<p><a href="' + rel(p, listPath('npcs.html')) + '">← 全部人物</a></p>';
      writeList('npcs-none.html', {
        title: '无门派 · 人物', desc: '没有门派归属的人物名单。', body: body2,
        crumbsTail: [{name: '人物', to: listPath('npcs.html')}, {name: '无门派'}],
      });
    }
  }

  // 物品
  {
    const p0 = listPath('items.html');
    const sorted = itemOrder.map((f) => [f, data.items[f]]);
    const body = '<h1>全部物品</h1><p class="lead">共 ' + sorted.length + ' 件物品，含类别、价值、重量和读书等级。</p>' +
      table(['物品', '类别', '价值', '重量', '读书'],
        sorted.map(([f, i]) => '<tr><td>' + link(p0, 'item', f, i.name) + '</td><td>' + esc(itemKind(i)) + '</td>' +
          '<td class="n">' + (i.value ? Number(i.value).toLocaleString('en-US') : '') + '</td><td class="n">' + (i.w != null ? i.w : '') + '</td>' +
          '<td>' + (i.book ? i.book.min + '–' + i.book.max + ' 级' : '') + '</td></tr>').join('')) +
      '<p class="muted">物品来源：卖店、地上、掉落和合成都能在各物品详情页看到；秘籍读法见' + guideLink(p0, 'books', '秘籍与读书') + '。</p>';
    writeList('items.html', {title: '全部物品', desc: '书剑江湖全部物品列表，含类别、价值、重量和读书等级。', crumbName: '全部物品', body});
  }

  // 地点：按区域分页
  {
    const p0 = listPath('rooms.html');
    const body = '<h1>全部区域</h1><p class="lead">地图数据里的 ' + regionKeys.length + ' 个区域、' + Object.keys(data.rooms).length + ' 处地点，点区域看名单。</p>' +
      table(['区域', '地点数', '名单'],
        regionKeys.map((rk) => '<tr><td>' + esc(regionName(rk)) + '</td><td class="n">' + (((data.regions[rk] || {}).rooms) || []).length + '</td><td><a href="' + rel(p0, listPath('rooms-' + regSlugs[rk] + '.html')) + '">看这一带</a> · <a href="' + rel(p0, 'region/' + rk + '.html') + '">区域导览</a></td></tr>').join('')) +
      '<p class="muted">看地图可去<a href="' + rel(p0, 'region/index.html') + '">区域导览</a>（含离线全景图）、<a href="' + rel(p0, 'tool/cities.html') + '">城市一览</a>和<a href="' + rel(p0, 'tool/places.html') + '">哪一带有什么</a>。</p>';
    writeList('rooms.html', {title: '全部区域', desc: '书剑江湖地点按区域分页查看。', crumbName: '全部区域', body});
    const regWithRooms = regionKeys.filter((rk) => (((data.regions[rk] || {}).rooms) || []).some((f) => data.rooms[f]));
    for (const rk of regWithRooms) {
      const reg = data.regions[rk] || {};
      const rprev = regWithRooms[regWithRooms.indexOf(rk) - 1], rnext = regWithRooms[regWithRooms.indexOf(rk) + 1];
      const regPager = '<nav class="pager" aria-label="相邻区域">' + (rprev ? '<a href="rooms-' + regSlugs[rprev] + '.html" rel="prev">← ' + esc(regionName(rprev)) + '</a>' : '<span></span>') + '<span class="sp"></span>' + (rnext ? '<a href="rooms-' + regSlugs[rnext] + '.html" rel="next">' + esc(regionName(rnext)) + ' →</a>' : '<span></span>') + '</nav>';
      const rooms = (reg.rooms || []).filter((f) => data.rooms[f]).sort((a, b) => (data.rooms[a].s || '').localeCompare(data.rooms[b].s || '', 'zh'));
      const p = listPath('rooms-' + regSlugs[rk] + '.html');
      const body2 = '<h1>' + esc(regionName(rk)) + ' · 地点</h1><p class="lead">' + esc(regionName(rk)) + ' 共 ' + rooms.length + ' 处地点。</p>' +
        table(['地点', '出口数', '说明'],
          rooms.map((f) => {
            const r = data.rooms[f];
            return '<tr><td>' + link(p, 'room', f, r.s) + '<br><span class="muted"><code>' + esc(f) + '</code></span></td>' +
              '<td class="n">' + Object.keys(r.e || {}).length + '</td><td>' + esc(cut(r.lg || '', 60)) + '</td></tr>';
          }).join('')) +
        regPager + '<p><a href="' + rel(p, listPath('rooms.html')) + '">← 全部区域</a>' + (rk && reg.name && atlasRegions[rk] ? ' · <a href="' + rel(p, '?g=' + gameId + '#/atlas/' + encodeURIComponent(rk)) + '">在交互全景图上看</a>' : '') + ' · <a href="' + rel(p, 'region/' + rk + '.html') + '">区域导览</a></p>';
      writeList('rooms-' + regSlugs[rk] + '.html', {
        title: regionName(rk) + ' · 地点', desc: regionName(rk) + ' 的 ' + rooms.length + ' 处地点名单。',
        body: body2, crumbsTail: [{name: '地点', to: listPath('rooms.html')}, {name: regionName(rk)}],
      });
    }
  }

  // ---------- 资料总目录（hub / 静态站门户） ----------
  {
    const p = 'p/' + gameId + '/index.html';
    const card = (to, title, desc) => '<a class="card" href="' + rel(p, to) + '"><b>' + esc(title) + '</b><span>' + esc(desc) + '</span></a>';
    const talkNpcs = Object.values(data.npcs || {}).filter((n) => (n.qa || []).length || (n.ask || []).length).length;
    const bookCount = Object.values(data.items || {}).filter((i) => i.book).length;
    const sellerCount = Object.values(data.npcs || {}).filter((n) => (n.sell || []).length).length;
    const body = '<h1>书剑江湖百科 · 资料总目录</h1>' +
      '<p class="lead">可以直接读、也方便搜索引擎收录的静态资料站：每门武功、每位人物、每件物品、每个地点、每个门派和绝招都有独立页面，另有攻略、专题书、区域地图、物品来源、对话全集和副本图解。</p>' +
      '<form class="searchform" action="' + rel(p, 'search.html') + '" method="get" role="search">' +
      '<input type="search" name="q" placeholder="搜索武功、人物、物品、地点、攻略、问话或任务…" aria-label="搜索资料" autocomplete="off"><button type="submit">搜索</button></form>' +
      '<p class="muted">支持繁简通搜、类别筛选和全文高亮；也可以直接打开<a href="' + rel(p, 'search.html') + '">静态搜索页</a>。</p>' +
      '<h2>江湖藏书阁</h2><div class="cards">' +
      card('archive/field.html','行旅与考古','漫游、终端、演武与游记') +
      card('archive/essays.html','精选文章','三辑十五篇，从故事进入档案') +
      card('archive/network.html','江湖关系图','切换六种视图，沿节点读证据') +
      card('archive/index.html','藏书阁总目','古地图、表情、关系谱与各卷档案') +
      card('archive/library.html','阅读与典藏','下载离线版和数据快照') +
      card('archive/world.html','江湖世界志','各地的建筑、商贩与风物') +
      card('archive/tales.html','剧情档案','传说与人物支线') +
      card('archive/museum.html','器物博物馆','兵器、秘籍、日用与珍玩') +
      card('archive/novels.html','金庸作品对照','从十五部小说读游戏') +
      card('archive/people.html','人物志','武当七侠的出场白与两处张翠山') +
      card('archive/arts.html','武学大典','招式、招架、绝招与文字模板') +
      card('archive/prose.html','原文选集','山川、街巷、人物与四季') +
      card('archive/relics.html','源码考古','旧注、异名与未接通的江湖') + '</div>' +
      '<h2>从这里开始</h2><div class="cards">' +
      card('guide/start.html', '第一天怎么走', '新号开局七步：认路、基本功、拜师、赚钱') +
      card('guide/roadmap.html', '成长路线', '按经验阶段安排的练功与任务顺序') +
      card('guide/fams-learn.html', '门派与拜师', '怎么入门、谁肯收徒、拜师条件和师承规则') +
      card('guide/train.html', '修炼与练功', '请教、打坐、读书和内力上限规则') +
      '</div>' +
      '<h2>全书与专题</h2><div class="cards">' +
      card('guide/index.html', '攻略', '按主题整理的新手指南、门派、武学、任务、物品和地图攻略') +
      card('topic/index.html', '专题', '按玩法方向聚合的攻略、归档和帮助原文') +
      card('fam/index.html', '门派专题', '按门派看拜师条件、收徒师父、本门武功、竞技场、任务和剧情') +
      card('guide/path-lonely-sword.html', '独孤九剑分步攻略', '上华山、请教风清扬、练总诀式与破式') +
      card('guide/path-blades.html', '王盘山到万安寺', '开船时间、两场挑战和刀剑对砍') +
      card('region/index.html', '区域导览', '按区域看怎么去、特殊入口、师父、商店、地点和静态 SVG 地图') +
      card('story/index.html', '任务与剧情书', '随机任务、限时活动、奇遇传说、人物剧情线和暗线记号') +
      card('rule/index.html', '规则与机制', '90 篇玩法规则与数值机制静态页：内功、战斗、毒药、宝石、买卖、门派等') +
      card('tool/index.html', '工具与索引', '常用命令卡、隐藏入口、今天能做什么、同名对照、房间细节、NPC 强弱、地图纠错等') +
      card('prompts/index.html', '提示原文索引', ((data.prompts || []).length) + ' 句源码 notify_fail 提示原文与出处，按目录分组') +
      card('item/index.html', '物品获取全书', '物品来源索引、商店清单、配方与采集、秘籍读书表') +
      card('talk/index.html', 'NPC 对话全集', talkNpcs + ' 位有问话记录的 NPC、全部问话与回答') +
      card('dungeon/index.html', '副本与迷宫图解', '副本、侠客岛、梅庄、八卦阵等平面图和逐间走法') +
      card('training/index.html', '武学修炼全书', '按门派分阶段看师父、武功等级、秘籍补级与绝招解锁') +
      card('help/index.html', '帮助原文', '游戏内 help 原文，共 ' + ((data.help || []).length) + ' 篇') +
      card('search.html', '搜索资料', '按名字、全文、类别搜索全部静态条目') +
      card('feedback.html', '反馈与纠错', '提交资料错误、死链、缺漏或功能建议到 GitHub Issue') +
      card('cmd/index.html', '指令手册', '普通玩家与巫师的全部指令：用法、源码说明和出处') +
      card('cmp/index.html', '武功对比', '373 篇同类武功对比：按激发类型列静态招式数值') +
      card('plan/index.html', '任务规划', '每件物品和每门武功怎么拿：步骤、位置和能复制的指令') +
      card('ask/index.html', '任务向导', '每个问话话题问谁、说什么、前提和奖励') +
      card('calc.html', '战斗数值计算器', '按源码公式算 ap/dp/pp、命中率和伤害区间') +
      card('data.html', '开放数据', '数据文件、字段说明、JSON 与 CSV 导出') +
      card('all.html', '全部页面', '按用途分组的页面入口清单') +
      card('about.html', '关于', '这份百科是什么、数据怎么来的、结论的依据') +
      card('changes.html', '版本变化', '这一版数据和上一版的差异') +
      card('health.html', '数据体检报告', '数据质量、缺口与一致性审计摘要，每次构建更新') +
      card('updates/index.html', '更新日志', '数据变化与百科更新记录（RSS）') +
      '</div>' +
      '<h2>分类归档</h2><div class="cards">' +
      '<a class="card" href="' + rel(p, listPath('index.html')) + '"><b>分类归档</b><span>武功 ' + Object.keys(data.skills).length + ' · 人物 ' + Object.keys(data.npcs).length + ' · 物品 ' + Object.keys(data.items).length + ' · 地点 ' + Object.keys(data.rooms).length + '</span></a>' +
      card(listPath('skills.html'), '全部武功', Object.keys(data.skills).length + ' 门武功，按类型和可激发栏位查') +
      card(listPath('fams.html'), '门派一览', famKeys.length + ' 个门派的人数、收徒和涉及武功') +
      card(listPath('npcs.html'), '全部人物', Object.keys(data.npcs).length + ' 位人物，按门派分组') +
      card(listPath('items.html'), '全部物品', Object.keys(data.items).length + ' 件物品，含 ' + bookCount + ' 本秘籍和 ' + sellerCount + ' 位商人的货') +
      card(listPath('rooms.html'), '全部地点', Object.keys(data.rooms).length + ' 处地点，按区域分组') +
      card(listPath('pfms.html'), '全部绝招', pfmItems.length + ' 个绝招，按所属武功分组') +
      '</div>' +
      '<h2>按类别快速浏览</h2><p class="linklist">' +
      '<a class="tag" href="' + rel(p, listPath('skills.html')) + '">全部武功</a><a class="tag" href="' + rel(p, listPath('pfms.html')) + '">全部绝招</a>' +
      '<a class="tag" href="' + rel(p, listPath('fams.html')) + '">门派一览</a><a class="tag" href="' + rel(p, listPath('npcs.html')) + '">全部人物</a>' +
      '<a class="tag" href="' + rel(p, listPath('items.html')) + '">全部物品</a><a class="tag" href="' + rel(p, listPath('rooms.html')) + '">全部地点</a></p>' +
      '<h2>交互式百科</h2><div class="cards">' +
      card('?g=' + gameId, '交互式百科', '地图、全局搜索、路线规划、师承图、离线和角色对照') +
      '</div>' +
      '<h2>关于这些页面</h2><p class="muted">资料构建于 ' + madeTimeHtml(made) + '。静态页只读；筛选、搜索、地图和源码出处见交互版。发现问题请<a href="' + rel(p, 'feedback.html') + '">反馈</a>。</p>';
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '资料总目录', desc: '书剑江湖百科静态资料总目录：分类归档、攻略、专题书、区域地图、物品来源、对话全集、副本图解、更新日志和全部实体页面入口。', made,
      crumbs: [{name: '书剑江湖百科', to: ''}, {name: '资料总目录'}],
      body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: '书剑江湖百科 · 资料总目录', description: '书剑江湖百科静态资料总目录。', url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
    }));
    add(p);
  }

  return urls;
}
