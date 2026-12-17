(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $('calc-form'), out = $('calc-out');
  if (!form || !out) return;
  var DATA = null;
  var num = function (id) { var e = $(id); var v = e ? Number(e.value) : 0; return isFinite(v) ? v : 0; };
  var chk = function (id) { var e = $(id); return !!(e && e.checked); };
  var sel = function (id) { var e = $(id); return e ? e.value : ''; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var validPower = function (exp) {
    if (exp < 2000000) return Math.floor(exp / 1000);
    exp -= 2000000;
    if (exp < 1000000) return 2000 + Math.floor(exp / 10000);
    return 2000 + 100 + Math.floor((exp - 1000000) / 2000);
  };
  var levelPower = function (lv, exp, attr, extra) {
    var level = lv + extra;
    if (level < 1) return Math.floor(validPower(exp) / 2 / 30 * attr);
    var cubed = level > 500 ? Math.floor(level * level / 10000 * level) : Math.floor(level * level * level / 10000);
    return Math.floor((cubed + validPower(exp)) / 30 * attr);
  };
  var cap = function (x) { return x > 400 ? Math.floor((x - 400) / 4) + 300 : x > 200 ? Math.floor((x - 200) / 2) + 200 : x; };
  // LPC 公式求值（和交互版 evalDmgExpr 同一套）；random(x) 取 0..x-1，除法整数截断，遇到运行时对象返回 null
  var evalDmgExpr = function (src, V, hi) {
    var e = String(src || '')
      .replace(/me\s*->\s*query\s*\(\s*"max_qi"\s*\)/g, 'maxqi')
      .replace(/me\s*->\s*query\s*\(\s*"max_neili"\s*\)/g, 'maxneili')
      .replace(/target\s*->\s*query\s*\(\s*"max_neili"\s*\)/g, 'targetneili')
      .replace(/me\s*->\s*query_skill\s*\(\s*"[^"]+"\s*,\s*1\s*\)/g, 'related')
      .replace(/me\s*->\s*query_skill\s*\(\s*"[^"]+"\s*\)/g, 'related')
      .replace(/\s+/g, '');
    if (!e) return null;
    var toks = e.match(/\d+|[a-zA-Z_]+|[()+\-*/]/g) || [];
    var i = 0;
    var next = function () { return toks[i++]; };
    var peek = function () { return toks[i]; };
    var factor, term, expr;
    factor = function () {
      var t = next();
      if (t === '(') { var v = expr(); if (next() !== ')') throw 0; return v; }
      if (t === 'random') {
        if (next() !== '(') throw 0;
        var v2 = expr();
        if (next() !== ')') throw 0;
        return hi ? Math.max(0, v2 - 1) : 0;
      }
      if (/^\d+$/.test(t)) return Number(t);
      if (Object.prototype.hasOwnProperty.call(V, t)) return V[t];
      throw 0;
    };
    term = function () {
      var v = factor();
      while (peek() === '*' || peek() === '/') {
        var op = next(), r = factor();
        if (op === '/' && r === 0) throw 0;
        v = op === '*' ? v * r : Math.trunc(v / r);
      }
      return v;
    };
    expr = function () {
      var v = term();
      while (peek() === '+' || peek() === '-') { var op = next(), r = term(); v = op === '+' ? v + r : v - r; }
      return v;
    };
    try {
      var v = expr();
      if (i !== toks.length || !isFinite(v)) return null;
      return v;
    } catch (err) { return null; }
  };
  var actsOf = function (id) {
    if (!DATA) return [];
    for (var i = 0; i < DATA.act.length; i++) if (DATA.act[i][0] === id) return DATA.act[i][2] || [];
    return [];
  };
  var fillMoves = function (skillId, moveId) {
    var mv = $(moveId);
    if (!mv) return;
    var acts = actsOf(skillId);
    mv.innerHTML = '<option value="">（不选）</option>' + acts.map(function (a, i) { return '<option value="' + i + '">' + esc(a[0] || ('第 ' + (i + 1) + ' 招')) + '</option>'; }).join('');
  };
  var fillAction = function (skillId, moveId, apply) {
    var mv = $(moveId);
    if (!mv || mv.value === '') return;
    var a = actsOf(skillId)[Number(mv.value)];
    if (a) apply(a);
  };
  var run = function () {
    if (!DATA) return;
    var atkLv = num('c-atk-lv'), str = num('c-str'), aexp = Math.max(0, num('c-aexp')), atkExtra = num('c-atk-extra');
    var dodgeLv = num('c-dodge-lv'), parryLv = num('c-parry-lv'), dex = num('c-dex'), dexp = Math.max(0, num('c-dexp')), defExtra = num('c-def-extra');
    var wd = Math.max(0, num('c-wd')), dmgPct = num('c-dmgpct'), jiali = Math.max(0, num('c-jiali')), armor = Math.max(0, num('c-armor'));
    var jialiDiv = DATA.jialiDiv || 300;
    var ap = Math.max(1, levelPower(atkLv, aexp, str, atkExtra));
    var actAtk = num('c-act-atk');
    if (actAtk) ap += Math.floor(ap * actAtk / 100);
    if (chk('c-cunning')) ap += Math.floor(ap * 20 / 100);
    var dp = Math.max(1, levelPower(dodgeLv, dexp, dex, defExtra));
    var actDodge = num('c-def-dodge');
    if (actDodge) dp += Math.floor(dp * actDodge / 100);
    if (chk('c-busy')) dp = Math.floor(dp / 3);
    var w = sel('c-weapon');
    var delta = w === 'def' ? 10 : w === 'atk' ? -10 : 0;
    var pp = Math.max(1, levelPower(parryLv, dexp, dex, defExtra + delta));
    var actParry = num('c-def-parry');
    if (actParry) pp += Math.floor(pp * actParry / 100);
    if (chk('c-busy')) pp = Math.floor(pp / 3);
    var dodgePct = dp / (ap + dp) * 100;
    var parryGiven = pp / (ap + pp) * 100;
    var hitPct = (1 - dp / (ap + dp)) * (1 - pp / (ap + pp)) * 100;
    var baseMin = Math.floor(wd / 2), baseMax = Math.max(baseMin, wd - 1);
    var mid = Math.floor((baseMin + baseMax) / 2);
    var pmin = baseMin + Math.floor(dmgPct * baseMin / 100);
    var pmax = baseMax + Math.floor(dmgPct * baseMax / 100);
    var bonus = Math.max(0, Math.floor(str + (jiali > 0 ? jiali * mid / jialiDiv : 0)));
    var dmin = cap(pmin + Math.floor(bonus / 3));
    var dmax = cap(pmax + Math.floor((2 * bonus - 1) / 3));
    var dmin0 = dmin, dmax0 = dmax;
    var cutv = Math.floor(armor / 4);
    dmin = Math.max(1, dmin - cutv);
    dmax = Math.max(dmin, dmax - cutv);
    if (chk('c-pvp')) { dmin = Math.max(1, Math.floor(dmin * 70 / 100)); dmax = Math.max(dmin, Math.floor(dmax * 70 / 100)); }
    var pct = function (x) { return (Math.round(x * 10) / 10).toFixed(1) + '%'; };
    var n = function (x) { return Math.round(x).toLocaleString('en-US'); };
    out.innerHTML = '<div class="tw"><table class="verify"><tbody>' +
      '<tr><th>攻击值 ap</th><td class="n">' + n(ap) + '</td><th>躲闪值 dp</th><td class="n">' + n(dp) + '</td><th>招架值 pp</th><td class="n">' + n(pp) + '</td></tr>' +
      '<tr><th>躲开</th><td class="n">' + pct(dodgePct) + '</td><th>没躲开时架住</th><td class="n">' + pct(parryGiven) + '</td><th>最终打中</th><td class="n"><b>' + pct(hitPct) + '</b></td></tr>' +
      '<tr><th>伤害区间</th><td class="n" colspan="5"><b>' + n(dmin) + ' – ' + n(dmax) + '</b>（约 ' + n((dmin + dmax) / 2) + '，已减护甲 ' + n(cutv) + (chk('c-pvp') ? '，按 PVP 70%' : '') + '）</td></tr>' +
      '</tbody></table></div><p class="muted">额外伤害池 = 臂力 ' + n(str) + (jiali > 0 ? ' + 加力估算 ' + n(Math.floor(jiali * mid / jialiDiv)) : '') + '，只有约 1/3 进最终伤害；伤害递减线是 200／400。</p>';
    var pfmOut = $('c-pfm-out');
    if (pfmOut) {
      var ps = $('c-pfm');
      var opt = ps && ps.value !== '' ? ps.options[ps.selectedIndex] : null;
      if (!opt || !opt.dataset.dmg) pfmOut.innerHTML = '<p class="muted">选一个绝招看伤害区间。</p>';
      else {
        var f = opt.dataset.dmg;
        var V = { ap: num('c-pfm-ap'), dp: num('c-pfm-dp'), skill: num('c-pfm-skill'), lvl: num('c-pfm-skill'), related: num('c-pfm-related'), maxqi: num('c-pfm-maxqi'), maxneili: num('c-pfm-neili'), targetneili: num('c-pfm-tneili') };
        var lo = evalDmgExpr(f, V, false), hi = evalDmgExpr(f, V, true);
        pfmOut.innerHTML = '<div class="tw"><table class="verify"><tbody><tr><th>公式</th><td colspan="3"><code>' + esc(f) + '</code></td></tr><tr><th>伤害区间</th><td class="n"><b>' +
          (lo == null || hi == null ? '公式含运行时对象，无法在这里代入' : n(Math.min(lo, hi)) + ' – ' + n(Math.max(lo, hi))) + '</b></td><th>按变量</th><td>' +
          (lo == null ? '看源码' : 'ap ' + n(V.ap) + '，skill ' + n(V.skill) + '，max_qi ' + n(V.maxqi)) + '</td></tr></tbody></table></div>' +
          '<p class="muted">random(x) 按 0 到 x−1 展开，所以区间是理论范围；实际还受命中判定、对方防御钩子和 PVP 缩放影响。</p>';
      }
    }
    var npcOut = $('c-npc-out');
    if (npcOut) {
      var nsel = $('c-npc');
      var nf = nsel ? nsel.value : '';
      var npc = null;
      if (nf) for (var ni = 0; ni < DATA.npc.length; ni++) if (DATA.npc[ni][0] === nf) { npc = DATA.npc[ni]; break; }
      if (!npc) npcOut.innerHTML = '<p class="muted">选一个 NPC 看估算。</p>';
      else {
        var nStr = npc[4], nDex = npc[5], nExp = npc[2], nQi = npc[3];
        var nAtkLv = npc[6], nDodgeLv = npc[7], nParryLv = npc[8], nWd = npc[9], nArm = npc[10];
        var apN = Math.max(1, levelPower(nAtkLv, nExp, nStr, 0));
        var dpN = Math.max(1, levelPower(nDodgeLv, nExp, nDex, 0));
        var ppN = Math.max(1, levelPower(nParryLv, nExp, nDex, 0));
        var hitMe = (1 - dpN / (ap + dpN)) * (1 - ppN / (ap + ppN));
        var hitNpc = (1 - dp / (apN + dp)) * (1 - pp / (apN + pp));
        var nCut = Math.floor(nArm / 4);
        var pdMin = Math.max(1, dmin0 - nCut), pdMax = Math.max(pdMin, dmax0 - nCut);
        var nLo = Math.floor(nWd / 2), nHi = Math.max(nLo, nWd - 1);
        var ndMin = cap(nLo + Math.floor(nStr / 3));
        var ndMax = cap(nHi + Math.floor((2 * nStr - 1) / 3));
        ndMin = Math.max(1, ndMin - cutv);
        ndMax = Math.max(ndMin, ndMax - cutv);
        var myQi = Math.max(1, num('c-npc-qi'));
        var pMid = (pdMin + pdMax) / 2, nMid = (ndMin + ndMax) / 2;
        var hitsMe = nQi > 0 && pMid > 0 ? nQi / pMid : 0;
        var roundsLo = hitMe > 0 && pdMax > 0 ? (nQi / pdMax) / hitMe : Infinity;
        var roundsHi = hitMe > 0 && pdMin > 0 ? (nQi / pdMin) / hitMe : Infinity;
        var tankHits = nMid > 0 ? myQi / nMid : 0;
        var tankRounds = hitNpc > 0 && nMid > 0 ? myQi / (nMid * hitNpc) : Infinity;
        npcOut.innerHTML = '<div class="tw"><table class="verify"><tbody>' +
          '<tr><th>对手</th><td colspan="3"><a href="' + esc(npc[11]) + '">' + esc(npc[1]) + '</a>　<span class="muted">经验 ' + n(nExp) + '，气血 ' + n(nQi) + '，臂力 ' + n(nStr) + '，身法 ' + n(nDex) + '</span></td></tr>' +
          '<tr><th>它的攻击／轻功／招架</th><td class="n" colspan="3">' + n(nAtkLv) + ' 级 / ' + n(nDodgeLv) + ' 级 / ' + n(nParryLv) + ' 级（ap ' + n(apN) + '，dp ' + n(dpN) + '，pp ' + n(ppN) + '）</td></tr>' +
          '<tr><th>你打它</th><td>命中 <b>' + pct(hitMe * 100) + '</b></td><td>每击 ' + n(pdMin) + ' – ' + n(pdMax) + (nCut ? '（已减它护甲 ' + n(nCut) + '）' : '') + '</td><td>打空约 ' + (hitsMe ? n(hitsMe) + ' 次命中' : '—') + (isFinite(roundsLo) ? '，约 ' + n(roundsLo) + ' – ' + n(roundsHi) + ' 回合' : '') + '</td></tr>' +
          '<tr><th>它打你</th><td>命中 <b>' + pct(hitNpc * 100) + '</b></td><td>每击 ' + n(ndMin) + ' – ' + n(ndMax) + '</td><td>你 ' + n(myQi) + ' 气血可扛约 ' + (tankHits ? n(tankHits) + ' 次命中' : '—') + (isFinite(tankRounds) ? '，约 ' + n(tankRounds) + ' 回合' : '') + '</td></tr>' +
          '</tbody></table></div><p class="muted">「回合」按你每次出手都打它、它每次出手都打你来折算；实际有忙乱、绝招、内功回复和多打一，只作横向比较。它的兵器伤害取 ' + (nWd ? n(nWd) : '0（空手）') + '，护甲 ' + n(nArm) + '。</p>';
      }
    }
  };
  var atkSkill = $('c-atk-skill'), atkMove = $('c-atk-move');
  var defSkill = $('c-def-skill'), defMove = $('c-def-move');
  if (atkSkill && atkMove) atkSkill.addEventListener('change', function () { fillMoves(atkSkill.value, 'c-atk-move'); });
  if (defSkill && defMove) defSkill.addEventListener('change', function () { fillMoves(defSkill.value, 'c-def-move'); });
  if (atkMove) atkMove.addEventListener('change', function () { fillAction(atkSkill.value, 'c-atk-move', function (a) { $('c-dmgpct').value = a[1] == null ? 0 : a[1]; $('c-act-atk').value = a[2] == null ? 0 : a[2]; }); });
  if (defMove) defMove.addEventListener('change', function () { fillAction(defSkill.value, 'c-def-move', function (a) { $('c-def-dodge').value = a[3] == null ? 0 : a[3]; $('c-def-parry').value = a[4] == null ? 0 : a[4]; }); });
  form.addEventListener('input', run);
  form.addEventListener('change', run);
  var pfmSel = $('c-pfm');
  if (pfmSel) pfmSel.addEventListener('change', run);
  ['c-pfm-ap', 'c-pfm-dp', 'c-pfm-skill', 'c-pfm-related', 'c-pfm-maxqi', 'c-pfm-neili', 'c-pfm-tneili', 'c-npc', 'c-npc-qi'].forEach(function (id) {
    var e = $(id);
    if (e) { e.addEventListener('change', run); e.addEventListener('input', run); }
  });
  // 对手下拉框按名字过滤并分档（和交互版一样：先搜名字再选）
  var npcSelEl = $('c-npc'), npcQEl = $('c-npc-q');
  var fillNpcs = function (q) {
    if (!DATA || !npcSelEl) return;
    var s = String(q || '').trim();
    var arr = DATA.npc.filter(function (n) { return !s || String(n[1]).indexOf(s) >= 0 || String(n[0]).indexOf(s) >= 0; });
    var cur = npcSelEl.value;
    var TIERS = [[10000000, '千万经验以上'], [1000000, '百万级'], [100000, '十万级'], [10000, '万级'], [0, '万级以下']];
    npcSelEl.innerHTML = '<option value="">（不选）</option>' + TIERS.map(function (t, i) {
      var min = t[0], max = i > 0 ? TIERS[i - 1][0] : Infinity;
      var bucket = arr.filter(function (n) { return n[2] >= min && n[2] < max; });
      if (!bucket.length) return '';
      return '<optgroup label="' + esc(t[1] + ' · 共 ' + bucket.length + ' 个') + '">' +
        bucket.slice(0, 150).map(function (n) { return '<option value="' + esc(n[0]) + '">' + esc(n[1] + ' · ' + Number(n[2]).toLocaleString('en-US') + ' 经验') + '</option>'; }).join('') + '</optgroup>';
    }).join('');
    if (cur) { for (var i = 0; i < npcSelEl.options.length; i++) if (npcSelEl.options[i].value === cur) { npcSelEl.value = cur; break; } }
  };
  if (npcQEl) npcQEl.addEventListener('input', function () { fillNpcs(npcQEl.value); });
  fetch('calc-data.json').then(function (r) { return r.json(); }).then(function (d) {
    DATA = d;
    fillNpcs(npcQEl ? npcQEl.value : '');
    run();
  }).catch(function () { out.innerHTML = '<p class="muted">计算数据载入失败，请刷新重试。</p>'; });
})();
