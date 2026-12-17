(function () {
  var idx = [], docs = [], hits = [], curK = '', terms = [];
  var inp = document.getElementById('sq'), res = document.getElementById('sres'), cnt = document.getElementById('scount'),
    more = document.getElementById('smore'), form = document.getElementById('sform'), kindsEl = document.getElementById('skinds');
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
      history.replaceState(null, '', u);
    } catch (e) {}
  }
  function buildHits() {
    var raw = inp.value.trim(); hits = [];
    if (!raw) { terms = []; return; }
    terms = raw.toLowerCase().split(/\s+/).filter(Boolean).map(function (t) { return t2s(t); });
    if (!terms.length) return;
    var lowAll = t2s(raw.toLowerCase());
    function add(e, isDoc) {
      var title = String(e.n || ''), tl = title.toLowerCase();
      var meta = isDoc ? String(e.k || '') : String(e.k || '') + ' ' + String(e.d || '');
      var body = isDoc ? String(e.x || '') : String(e.d || '');
      var py = String(e.py || '').toLowerCase();
      var hay = tl + ' ' + t2s(meta).toLowerCase() + ' ' + t2s(body).toLowerCase() + (py ? ' ' + py : '');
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
      hits.push({ e: e, doc: !!isDoc, score: sc });
    }
    for (var i = 0; i < idx.length; i++) add(idx[i], false);
    for (var i = 0; i < docs.length; i++) add(docs[i], true);
    hits.sort(function (a, b) {
      return (b.score - a.score) || (String(a.e.n || '').length - String(b.e.n || '').length) || String(a.e.n || '').localeCompare(String(b.e.n || ''));
    });
  }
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
    if (!raw || !terms.length) {
      res.innerHTML = ''; kindsEl.innerHTML = '';
      cnt.textContent = '共 ' + idx.length + ' 条资料，输入名称开始搜索。'; more.textContent = '';
      return;
    }
    var counts = {};
    for (var ci = 0; ci < hits.length; ci++) { var ck = String(hits[ci].e.k || '其他'); counts[ck] = (counts[ck] || 0) + 1; }
    if (curK && !counts[curK]) curK = '';
    renderKinds();
    var list = curK ? hits.filter(function (h) { return String(h.e.k || '其他') === curK; }) : hits;
    var shown = list.slice(0, 80);
    res.innerHTML = shown.map(function (h) {
      var e = h.e;
      var sub = h.doc ? '<span class="sd">' + hl(snip(e.x, terms), terms) + '</span>'
        : (e.d ? '<span class="sd">' + hl(e.d, terms) + '</span>' : (e.x ? '<span class="sd">' + hl(snip(e.x, terms), terms) + '</span>' : ''));
      return '<li><a href="' + esc(e.p) + '">' + hl(e.n, terms) + '</a><span class="sp">' + esc(e.k) + '</span>' + sub + '</li>';
    }).join('');
    var base = curK ? ('找到 ' + list.length + ' 条（类别「' + curK + '」，全部 ' + hits.length + ' 条）') : ('找到 ' + hits.length + ' 条（名称和全文）');
    cnt.textContent = base + (list.length > shown.length ? '（只显示前 80 条）' : '');
    more.textContent = list.length > shown.length ? '还有 ' + (list.length - shown.length) + ' 条，换更精确的关键词或按类别筛选。' : '';
  }
  function run() { buildHits(); render(); }
  form.addEventListener('submit', function (e) { e.preventDefault(); curK = ''; run(); syncUrl(); });
  inp.addEventListener('input', function () { curK = ''; run(); syncUrl(); });
  kindsEl.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('button[data-k]') : null;
    if (!b) return;
    curK = b.getAttribute('data-k') || ''; render(); syncUrl();
  });
  var p0 = parseParams();
  if (p0.q) inp.value = p0.q;
  if (p0.k) curK = p0.k;
  Promise.all([
    fetch('search-index.json').then(function (r) { return r.json(); }),
    fetch('search-content.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
    fetch('search-prompts.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }),
  ]).then(function (a) { idx = a[0] || []; docs = (a[1] || []).concat(a[2] || []); run(); })
    .catch(function () { cnt.textContent = '索引载入失败，请刷新重试。'; });
})();
