(function () {
  var idx = [], docs = [], hits = [], curK = '', terms = [], fullLoaded = false, loadErr = false;
  var inp = document.getElementById('sq'), res = document.getElementById('sres'), cnt = document.getElementById('scount'),
    more = document.getElementById('smore'), form = document.getElementById('sform'), kindsEl = document.getElementById('skinds');
  var limit = 80;
  var next = document.createElement('button');
  next.type = 'button';
  next.textContent = '再显示 80 条';
  next.hidden = true;
  next.onclick = function () { limit += 80; render(); };
  more.after(next);
  var facet = document.getElementById('sfilter');
  facet.value = new URLSearchParams(location.search).get('facet') || '';
  facet.onchange = function () { curK = ''; run(); syncUrl(); };
  var T2S = __T2S__;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function t2s(s) { s = String(s == null ? '' : s); var o = ''; for (var i = 0; i < s.length; i++) { var c = s[i]; o += (T2S[c] || c); } return o; }
  function reEsc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function hl(s, ts) {
    s = String(s == null ? '' : s);
    if (!ts || !ts.length) return esc(s);
    var re = new RegExp('(' + ts.map(reEsc).join('|') + ')', 'gi');
    var parts = s.split(re), out = '';
    for (var i = 0; i < parts.length; i++) out += (i % 2 ? '<mark>' + esc(parts[i]) + '</mark>' : esc(parts[i]));
    return out;
  }
  function snip(s, ts) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    var low = s.toLowerCase(), at = -1;
    for (var i = 0; i < ts.length; i++) { var p = low.indexOf(ts[i]); if (p >= 0 && (at < 0 || p < at)) at = p; }
    if (at < 0) at = 0;
    var a = Math.max(0, at - 45), b = Math.min(s.length, at + 130);
    return (a ? '…' : '') + s.slice(a, b) + (b < s.length ? '…' : '');
  }
  function parseParams() {
    var o = { q: '', k: '' };
    try { var u = new URLSearchParams(location.search); o.q = u.get('q') || ''; o.k = t2s(u.get('k') || ''); } catch (e) {}
    return o;
  }
  function syncUrl() {
    try {
      var u = new URL(location.href), q = inp.value.trim();
      if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
      if (curK) u.searchParams.set('k', curK); else u.searchParams.delete('k');
      if (facet.value) u.searchParams.set('facet',facet.value); else u.searchParams.delete('facet');
      history.replaceState(null, '', u);
    } catch (e) {}
  }
  function buildHits() {
    var raw = inp.value.trim(); hits = []; curKMap = {};
    if (!raw && !facet.value) { terms = []; return; }
    raw = t2s(raw).replace(/[？?。]+$/,'').replace(/^(?:我想学会?|怎么学会?|如何学会?|哪里能学|怎么获得|哪里能买到)/,'')
      .replace(/(?:怎么学|如何学|找谁学|哪里学|怎么获得|怎么拿|哪儿买|哪里买|在哪买|在哪里|在哪儿|在哪|怎么去)$/,'').trim() || raw;
    terms = raw.toLowerCase().split(/\s+/).filter(Boolean).map(function (t) { return t2s(t); });
    if (!terms.length && !facet.value) return;
    var lowAll = t2s(raw.toLowerCase());
    // 同一个页面在名称索引和全文文档里各有一条时，合并成一条结果（名称条目为准，摘要用全文片段），
    // 不再让「华山派」「扬州」这类查询出现两条一模一样的链接。
    var byPK = {}, byPKN = {};
    function mergeInto(h, e, sc) {
      h.doc = true;
      if (!h.e.x && e.x) h.e = { n: h.e.n, k: h.e.k, p: h.e.p, d: h.e.d, x: e.x };
      if (sc > h.score) h.score = sc;
    }
    function add(e, isDoc) {
      if (facet.value && (!e.tags || e.tags.indexOf(facet.value)<0)) return;
      var title = String(e.n || ''), tl = title.toLowerCase();
      var meta = isDoc ? String(e.k || '') : String(e.k || '') + ' ' + String(e.d || '');
      var body = isDoc ? String(e.x || '') : String(e.d || '');
      var py = String(e.py || '').toLowerCase();
      var hay = e.searchable || (e.searchable = tl + ' ' + t2s(meta).toLowerCase() + ' ' + t2s(body).toLowerCase() + (py ? ' ' + py : ''));
      for (var i = 0; i < terms.length; i++) {
        var term = terms[i];
        if (hay.indexOf(term) >= 0) continue;
        // 纯字母查询按拼音首字母匹配（dgjj → 独孤九剑），只有名字带 py 的条目能命中
        if (/^[a-z]+$/.test(term) && py && py.indexOf(term) >= 0) { hay += ' ' + term; continue; }
        return;
      }
      var sc = 0;
      if (tl === lowAll) sc += 200; else if (tl.indexOf(lowAll) === 0) sc += 120; else if (tl.indexOf(lowAll) >= 0) sc += 80;
      var tHit = 0;
      for (var i = 0; i < terms.length; i++) {
        var p = tl.indexOf(terms[i]);
        if (p >= 0) { tHit++; sc += (p === 0 ? 8 : 4); }
        var cnt2 = hay.split(terms[i]).length - 1;
        sc += Math.min(cnt2, 5);
      }
      if (tHit === terms.length) sc += 50; else if (!tHit) sc -= 20;
      if (!isDoc) sc += 4;
      var pk = e.k + '|' + e.p;
      if (isDoc) {
        var ex = byPKN[pk + '|' + title];
        if (ex) { mergeInto(ex, e, sc); return; }
        var group = byPK[pk];
        if (group) {
          for (var gi = 0; gi < group.length; gi++) {
            var g = group[gi];
            var gn = String(g.e.n || '');
            if (title === gn || title.indexOf(gn + ' · ') === 0 || gn.indexOf(title + ' · ') === 0) { mergeInto(g, e, sc); return; }
          }
        }
      }
      var hit = { e: e, doc: !!isDoc, score: sc };
      hits.push(hit);
      byPKN[pk + '|' + title] = hit;
      (byPK[pk] = byPK[pk] || []).push(hit);
    }
    for (var i = 0; i < idx.length; i++) add(idx[i], false);
    for (var i = 0; i < docs.length; i++) add(docs[i], true);
    hits.sort(function (a, b) {
      return (b.score - a.score) || (String(a.e.n || '').length - String(b.e.n || '').length) || String(a.e.n || '').localeCompare(String(b.e.n || ''));
    });
  }
  var curKMap = {};
  function renderKinds() {
    var total = hits.length;
    if (!total || !terms.length) { kindsEl.innerHTML = ''; return; }
    var counts = {};
    for (var i = 0; i < hits.length; i++) { var k = String(hits[i].e.k || '其他'); counts[k] = (counts[k] || 0) + 1; }
    var ks = Object.keys(counts).sort(function (a, b) { return (counts[b] - counts[a]) || a.localeCompare(b); });
    if (ks.length < 2) { kindsEl.innerHTML = ''; return; }
    var html = '<button type="button" data-k="" class="' + (curK ? '' : 'on') + '">全部 ' + total + '</button>';
    for (var j = 0; j < ks.length; j++) html += '<button type="button" data-k="' + esc(ks[j]) + '" class="' + (curK === ks[j] ? 'on' : '') + '">' + esc(ks[j]) + ' ' + counts[ks[j]] + '</button>';
    kindsEl.innerHTML = html;
  }
  function render() {
    var raw = inp.value.trim();
    next.hidden = true;
    if ((!raw || !terms.length) && !facet.value) {
      res.innerHTML = ''; kindsEl.innerHTML = '';
      cnt.textContent = '共 ' + idx.length + ' 条资料' + (fullLoaded ? '' : '（全文索引载入中…）') + '，输入名称开始搜索。'; more.textContent = '';
      return;
    }
    var counts = {};
    for (var ci = 0; ci < hits.length; ci++) { var ck = String(hits[ci].e.k || '其他'); counts[ck] = (counts[ck] || 0) + 1; }
    if (curK && !counts[curK]) curK = '';
    renderKinds();
    var list = curK ? hits.filter(function (h) { return String(h.e.k || '其他') === curK; }) : hits;
    var shown = list.slice(0, limit);
    next.hidden = shown.length >= list.length;
    res.innerHTML = shown.map(function (h) {
      var e = h.e;
      var sub = h.doc ? '<span class="sd">' + hl(snip(e.x, terms), terms) + '</span>'
        : (e.d ? '<span class="sd">' + hl(e.d, terms) + '</span>' : (e.x ? '<span class="sd">' + hl(snip(e.x, terms), terms) + '</span>' : ''));
      return '<li><a href="' + esc(e.p) + '">' + hl(e.n, terms) + '</a><span class="sp">' + esc(e.k) + '</span>' + sub + '</li>';
    }).join('');
    var base = curK ? ('找到 ' + list.length + ' 条（类别「' + curK + '」，全部 ' + hits.length + ' 条）') : ('找到 ' + hits.length + ' 条' + (fullLoaded ? '（名称和全文）' : '（名称；全文索引载入中…）'));
    cnt.textContent = base + (list.length > shown.length ? '（已显示 '+shown.length+' 条）' : '');
    if (!fullLoaded && !loadErr) more.textContent = '正在后台载入全文索引（攻略、帮助原文、地点与人物描述、提示原文），载入后自动补全结果。';
    else more.textContent = list.length > shown.length ? '还有 ' + (list.length - shown.length) + ' 条，换更精确的关键词或按类别筛选。' : '';
  }
  function run() { limit=80; buildHits(); render(); }
  form.addEventListener('submit', function (e) { e.preventDefault(); curK = ''; run(); syncUrl(); });
  inp.addEventListener('input', function () { curK = ''; run(); syncUrl(); });
  kindsEl.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button[data-k]') : null;
    if (!b) return;
    limit=80; curK = b.getAttribute('data-k') || ''; render(); syncUrl();
  });
  var p0 = parseParams();
  if (p0.q) inp.value = p0.q;
  if (p0.k) curK = p0.k;
  if (p0.q) cnt.textContent = '正在载入名称索引…';
  fetch('search-index.json').then(function (r) { return r.json(); }).then(function (a) {
    idx = a || [];
    run();
    // 先出名称结果，再在后台补全文文档；全文到了再重算一遍
    Promise.all([
      fetch('search-content.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
      fetch('search-prompts.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
    ]).then(function (b) {
      docs = (b[0] || []).concat(b[1] || []);
      fullLoaded = true;
      run();
    }).catch(function () { loadErr = true; render(); });
  }).catch(function () { cnt.textContent = '索引载入失败，请刷新重试。'; });
})();
