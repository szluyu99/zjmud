(async () => {
  const root = document.querySelector('[data-field]');
  const el = (tag, txt = '', parent = root) => {
    const e = document.createElement(tag);
    e.textContent = txt;
    parent.append(e);
    return e;
  };
  const btn = (name, click, host) => {
    const b = el('button', name, host);
    b.type = 'button';
    b.onclick = click;
    return b;
  };
  const select = (title, rows, host) => {
    const s = el('select', '', host);
    s.setAttribute('aria-label', title);
    for (const [id, name] of rows) s.add(new Option(name, id));
    return s;
  };
  const anchor = (text, url, parent) => {
    el('a', text, parent).href = url;
  };
  const live = (parent) => {
    const box = el('div', '', parent);
    box.setAttribute('aria-live', 'polite');
    return box;
  };
  const mode = root.dataset.field;
  if (mode === 'devices') {
    root.replaceChildren();
    el('h3', '老宅后院 · 破门');
    const power = el('input');
    Object.assign(power, { type: 'range', min: '0', max: '400', value: '180' });
    power.setAttribute('aria-label', '内力');
    const door = live();
    power.oninput = () =>
      (door.textContent =
        '内力 ' + power.value + (+power.value >= 200 ? ' · 消耗 200，南门开启五秒。' : ' · 砖瓦未动，内力耗尽。'));
    power.oninput();
    el('h3', '井底密道 · 石板');
    const box = live();
    let timer;
    btn('符合机关条件', () => {
      clearTimeout(timer);
      box.textContent = '隆隆声起，密室入口出现。';
      timer = setTimeout(() => (box.textContent = '五秒过去，石板重新合拢。'), 5000);
    });
    btn('乱按一次', () => {
      clearTimeout(timer);
      box.textContent =
        Math.random() < 0.1 ? '毒箭射出！脚本中角色死亡。' : '石板纹丝不动。乱按有十分之一概率触发毒箭。';
    });
    return;
  }
  try {
    const d = await fetch('../zjmud.json').then((r) => r.json());
    root.replaceChildren();
    const rooms = Object.entries(d.rooms),
      start = '/d/city/guangchang';
    const region = (f) => d.regions[f.split('/')[2]]?.name || '其他';
    const title = (f) => region(f) + ' · ' + d.rooms[f].s;
    const url = (f) => 'walk.html?r=' + d.rooms[f].pageSlug;
    const ref = (kind, f, host) => {
      const x = d[kind + 's'][f];
      if (x) anchor(x.name || x.s, '../p/zjmud/' + kind + '/' + x.pageSlug + '.html', host);
    };
    const read = (k) => {
      try {
        return JSON.parse(localStorage.getItem(k)) || [];
      } catch {
        return [];
      }
    };
    const huntKey = 'wiki-reader-v1:treasure';
    const key = 'wiki-reader-v1:route',
      path = read(key).filter((f) => Object.hasOwn(d.rooms, f));
    const random = (xs) => xs[Math.floor(Math.random() * xs.length)];
    const arts = Object.entries(d.skills).filter(([, s]) => s.st?.act?.some((m) => m.a));
    const moves = (f) => d.skills[f].st.act.filter((m) => m.a);
    if (mode === 'journal') {
      const lines = ['江湖游记'],
        ribbon = el('div');
      ribbon.className = 'ribbon';
      if (!path.length) anchor('从扬州开始记录', 'walk.html');
      path.forEach((f, i) => {
        anchor(i + 1 + ' ' + title(f), url(f), ribbon);
        lines.push(title(f), new URL(url(f), location.href).href, d.rooms[f].lg || '');
      });
      el('h3', '读过的篇章');
      for (const x of read('wiki-reader-v1:walk')) {
        if (!String(x.url).startsWith(new URL('../', location.href).href)) continue;
        anchor(x.title, x.url, el('p'));
        lines.push(x.title, x.url);
      }
      btn('导出游记', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
        a.download = '江湖游记.txt';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      });
      btn('清空行走记录', () => {
        localStorage.removeItem(key);
        location.reload();
      });
    }
    if (mode === 'walk') {
      const params = new URLSearchParams(location.search);
      const box = el('details');
      el('summary', '选地点 · 调天时', box);
      const area = select(
        '区域',
        Object.entries(d.regions).map(([k, r]) => [k, r.name]),
        box,
      );
      const places = select('地点', [], box);
      function populate() {
        places.replaceChildren();
        for (const f of d.regions[area.value].rooms)
          places.add(new Option(d.rooms[f].s + ' · ' + f.split('/').pop(), f));
      }
      area.onchange = populate;
      btn('到这里', () => go(places.value), box);
      const season = select(
        '季节',
        [...'春夏秋冬'].map((x) => [x, x + '季']),
        box,
      );
      const hour = el('input', '', box);
      Object.assign(hour, { type: 'range', min: '0', max: '23', value: '6' });
      hour.setAttribute('aria-label', '小时');
      const sky = live();
      function change() {
        const h = +hour.value,
          light = d.nature.phases.findLast((x) => x.hour <= h);
        const w = random(d.nature.weather.filter((x) => x.season === season.value));
        sky.textContent =
          season.value +
          ' · ' +
          '子丑寅卯辰巳午未申酉戌亥'[Math.floor((h + 1) / 2) % 12] +
          '时 · ' +
          h +
          ' 点 ' +
          light.desc +
          '。' +
          w.desc;
        for (const event of d.myth.events)
          if (event.when.includes(String(h).padStart(2, '0') + ':00'))
            anchor(event.name + ' · ' + event.when, url(event.room), el('div', '', sky));
      }
      season.onchange = hour.oninput = change;
      change();
      const panel = live(),
        consoleBox = el('form'),
        input = el('input', '', consoleBox);
      input.placeholder = 'look / north / ask 人名 话题';
      input.setAttribute('aria-label', '终端指令');
      el('button', '执行', consoleBox);
      const output = live();
      output.className = 'old-screen';
      anchor('我的游记', 'journal.html');
      anchor('旅行线路', 'excursions.html');
      let current, exits, npcs;
      function go(f) {
        const r = d.rooms[f];
        if (!r) return;
        current = f;
        if (path.at(-1) !== f) path.push(f);
        try {
          localStorage.setItem(key, JSON.stringify(path.slice(-100)));
        } catch {}
        history.replaceState(null, '', '?r=' + r.pageSlug);
        area.value = f.split('/')[2];
        if (area.value) {
          populate();
          places.value = f;
        }
        panel.replaceChildren();
        output.replaceChildren();
        el('h2', title(f), panel);
        el('p', r.lg || '无独立描述', panel);
        const compass = el('div', '', panel);
        compass.className = 'compass';
        exits = new Map(
          [...Object.entries(r.e || {}), ...(r.x || []).map((x) => [x.c, x.t])].filter(([, t]) => d.rooms[t]),
        );
        const dirs = [
          'northwest',
          'north',
          'northeast',
          'west',
          'look',
          'east',
          'southwest',
          'south',
          'southeast',
        ];
        dirs.forEach((dir, i) => {
          const t = exits.get(dir);
          if (dir === 'look') btn('环顾', () => command('look'), compass);
          else if (t)
            btn(['↖', '↑', '↗', '←', '', '→', '↙', '↓', '↘'][i] + d.rooms[t].s, () => go(t), compass).title = dir;
          else el('span', '', compass);
        });
        for (const [cmd, t] of exits) if (!dirs.includes(cmd)) btn(cmd + ' · ' + d.rooms[t].s, () => go(t), panel);
        for (const [k, v] of r.d || []) btn('看' + k, () => (output.textContent = v), panel);
        npcs = (r.n || []).filter((n) => d.npcs[n]);
        for (const n of npcs) btn(d.npcs[n].name, () => inspect(n), panel);
        const hunt = read(huntKey);
        if (hunt.length === 3) {
          const [target, seller, item] = hunt;
          if (d.rooms[target] && d.items[item] && d.npcs[seller]) {
            el(
              'p',
              '寻宝 · ' + region(target) + '，找' + d.npcs[seller].name + '手里的' + d.items[item].name,
              panel,
            );
            if (target === f) {
              btn(
                '向' + d.npcs[seller].name + '核对货单',
                () => {
                  output.textContent = '找到了！' + (d.items[item].long || d.items[item].name);
                  ref('item', item, output);
                  localStorage.removeItem(huntKey);
                },
                panel,
              );
            } else btn('再看线索', () => (output.textContent = d.rooms[target].lg), panel);
            btn(
              '放弃寻宝',
              () => {
                localStorage.removeItem(huntKey);
                go(f);
              },
              panel,
            );
          }
        }
        el('p', '地点档案', panel);
        ref('room', f, panel);
        const map = d.help.find((x) => x.k.startsWith('map_') && x.t.includes(region(f)));
        if (map) anchor('古图对照', 'map-' + map.k.slice(4) + '.html', panel);
        btn('回扬州', () => go(start), panel);
      }
      function inspect(n) {
        const x = d.npcs[n];
        output.textContent = x.long || x.title || x.name;
        ref('npc', n, output);
        for (const q of x.qa || [])
          btn('问' + q.k, () => el('p', q.a || '动态问答，详见人物档案', output), output);
        for (const f of x.sell || []) ref('item', f, output);
      }
      function command(raw) {
        const cmd = raw.trim().toLowerCase();
        if (exits.has(cmd)) return go(exits.get(cmd));
        if (cmd === 'look' || cmd === 'l')
          output.textContent = d.rooms[current].lg + '　' + [...exits.keys()].join(' / ');
        else {
          const who = npcs.find((f) =>
            [d.npcs[f].name, d.npcs[f].id].some(
              (x) => x && (cmd === 'look ' + x || cmd.startsWith('ask ' + x + ' ')),
            ),
          );
          if (who && cmd.startsWith('look')) inspect(who);
          else if (who)
            output.textContent = d.npcs[who].qa?.find((q) => cmd.endsWith(' ' + q.k))?.a || '没有收录这个话题。';
          else output.textContent = '试试 look、出口名、look 人名 或 ask 人名 话题。';
        }
      }
      consoleBox.onsubmit = (e) => {
        e.preventDefault();
        command(input.value);
        input.value = '';
      };
      go(rooms.find(([, r]) => r.pageSlug === params.get('r'))?.[0] || start);
    }
    if (mode === 'arena') {
      const rows = arts.map(([f, s]) => [f, s.name]);
      const choose = ['甲', '乙'].map((x) => select(x + '的武功', rows));
      choose[1].selectedIndex = 1;
      const log = live();
      let turn = 0;
      btn('下一招', () => {
        const i = turn % 2,
          f = choose[i].value,
          first = '甲乙'[i],
          second = '乙甲'[i];
        const text = random(moves(f)).a.replaceAll('对手', second).replaceAll('你', first);
        const response = [
          second + '使出「粘」字诀，双掌一划，引偏了' + first + '的兵器。',
          '可是' + second + '侧身一让，' + first + '这一招扑了个空。',
          '结果只是轻轻地刺破' + second + '的皮肉。',
        ][turn % 3];
        el('p', ++turn + '　' + first + ' · ' + d.skills[f].name + '　' + text + '。' + response, log);
      });
      btn('重新排演', () => {
        turn = 0;
        log.replaceChildren();
      });
      el('small', '应对依次借用金蛇掌、凌波微步、轻微刺伤模板，与所选武功独立。');
    }
    if (mode === 'quiz') {
      const types = select(
        '题目',
        ['猜地点', '辨人物', '估身价', '一招辨武功', '江湖寻宝'].map((t, i) => [i, t]),
      );
      const hunt = el('div');
      const question = live(),
        options = el('div'),
        result = live();
      options.className = 'answers';
      const treasure = Object.entries(d.items).flatMap(([item, x]) =>
        x.sold.flatMap((n) => (d.npcs[n]?.at || []).filter((r) => d.rooms[r]?.lg).map((r) => [r, n, item])),
      );
      const persons = Object.entries(d.npcs).filter(([, n]) => n.long && !n.rand && n.name.length >= 2);
      let score = 0,
        total = 0;
      function ask() {
        result.replaceChildren();
        options.replaceChildren();
        const i = +types.value;
        hunt.replaceChildren();
        if (i === 4) {
          const [r, n, item] = random(treasure);
          el(
            'p',
            region(r) +
              ' · ' +
              d.npcs[n].name +
              '出售' +
              d.items[item].name +
              '。线索　' +
              d.rooms[r].lg.replaceAll(d.rooms[r].s, '□□'),
            hunt,
          );
          btn(
            '带着线索去寻宝',
            () => {
              localStorage.setItem(huntKey, JSON.stringify([r, n, item]));
              location.href = url(d.regions[r.split('/')[2]].rooms.find((f) => f !== r) || start);
            },
            hunt,
          );
          el('small', '可用地点选择器跳转，到达后核对货单。下面另有一道地名题。', hunt);
        }
        const pool = [
          rooms.filter(([, r]) => r.lg?.length > 30),
          persons,
          Object.entries(d.items).filter(([, x]) => x.value > 0),
          arts,
          rooms.filter(([, r]) => r.lg && r.n?.some((n) => d.npcs[n])),
        ][i];
        const [f, x] = random(pool);
        const name = i === 0 || i === 4 ? title(f) : x.name;
        const price = d.npcs['/d/city/npc/qi'].sellPrice;
        const special = i === 2 && Math.random() < 0.35;
        const id = special ? random(Object.keys(price)) : f;
        const answer = i === 2 ? String(special ? price[id] : x.value) : name;
        const clue =
          i === 3
            ? random(moves(f)).a
            : i === 2
              ? (special ? '戚长发开价 · ' + d.items[id].name : name + ' 原值') + '（铜）'
              : i === 1
                ? x.long + ' ' + (x.chat[0] || '')
                : x.lg;
        question.textContent =
          (i === 4 ? region(f) + '，寻找有' + d.npcs[x.n.find((n) => d.npcs[n])].name + '的地方。' : '') +
          (i === 2 ? clue : clue.replaceAll(x.s || x.name, '□□'));
        const choices = new Set([answer]);
        for (let j = 0; j < 50 && choices.size < 4; j++) {
          const [k, v] = random(pool);
          choices.add(i === 2 ? String(v.value) : i === 4 || i === 0 ? title(k) : v.name);
        }
        for (const t of [...choices].sort(() => Math.random() - 0.5))
          btn(
            t,
            () => {
              for (const b of options.children) b.disabled = true;
              if (t === answer) score++;
              result.textContent = (t === answer ? '答对了' : '答案是 ' + answer) + '　' + score + ' / ' + ++total;
              ref(['room', 'npc', 'item', 'skill', 'room'][i], id, result);
              if (i === 4) anchor('前去查看', url(f), result);
            },
            options,
          );
      }
      types.onchange = ask;
      btn('换一题', ask);
      ask();
    }
  } catch (e) {
    root.textContent = '档案未能展开，请刷新重试。';
    console.error(e);
  }
})();
