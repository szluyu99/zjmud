// 静态专题聚合页：把攻略、归档入口和相关帮助原文按主题串起来。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, absUrl, layout } from './static-shell.mjs';
import { helpSlugs } from './help-pages.mjs';

const TOPICS = [
  {
    slug: 'xinshou', title: '新手入门', desc: '第一次进《书剑江湖》该做什么：出生、武馆、拜师、第一笔钱和最容易踩的坑。',
    intro: '刚进江湖先看这一组：从出生选性格到武馆打杂，再到拜师和第一门武功。',
    guides: ['start', 'faq', 'fams-learn', 'clean-1800', 'roadmap'],
    archives: [['p/zjmud/index.html', '资料总目录'], ['rule/index.html', '规则与机制'], ['tool/index.html', '工具与索引'], ['cmd/index.html', '指令手册'], ['prompts/index.html', '提示原文索引'], ['p/zjmud/list/index.html', '分类归档总览'], ['health.html', '数据体检报告']],
    help: ['newbie/newbie1', 'newbie/newbie2', 'newbie/newbie3', 'newbie/gonglue1', 'newbie/character', 'newbie/cmds', 'faq', 'freequest'],
  },
  {
    slug: 'wuxue', title: '武学与绝招', desc: '武功、绝招、秘籍、读书、修炼和打斗规则：怎么学、怎么练、怎么打。',
    intro: '武功怎么激发、绝招条件怎么读、书怎么读、打坐为什么上限不涨，都在这里。',
    guides: ['pfms', 'lonely-sword', 'books', 'train', 'fight', 'gear', 'skill-acquire'],
    archives: [['rule/index.html', '规则与机制'], ['tool/index.html', '工具与索引'], ['cmd/index.html', '指令手册'], ['p/zjmud/list/skills.html', '全部武功'], ['p/zjmud/list/pfms.html', '全部绝招'], ['p/zjmud/list/items.html', '全部物品']],
    help: ['newbie/newbie4', 'newbie/special', 'force', 'cmdskill', 'feature/feature'],
  },
  {
    slug: 'menpai', title: '门派与师承', desc: '门派一览、拜师收徒条件、师门任务、师承关系和门派竞技。',
    intro: '选哪个门派、谁肯收徒、拜师之后怎么跟师父做任务拿经验，这一组按门派串起来。',
    guides: ['fams-learn', 'quest', 'pvp', 'titles'],
    archives: [['p/zjmud/list/fams.html', '门派一览'], ['fam/index.html', '门派专题'], ['training/index.html', '武学修炼全书'], ['rule/index.html', '规则与机制'], ['p/zjmud/list/npcs.html', '人物（按门派）']],
    help: ['feature/feature2', 'menpai/huashan', 'menpai/wudang', 'menpai/shaolin', 'menpai/gaibang', 'menpai/gumu', 'menpai/emei', 'menpai/taohua', 'menpai/quanzhen', 'menpai/xingxiu', 'menpai/xiaoyao', 'menpai/murong', 'menpai/ouyang', 'menpai/duan', 'menpai/lingjiu', 'menpai/shenlong', 'menpai/xuedao', 'menpai/xueshan', 'menpai/mizong', 'menpai/hu', 'menpai/wuguan'],
  },
  {
    slug: 'ditu', title: '地图与出行', desc: '书剑江湖怎么赶路：全景图、fly 飞行、车马坐骑、侠客岛和梅庄路线。',
    intro: '认路、赶路、飞城市、坐马车、骑马，以及侠客岛和梅庄这种要按步骤进的地方。',
    guides: ['fly', 'mount', 'xiakedao', 'meizhuang', 'room-entry'],
    archives: [['p/zjmud/list/rooms.html', '全部区域'], ['region/index.html', '区域导览'], ['tool/index.html', '工具与索引'], ['dungeon/index.html', '副本与迷宫图解']],
    help: ['maps', 'mapall', 'map_jt', 'map_yz', 'map_ws', 'map_xkd', 'map_mz', 'map_nh', 'map_gm', 'map_sl', 'map_wd'],
  },
  {
    slug: 'wupin', title: '物品与秘籍', desc: '物品来源、商店与赚钱、秘籍与读书、生活技能、装备与铸造宝石。',
    intro: '物品从哪里来、怎么换钱、秘籍怎么读、装备和铸造怎么玩。',
    guides: ['money', 'life', 'forge', 'gear', 'books'],
    archives: [['p/zjmud/list/items.html', '全部物品'], ['item/index.html', '物品获取全书'], ['p/zjmud/list/rooms.html', '全部地点']],
    help: ['newbie/shop', 'newbie/weapon', 'newbie/chuwudai', 'jinshe', 'faq', 'cmdaction'],
  },
  {
    slug: 'renwu', title: '任务与奇遇', desc: '任务、师门任务、副本、屠龙刀与倚天剑、奇遇传说和每日时间表。',
    intro: '哪些事按时间发生、哪些要组队、哪些每天只能做几次：任务、副本、整点事件和奇遇。',
    guides: ['quest', 'fuben', 'tulong', 'myth', 'clean-1800', 'pvp'],
    archives: [['p/zjmud/list/npcs.html', '全部人物'], ['p/zjmud/list/rooms.html', '全部地点'], ['story/index.html', '任务与剧情书']],
    help: ['freequest', 'newbie/newbie4', 'faq', 'cmdsystem'],
  },
];

