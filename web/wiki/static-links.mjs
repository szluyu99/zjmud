// 静态页链接路由：把交互版路由（#/kind/key）改写到已有静态页（rule/、tool/、guide/、p/…、cmd/、help/…）。
// 供规则页、工具页、指令页和静态站后处理共用；没有静态等价页时返回 null，调用方保留交互链接。
import path from 'node:path';
import { KIND, hashSlug } from './static-shell.mjs';
import { planSlugMap } from './plan-ask.mjs';
import { askSlugMap } from './ask-pages.mjs';

// 明确写给交互版用的入口（「打开…详情」「交互版…」「在百科里打开这一页」等），后处理时保持原样
const KEEP_CTA = /交互版|在百科里打开|在交互百科里|打开(?:武功|人物|物品|地点|门派|所属武功|区域|入口房间)详情|打开区域页|看全景图|提交反馈|在交互百科反馈/;

export function makeStaticRouter(ctx) {
  const { data, maps, gameId } = ctx;
  const guideSet = ctx.guideSet || new Set();
  const ruleSet = ctx.ruleSet || new Set();
  const toolSet = ctx.toolSet || new Set();
  const cmdSet = ctx.cmdSet || new Set();
  const helpSlugMap = ctx.helpSlugMap || {};
  const slotPages = ctx.slotPages || new Set();
  const cmpPages = ctx.cmpPages || new Set();
  const planMap = ctx.planSlugMap || (data ? planSlugMap(data) : new Map());
  const askMap = ctx.askSlugMap || (data ? askSlugMap(data) : new Map());
  const atlasRegions = ctx.atlasRegions || {};
  const regionPages = ctx.regionPages || new Set(Object.keys(data.regions || {}).filter((k) => (((data.regions || {})[k] || {}).rooms || []).some((f) => data.rooms[f])));
  const famSlugs = (maps && maps.fam) || {};
  const ENTITY = new Set(['skill', 'npc', 'item', 'room', 'fam', 'pfm']);
  const entityTarget = (kind, key) => maps && maps[kind] && maps[kind][key] ? 'p/' + gameId + '/' + KIND[kind].dir + '/' + maps[kind][key] + '.html' : null;

  // 返回 wiki 根目录下的静态目标（如 'rule/neili.html'），或 { dead: true }（实体不存在应去掉链接），或 null（保留交互链接）
  const resolve = (rest) => {
    const qAt = rest.indexOf('?');
    const pathPart = qAt >= 0 ? rest.slice(0, qAt) : rest;
    const query = qAt >= 0 ? rest.slice(qAt) : '';
    const seg = pathPart.split('/');
    const kind = seg[0] || '';
    let key = seg.slice(1).join('/');
    try { key = decodeURIComponent(key); } catch {}
    if (!kind) return null;
    if (ENTITY.has(kind)) {
      if (!key) {
        if (kind === 'fam') return 'fam/index.html';
        if (kind === 'pfm') return 'p/' + gameId + '/list/pfms.html';
        return null;
      }
      const t = entityTarget(kind, key);
      return t || { dead: true };
    }
    if (kind === 'region') {
      if (!key) return 'region/index.html';
      return regionPages.has(key) ? 'region/' + key + '.html' : null;
    }
    if (kind === 'atlas') {
      if (!key) return 'region/index.html';
      if (atlasRegions[key] || regionPages.has(key)) return 'region/' + key + '.html';
      return data.rooms && Object.keys(data.rooms).some((f) => String(f).split('/')[2] === key) ? 'region/index.html' : 'p/' + gameId + '/list/rooms.html';
    }
    if (kind === 'place') return key && toolSet.has('place-' + key) ? 'tool/place-' + key + '.html' : 'tool/places.html';
    if (kind === 'rank') return /(?:^|[?&])g=(?:%E5%A5%B3%E6%80%A7|女性)/.test(query) ? 'tool/rank-female.html' : 'tool/rank.html';
    if (kind === 'cmd') {
      if (!key) return 'cmd/index.html';
      return cmdSet.has(key) ? 'cmd/' + key + '.html' : 'cmd/index.html';
    }
    if (kind === 'moves') {
      if (!key) return ruleSet.has('moves') ? 'rule/moves.html' : null;
      return maps && maps.skill && maps.skill[key] ? entityTarget('skill', key) + '#moves' : (ruleSet.has('moves') ? 'rule/moves.html' : null);
    }
    if (kind === 'meridian') {
      if (!ruleSet.has('meridian')) return null;
      if (!key) return 'rule/meridian.html';
      return 'rule/meridian.html#mer-' + hashSlug(key, 'mer');
    }
    if (kind === 'line') {
      if (!key) return /f=gap/.test(query) ? 'talk/index.html' : 'story/lines.html';
      const n = data.npcs && data.npcs[key];
      if (n && (n.story || []).length) return 'story/lines.html#' + hashSlug(key, 'line');
      return entityTarget('npc', key) || 'story/lines.html';
    }
    if (kind === 'graph' || kind === 'tree') {
      if (!key) return 'training/index.html';
      return famSlugs[key] ? 'training/' + famSlugs[key] + '.html' : 'fam/index.html';
    }
    if (kind === 'help') {
      if (!key) return 'help/index.html';
      if (helpSlugMap[key]) return 'help/' + helpSlugMap[key] + '.html';
      // help 里没有这一篇：命令名能对上指令手册就给指令页，否则回帮助索引
      if (cmdSet.has(key)) return 'cmd/' + key + '.html';
      return 'help/index.html';
    }
    if (kind === 'search') return key ? 'search.html?q=' + encodeURIComponent(key) : 'search.html';
    if (kind === 'slot') {
      if (key && slotPages.has(key)) return 'tool/slot-' + key.replace(/[^a-z0-9]+/g, '-') + '.html';
      return toolSet.has('slot') ? 'tool/slot.html' : null;
    }
    if (kind === 'quick') return toolSet.has('quick') ? 'tool/quick.html' : null;
    if (kind === 'secret') return toolSet.has('secret') ? 'tool/secret.html' : null;
    if (kind === 'dead') return toolSet.has('dead') ? 'tool/dead.html' : null;
    if (kind === 'penalty') return toolSet.has('penalty') ? 'tool/penalty.html' : null;
    if (kind === 'today') return toolSet.has('today') ? 'tool/today.html' : null;
    if (kind === 'topics') return toolSet.has('topics') ? 'tool/topics.html' : null;
    if (kind === 'choose') return ruleSet.has('choose') ? 'rule/choose.html' : null;
    if (kind === 'cmp') {
      const tm = /(?:^|[?&])type=([^&]+)/.exec(query);
      let t = ''; try { t = tm ? decodeURIComponent(tm[1]) : ''; } catch {}
      if (key) {
        if (t && cmpPages.has(key + '-' + t)) return 'cmp/' + key + '-' + t + '.html';
        if (cmpPages.has(key)) return 'cmp/' + key + '.html';
      }
      return 'cmp/index.html';
    }
    if (kind === 'journey' && data.journeys?.[key]?.steps) return 'guide/path-' + key + '.html';
    if (kind === 'plan') {
      if (!key) return 'plan/index.html';
      return planMap.has(key) ? 'plan/' + planMap.get(key) + '.html' : 'plan/index.html';
    }
    if (kind === 'ask') {
      if (!key) return 'ask/index.html';
      return askMap.has(key) ? 'ask/' + askMap.get(key) + '.html' : 'ask/index.html';
    }
    if (kind === 'calc') return 'calc.html';
    if (kind === 'topics') return toolSet.has('topics') ? 'tool/topics.html' : null;
    if (kind === 'data') return 'data.html';
    if (kind === 'about') return 'about.html';
    if (kind === 'all') return 'all.html';
    if (kind === 'changes') return 'changes.html';
    const SPECIAL = {
      fams: 'p/' + gameId + '/list/fams.html', npcs: 'p/' + gameId + '/list/npcs.html', items: 'p/' + gameId + '/list/items.html',
      skills: 'p/' + gameId + '/list/skills.html', rooms: 'p/' + gameId + '/list/rooms.html', pfm: 'p/' + gameId + '/list/pfms.html',
      shops: 'item/shops.html', learn: 'fam/index.html', find: 'item/index.html', route: 'region/index.html',
      gap: guideSet.has('unconnected') ? 'guide/unconnected.html' : 'health.html',
      quest: 'story/quests.html', events: toolSet.has('events') ? 'tool/events.html' : null,
      questmap: toolSet.has('questmap') ? 'tool/questmap.html' : null,
      myth: guideSet.has('myth') ? 'guide/myth.html' : null,
      labels: 'story/marks.html', net: 'story/marks.html',
      prompts: 'prompts/index.html', story: 'story/index.html', item: 'item/index.html', talk: 'talk/index.html',
      training: 'training/index.html', dungeon: 'dungeon/index.html', topic: 'topic/index.html', updates: 'updates/index.html',
    };
    if (Object.prototype.hasOwnProperty.call(SPECIAL, kind) && !key) return SPECIAL[kind];
    if (ruleSet.has(kind)) return 'rule/' + kind + '.html';
    if (toolSet.has(kind)) return 'tool/' + kind + '.html';
    if (guideSet.has(kind)) return 'guide/' + kind + '.html';
    return null;
  };

  // 把一段 HTML 里指向交互版的链接改到静态页；from 是当前页在 wiki 下的路径（如 'tool/quick.html'）。
  // 按开标签逐段改（有的页面把 <a> 嵌在 <a> 里，按整段 <a>…</a> 匹配会漏掉里面的链接）。
  // opts.keepCta=true 时，明确写给交互版用的入口链接保持为交互链接。
  const rewriteHtml = (html, from, opts = {}) => {
    const rootRel = '../'.repeat(String(from || '').split('/').length - 1);
    const fromDir = path.posix.dirname(String(from || ''));
    const relTo = (target) => path.posix.relative(fromDir === '.' ? '' : fromDir, target) || '.';
    const marker = '?g=' + gameId + '#/';
    const deadHrefs = new Set();
    let out = html.replace(/<a\b([^>]*?)href="([^"]*)"([^>]*)>/g, (m, pre, href, post, offset, str) => {
      let rest = null;
      const gi = href.indexOf(marker);
      if (gi >= 0) rest = href.slice(gi + marker.length);
      else if (href.startsWith('#/')) rest = href.slice(2);
      else return m;
      const after = str.slice(offset + m.length, offset + m.length + 160).split(/<a\b|<\/a>/)[0].replace(/<[^>]+>/g, '').trim();
      if (opts.keepCta && KEEP_CTA.test(after)) {
        if (href.startsWith('#/')) return m.replace('href="' + href + '"', 'href="' + rootRel + '?g=' + gameId + '#/' + rest + '"');
        return m;
      }
      const target = resolve(rest);
      if (target && target.dead) { deadHrefs.add(href); return m; }
      let link;
      if (target) {
        const hi2 = target.indexOf('#');
        const tp = hi2 >= 0 ? target.slice(0, hi2) : target;
        const fr = hi2 >= 0 ? target.slice(hi2) : '';
        link = relTo(tp) + fr;
      } else link = rootRel + '?g=' + gameId + '#/' + rest;
      return m.replace('href="' + href + '"', 'href="' + link + '"');
    });
    for (const href of deadHrefs) {
      const escHref = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp('<a\\b[^>]*href="' + escHref + '"[^>]*>([\\s\\S]*?)</a>', 'g'), '$1');
    }
    return out;
  };
  return { resolve, rewriteHtml };
}
