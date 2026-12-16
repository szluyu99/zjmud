// 静态「反馈与纠错」页：没有后端，表单内容拼成 GitHub Issue 预填链接，同时提供复制文本。
import fs from 'node:fs';
import path from 'node:path';
import { SITE, esc, absUrl, layout } from './static-shell.mjs';

export const GITHUB_REPO = 'https://github.com/szluyu99/zjmud';
export const GITHUB_ISSUES = GITHUB_REPO + '/issues';
export const GITHUB_NEW_ISSUE = GITHUB_REPO + '/issues/new';

export function writeFeedbackPage(data, gameId, out) {
  const p = 'feedback.html';
  const made = data.made || '';
  const body = '<h1>反馈与纠错</h1>' +
    '<p class="lead">发现资料错误、死链、缺漏或页面问题，可以直接提交到 GitHub Issue；也可以先生成一段文字复制，再到仓库提 issue。</p>' +
    '<div class="cards">' +
    '<a class="card" href="' + GITHUB_ISSUES + '" rel="noopener"><b>查看已有反馈</b><span>GitHub Issues 列表</span></a>' +
    '<a class="card" href="' + GITHUB_REPO + '" rel="noopener"><b>GitHub 仓库</b><span>源码、提交记录与说明</span></a>' +
    '<a class="card" href="p/' + gameId + '/index.html"><b>资料总目录</b><span>回到静态百科入口</span></a>' +
    '<a class="card" href="?g=' + gameId + '"><b>交互百科</b><span>打开可搜索的完整百科</span></a>' +
    '</div>' +
    '<form id="fb-form" class="fbfm" novalidate>' +
    '<label>问题类型<select id="fb-kind"><option value="bug">资料错误 / 死链</option><option value="data">内容缺失 / 需要补充</option><option value="ui">页面显示或体验问题</option><option value="feature">功能建议</option></select></label>' +
    '<label>页面地址<input id="fb-url" type="url" inputmode="url" autocomplete="off" placeholder="例如 https://szluyu99.github.io/zjmud/wiki/?g=zjmud#/skill/huashan-sword"></label>' +
    '<label>一句话标题<input id="fb-title" type="text" maxlength="120" required placeholder="例如：华山剑法页面拜师条件有误"></label>' +
    '<label>详细说明<textarea id="fb-detail" rows="6" placeholder="描述看到了什么、期望是什么、依据在哪里（源码路径、实测或截图说明）"></textarea></label>' +
    '<label>称呼（可选）<input id="fb-name" type="text" maxlength="40" placeholder="怎么称呼你"></label>' +
    '<div class="fbbtns"><a class="btn" id="fb-go" href="https://github.com/szluyu99/zjmud/issues/new" target="_blank" rel="noopener">打开 GitHub 新建 Issue</a><button type="button" class="btn" id="fb-copy">复制反馈内容</button></div>' +
    '</form>' +
    '<p class="muted" id="fb-status" aria-live="polite">提交会跳转到 GitHub 的新建 Issue 页面，需要登录 GitHub 账号；百科本身不收集或上传任何表单内容。</p>' +
    '<div class="note">也可以直接在 GitHub 仓库提交 Pull Request 修改资料或页面。资料来自游戏源码构建；如果源码与游戏内实际表现不一致，请把游戏内提示或复现步骤写进说明。</div>' +
    '<script>' +
    '(function(){' +
    'var form=document.getElementById("fb-form"),kind=document.getElementById("fb-kind"),url=document.getElementById("fb-url"),title=document.getElementById("fb-title"),detail=document.getElementById("fb-detail"),name=document.getElementById("fb-name"),status=document.getElementById("fb-status"),go=document.getElementById("fb-go");' +
    'var labels={"bug":"资料错误 / 死链","data":"内容缺失 / 需要补充","ui":"页面显示或体验问题","feature":"功能建议"};' +
    'var ghLabels={"bug":"bug","data":"bug","ui":"bug","feature":"enhancement"};var templates={"bug":"bug_report.md","data":"data_missing.md","ui":"ui_bug.md","feature":"feature_request.md"};' +
    'var q={};try{var u=new URLSearchParams(location.search);q={url:u.get("url")||"",title:u.get("title")||"",kind:u.get("kind")||""};}catch(e){}' +
    'if(q.url)url.value=q.url;if(q.title)title.value=q.title;if(q.kind&&labels[q.kind])kind.value=q.kind;' +
    'if(!url.value)url.value=location.href.split("#")[0];' +
    'function body(){var lines=[];lines.push("**类型**："+(labels[kind.value]||kind.value));if(url.value.trim())lines.push("**页面**："+url.value.trim());if(name.value.trim())lines.push("**称呼**："+name.value.trim());lines.push("");lines.push(detail.value.trim()||"（请补充说明）");return lines.join("\\n");}' +
    'function issueUrl(){var t=title.value.trim()||("[反馈] "+(labels[kind.value]||""));return "https://github.com/szluyu99/zjmud/issues/new?template="+encodeURIComponent(templates[kind.value]||"bug_report.md")+"&title="+encodeURIComponent(t)+"&body="+encodeURIComponent(body())+"&labels="+encodeURIComponent(ghLabels[kind.value]||"bug");}' +
    'function sync(){go.href=issueUrl();}' +
    'form.addEventListener("input",sync);form.addEventListener("change",sync);' +
    'form.addEventListener("submit",function(e){e.preventDefault();if(!title.value.trim()){title.focus();status.textContent="请先填一句话标题。";return;}sync();window.open(go.href,"_blank","noopener");status.textContent="已在新标签页打开 GitHub 新建 Issue；如果被拦截，请点「复制反馈内容」。";});' +
    'sync();' +
    'var copy=document.getElementById("fb-copy");copy.addEventListener("click",function(){var txt="标题："+(title.value.trim()||"[反馈]")+"\\n"+body();var done=function(){status.textContent="已复制反馈内容，可粘贴到 GitHub Issue 或其它地方。";};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(done,function(){prompt("复制反馈内容",txt);});else prompt("复制反馈内容",txt);});' +
    '})();' +
    '</script>';
  const desc = '书剑江湖百科反馈与纠错：提交资料错误、死链、缺漏或功能建议到 GitHub Issue。';
  fs.writeFileSync(path.join(out, 'wiki', p), layout({
    path: p, gameId, title: '反馈与纠错', desc, made,
    crumbs: [{ name: '书剑江湖百科', to: '' }, { name: '反馈与纠错' }],
    body, jsonLd: [{ '@context': 'https://schema.org', '@type': 'WebPage', name: '反馈与纠错 · 书剑江湖百科', description: desc, url: absUrl(p), isPartOf: { '@type': 'WebSite', name: '书剑江湖百科', url: SITE + '/wiki/?g=' + gameId } }],
  }));
  return { urls: [absUrl(p)] };
}