export function writeTopics(data, gameId, out, opts = {}) {
  const dir = path.join(out, 'wiki', 'topic');
  fs.mkdirSync(dir, { recursive: true });
  const made = data.made || '';
  const metaBySlug = new Map((opts.guidesMeta || []).map((g) => [g.slug, g]));
  const { map: helpMap } = helpSlugs(data);
  const rel = (from, to) => path.posix.relative(path.posix.dirname(from), to);
  const urls = [];
  const cards = (from, gs) => '<div class="cards">' + gs.map((slug) => {
    const m = metaBySlug.get(slug) || { slug, title: slug, desc: '' };
    return '<a class="card" href="' + rel(from, 'guide/' + slug + '.html') + '"><b>' + esc(m.title) + '</b><span>' + esc(m.desc) + '</span></a>';
  }).join('') + '</div>';
  const topicCard = (from, t) => '<a class="card" href="' + rel(from, 'topic/' + t.slug + '.html') + '"><b>' + esc(t.title) + '</b><span>' + esc(t.desc) + '</span></a>';

  for (const t of TOPICS) {
    const p = 'topic/' + t.slug + '.html';
    const guides = t.guides.filter((s) => metaBySlug.has(s));
    const help = (t.help || []).filter((k) => helpMap[k]);
    const other = TOPICS.filter((x) => x.slug !== t.slug);
    const body = '<h1>' + esc(t.title) + '</h1><p class="lead">' + esc(t.desc) + '</p><p>' + esc(t.intro) + '</p>' +
      '<h2>攻略文章（' + guides.length + ' 篇）</h2>' + cards(p, guides) +
      '<h2>浏览实体</h2><p class="linklist">' + t.archives.map(([to, label]) => '<a class="tag" href="' + rel(p, to) + '">' + esc(label) + '</a>').join('') +
      (t.slug === 'menpai' ? '<a class="tag" href="' + rel(p, 'p/' + gameId + '/list/fams.html') + '">全部门派页</a>' : '') + '</p>' +
      (help.length ? '<h2>相关帮助原文</h2><p class="linklist">' + help.map((k) => '<a class="tag" href="' + rel(p, 'help/' + helpMap[k] + '.html') + '">' + esc(((data.help || []).find((h) => h.k === k) || {}).t || k) + '</a>').join('') + '</p>' : '') +
      '<h2>其他专题</h2><div class="cards">' + other.map((x) => topicCard(p, x)).join('') + '</div>' +
      '<p class="go"><a class="btn" href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录 →</a></p>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: t.title + ' · 书剑江湖百科',
      description: t.desc, url: absUrl(p),
      isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: t.title, desc: t.desc, made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '专题', to: 'topic/index.html' }, { name: t.title }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
  }
  // 专题索引
  {
    const p = 'topic/index.html';
    const body = '<h1>专题</h1><p class="lead">按主题聚合的攻略、归档入口和游戏帮助原文，适合按玩法方向找内容。</p>' +
      '<div class="cards">' + TOPICS.map((t) => topicCard(p, t)).join('') + '</div>' +
      '<p class="muted">回到 <a href="' + rel(p, 'p/' + gameId + '/index.html') + '">资料总目录</a> · <a href="' + rel(p, 'guide/index.html') + '">全部攻略</a></p>';
    const ld = {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: '专题 · 书剑江湖百科',
      description: '书剑江湖百科专题聚合：新手入门、武学与绝招、门派与师承、地图与出行、物品与秘籍、任务与奇遇。',
      url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId },
    };
    fs.writeFileSync(path.join(out, 'wiki', p), layout({
      path: p, gameId, title: '专题', desc: '书剑江湖百科专题聚合页。', made,
      crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '专题' }],
      body, jsonLd: [ld],
    }));
    urls.push(absUrl(p));
  }
  return { urls };
}

export { TOPICS };
