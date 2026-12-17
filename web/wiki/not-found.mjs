// 站点 404 页：GitHub Pages 对不存在的路径会返回 site/404.html，这里给出回百科搜索、规则、提示原文和进游戏的入口。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, STATIC_CSS, GITHUB_REPO } from './static-shell.mjs';

export function writeNotFoundPage(data, gameId, out) {
  const base = new URL(SITE).pathname.replace(/\/$/, '') + '/';
  const w = base + 'wiki/';
  const dataCounts = {
    rooms: Object.keys((data && data.rooms) || {}).length,
    npcs: Object.keys((data && data.npcs) || {}).length,
    items: Object.keys((data && data.items) || {}).length,
    skills: Object.keys((data && data.skills) || {}).length,
    prompts: ((data && data.prompts) || []).length,
    help: ((data && data.help) || []).length,
  };
  const body = '<header class="sitehead"><nav class="sitenav" aria-label="站点导航">' +
    '<a href="' + w + 'p/' + gameId + '/index.html">资料总目录</a>' +
    '<a href="' + w + 'guide/index.html">攻略</a>' +
    '<a href="' + w + 'rule/index.html">规则</a>' +
    '<a href="' + w + 'cmd/index.html">指令</a>' +
    '<a href="' + w + 'prompts/index.html">提示原文</a>' +
    '<a href="' + w + 'search.html">搜索</a>' +
    '<a href="' + w + '?g=' + encodeURIComponent(gameId) + '">交互百科</a>' +
    '<a class="navplay" href="' + base + encodeURIComponent(gameId) + '/">进游戏</a>' +
    '<a class="navgh" href="' + GITHUB_REPO + '" rel="noopener" target="_blank">GitHub</a></nav></header>' +
    '<main><h1>页面不存在</h1><p class="lead">这个地址没有对应的百科页面，可能是链接写错、条目改过名，或者页面已经合并到别的分类里。</p>' +
    '<form class="searchform" action="' + w + 'search.html" method="get" role="search">' +
    '<input type="search" name="q" placeholder="搜索武功、人物、物品、地点、规则或提示原文…" aria-label="搜索资料" autocomplete="off"><button type="submit">搜索</button></form>' +
    '<div class="cards">' +
    '<a class="card" href="' + w + 'p/' + gameId + '/index.html"><b>资料总目录</b><span>全部实体页、全书和分类归档入口</span></a>' +
    '<a class="card" href="' + w + 'rule/index.html"><b>规则与机制</b><span>内功、战斗、毒药、宝石、买卖等玩法规则</span></a>' +
    '<a class="card" href="' + w + 'cmd/index.html"><b>指令手册</b><span>全部指令的用法、说明和源码出处</span></a>' +
    '<a class="card" href="' + w + 'prompts/index.html"><b>提示原文索引</b><span>' + dataCounts.prompts + ' 句游戏内提示原文与源码出处</span></a>' +
    '<a class="card" href="' + w + 'guide/index.html"><b>攻略与指南</b><span>新手指南、门派、武学、任务和地图攻略</span></a>' +
    '<a class="card" href="' + w + 'health.html"><b>数据体检报告</b><span>资料质量、缺口与一致性审计摘要</span></a>' +
    '<a class="card" href="' + w + 'feedback.html"><b>反馈与纠错</b><span>发现死链或错误可以提交 GitHub Issue</span></a>' +
    '</div>' +
    '<p class="muted">资料规模：' + dataCounts.rooms + ' 间地点、' + dataCounts.npcs + ' 位人物、' + dataCounts.items + ' 件物品、' + dataCounts.skills + ' 门武功、' + dataCounts.help + ' 篇帮助原文、' + dataCounts.prompts + ' 句提示原文。</p>' +
    '<p><a class="btn" href="' + w + '?g=' + encodeURIComponent(gameId) + '">回到交互百科首页 →</a></p></main>' +
    '<footer><div class="footlinks"><a href="' + base + '">站内游戏选择</a><a href="' + w + 'p/' + gameId + '/index.html">资料总目录</a><a href="' + w + 'search.html">搜索</a><a href="' + w + 'feedback.html">反馈与纠错</a><a href="' + GITHUB_REPO + '" rel="noopener" target="_blank">GitHub</a></div></footer>';
  const html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>页面不存在 · 书剑江湖百科</title><meta name="robots" content="noindex">' +
    '<link rel="icon" href="' + base + 'icons/zjmud-192.png">' +
    '<link rel="stylesheet" href="' + w + 'p/style.css"></head><body>' + body + '</body></html>';
  fs.writeFileSync(path.join(out, '404.html'), html);
  return { html };
}
