import fs from 'node:fs';
import { esc } from './static-shell.mjs';

export function fieldGuide({ d, dir, page, entry, link, quote, src, a, read, index }) {
  const rooms = Object.entries(d.rooms),
    people = Object.entries(d.npcs).filter(([, n]) => !n.rand),
    items = Object.entries(d.items);
  const area = (f) => d.regions[f.split('/')[2]]?.name || '其他';
  const refs = (k, ids) =>
    [...new Set(ids)]
      .filter((f) => d[k + 's'][f])
      .map((f) => link(k, f))
      .join(' · ');
  const place = (f) => esc(area(f)) + ' · ' + link('room', f);
  const group = (rows, key) => {
    const m = new Map();
    for (const row of rows) {
      const k = key(row);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(row);
    }
    return [...m];
  };
  const sections = [];
  function volume(id, title, lead, body, app = '') {
    sections.push([id, title, lead]);
    const live = app
      ? '<div class="field" data-field="' + app + '">正在展开档案…</div><script defer src="field.js"></script>'
      : '';
    page(id, title, lead, live + body, !app);
  }
  const shelf = (...ids) =>
    '<p class="shelves">' +
    ids.map((k) => a(k + '.html', index.find((x) => x.p === 'archive/' + k + '.html')?.n || k)).join('　') +
    '</p>';
  const note = (title, text, ...files) =>
    entry(title, '<p>' + text + '</p>' + files.map((f) => src(f)).join(' · '));
  volume(
    'walk',
    '江湖漫游',
    '从扬州出发。沿导出的出口翻阅房间，机关、守卫和时间限制不作通行判定。',
    shelf('atlasbook', 'almanac', 'terminal'),
    'walk',
  );
  const tours = [
    ['苏州园林', '从亭台的名字读到造园人的心思。', 'suzhou:沧浪亭 suzhou:留园 suzhou:狮子林 suzhou:听雨轩'],
    [
      '五岳登临',
      '两座封禅台，同名不同山。',
      'taishan:封禅台 songshan:封禅台 huashan:苍龙岭 hengshan:悬空栈桥 henshan:登高台',
    ],
    ['古寺听钟', '沿塔、殿和寺门寻找山间的声音。', 'suzhou:寒山寺 songshan:法王寺 henshan:福严寺 tianlongsi:塔林'],
    [
      '地下江湖',
      '树根下另有乾坤，看看暗处藏了什么。',
      'city:中央广场 gaibang:树洞内部 gaibang:储藏室 gaibang:蛇园 gaibang:密室',
    ],
  ];
  volume(
    'excursions',
    '四条旅行线路',
    '按主题跳读，点站名进入当地。站与站之间可以跨区。',
    tours
      .map(([t, intro, path]) =>
        entry(
          t,
          intro +
            path
              .split(' ')
              .map((p, i) => {
                const [r, n] = p.split(':'),
                  [f, x] = rooms.find(([f, x]) => f.startsWith('/d/' + r + '/') && x.s === n);
                return (
                  '<h4>' +
                  (i + 1) +
                  '　' +
                  a('walk.html?r=' + x.pageSlug, area(f) + ' · ' + n) +
                  '</h4>' +
                  quote(x.lg || n) +
                  link('room', f)
                );
              })
              .join(''),
        ),
      )
      .join(''),
  );
  volume(
    'remnants',
    '消失的任务',
    '追踪一只叫化鸡和一条没有下文的口信。',
    note(
      '原文 · 话里有话',
      '问师爷谭友纪，得有「鸡」的临时标记，他才会悄悄请你去北京找全聚德老板。嘴上却还在谈天气。再问时，他已经换了口风。',
      '/d/city/npc/shiye.c',
    ) +
      note(
        '人工核对 · 口信送到哪里',
        '师爷把「鸡」换成「鸡2」。在本版程老板文件中只找到列货、买货两个动作，未找到读取这个标记的逻辑。动态调用仍可能另有入口。',
        '/d/beijing/npc/chenglaoban.c',
      ) +
      note(
        '编辑推测 · 两条线索',
        '也许这里曾计划写一场南北食客之间的交易。洪七公也念着叫化鸡，但单凭同名，不能认定他就是这条任务的起点。',
        '/kungfu/class/gaibang/hong.c',
      ) +
      shelf('essay-chicken', 'encounters', 'lost-item'),
  );
  const sample = (file, re, n = 4) =>
    read(file)
      .split('\n')
      .map((v, i) => [v, i + 1])
      .filter(([v]) => re.test(v) && !/@|https?:|\d{7}/.test(v))
      .slice(0, n)
      .map(([v, i]) => quote(v.trim()) + src(file, i))
      .join('');
  volume(
    'festivals',
    '旧服节日历',
    '现实日历和江湖天时分开记录。礼包文件只能证明有这件物品。',
    [
      ['春节', 'chunjie'],
      ['端午', 'duanwu'],
      ['新年充值', 'newyear_pay'],
      ['圣诞', 'christmas'],
      ['圣诞礼物', 'shengdan'],
    ]
      .map(([t, k]) =>
        entry(t + ' · 发放待核', sample('/clone/gift/gift_' + k + '.c', /set_name|set\("long|new\("/)),
      )
      .join('') +
      entry(
        '12 月 24、25 日 · 广场上的老人',
        '手工核对 · 广场脚本检查现实日期，创建礼物并记录领取日。贺卡另有拆卡脚本，不代表广场发的就是贺卡。' +
          sample('/d/city/guangchang.c', /localtime|gift_shengdan/) +
          src('/clone/misc/card.c'),
      ) +
      shelf('almanac', 'community'),
  );
  volume(
    'pranks',
    '江湖恶作剧',
    '福州老宅的井台每看一次，脚本从十五条涂鸦里抽一条。这里选录几句。',
    entry('连反对涂鸦的人也写了一条', sample('/d/fuzhou/houyuan.c', /random\(15|乱涂|ＭＡＫＥ|ＰＲＥＳＳ/)) +
      entry('密道里的落款', sample('/d/fuzhou/midao.c', /方人智|瞎按/)) +
      shelf('jokes', 'curios'),
  );
  volume(
    'unfinished',
    '未完成的江湖',
    '程序推导 · 出口指向的文件和现存房间表对不上。是否曾经开放，仍待考证。',
    d.audit.checks
      .find((c) => c.name === '房间出口')
      .samples.map((s) => entry(esc(s.split(' ')[0]), quote(s) + link('room', s.split(' ')[0])))
      .join('') + shelf('lost-room', 'lost-npc', 'remnants'),
  );
  volume(
    'twins',
    '一物多身',
    '同名条目按文件并列，原值以铜计。',
    group(items, ([, i]) => i.name)
      .filter(([, g]) => g.length > 1)
      .map(([t, g]) =>
        entry(
          esc(t),
          g
            .map(
              ([f, i]) =>
                '<p>' +
                link('item', f, f) +
                ' · ' +
                (i.value ?? '未记') +
                ' 铜</p>' +
                quote(i.long || '无独立描述') +
                refs('npc', i.sold),
            )
            .join(''),
        ),
      )
      .join('') + shelf('blades', 'essay-chicken'),
  );
  const modern =
    /导弹|电视|电脑|电话|咖啡|可乐|汽车|火车|手枪|机枪|飞机|圣诞|全聚德|互联网|[A-Za-z]{6,} [A-Za-z]{3,}/;
  volume(
    'anachronism',
    '江湖里的现代文明',
    '词面扫描 · 当代用语和熟悉的招牌，出现这些词也可能只是比喻。',
    [
      ...items.map(([f, i]) => [link('item', f), i.name + ' ' + (i.long || '')]),
      ...rooms.map(([f, r]) => [place(f), r.lg]),
      ...people.flatMap(([f, n]) => n.chat.map((t) => [link('npc', f), t])),
    ]
      .filter(([, t]) => modern.test(t))
      .map(([h, t]) => entry(h, quote(t)))
      .join('') + shelf('curios', 'festivals'),
  );
  volume(
    'workbench',
    '巫师的工作台',
    '从福州老宅观察一个场景如何分工。注释里的署名仅代表该文件的记录。',
    [
      ['布景 · 把井台变成可查看的物件', '/d/fuzhou/houyuan.c', /Jay|item_desc|look_tai/],
      ['机关 · 临时添加出口，再预约关门', '/d/fuzhou/midao.c', /Jay|exits\/enter|call_out/],
      ['人物 · 把问话交给函数', '/d/city/npc/shiye.c', /inquiry|ask_me|叫化鸡/],
    ]
      .map(([h, f, r]) => entry(h, sample(f, r)))
      .join('') + shelf('makers', 'marks', 'mechanics'),
  );
  volume(
    'devices',
    '江湖机关图鉴',
    '根据福州后院与密道脚本推演。调整条件，观察出口和陷阱。',
    src('/d/fuzhou/houyuan.c') + ' · ' + src('/d/fuzhou/midao.c') + shelf('workbench', 'pranks'),
    'devices',
  );
  volume(
    'economy',
    '银钱的去向',
    '从标价走到成交，再看寄售如何回收货币。',
    note(
      '原值和要价',
      '朱睛冰蟾原值四万铜，戚长发开价一千五百万铜。三百七十五倍的差额，是这位奸商的招牌。',
      '/d/city/npc/qi.c',
    ) +
      entry('还价与车费', '旧帮助允许砍价，车站脚本另有年龄和技能判断。' + src('/inherit/room/trans.c', 119)) +
      entry(
        '黑市的时间成本',
        '寄售收托管费 ' +
          d.sale.fee +
          '，税率 ' +
          d.sale.tax +
          '%，挂满 ' +
          d.sale.expireHours +
          ' 小时过期。' +
          link('room', d.sale.room),
      ) +
      entry(
        '旧服的另一种货币',
        '元宝商城与充值奖励留下了另一套价格。没有成交日志，无法由标价推断当年流通量。' +
          a('../?g=zjmud#/mall', '查看商城'),
      ) +
      shelf('merchant', 'prices', 'festivals'),
  );
  const portrait = ([f, n]) =>
    '<h4>' +
    link('npc', f, f) +
    '</h4>' +
    esc([n.title, n.age && n.age + '岁', n.fam?.n, n.fam?.t].filter(Boolean).join(' · ')) +
    ' ' +
    refs('room', n.at) +
    quote(n.long || '未记外貌') +
    refs('skill', Object.keys(n.sk).slice(0, 5)) +
    n.chat.slice(0, 1).map(quote).join('');
  volume(
    'fates',
    '人物命运档案',
    '同名人物按场景并读。游戏中的不同身份可能是重名或分身，排列不代表生平顺序。',
    group(people, ([, n]) => n.name)
      .filter(([, g]) => g.length > 1)
      .map(([t, g]) => entry(esc(t), g.map(portrait).join('')))
      .join('') + shelf('parallel', 'adaptations'),
  );
  volume(
    'customs',
    '门派文化志',
    '从成员的称谓、驻地、行装与闲谈读各家生活。成员随身物件未必是门规要求。',
    Object.entries(d.fams)
      .map(([t, ids]) => {
        const ns = ids.map((f) => d.npcs[f]).filter(Boolean),
          inv = ns.flatMap((n) => n.inv),
          loc = ns.flatMap((n) => n.at);
        return entry(
          esc(t),
          '<p>' +
            esc([...new Set(ns.map((n) => n.fam?.t).filter(Boolean))].join(' · ')) +
            '</p>' +
            refs('npc', ids.slice(0, 8)) +
            '<p>驻地　' +
            refs('room', loc.slice(0, 8)) +
            '</p>' +
            quote(d.rooms[loc[0]]?.lg || '无固定驻地记录') +
            '行装与饮食　' +
            (refs('item', inv) || '未见记录') +
            ns
              .flatMap((n) => n.chat)
              .slice(0, 2)
              .map(quote)
              .join('') +
            a('../fam/' + d.famSlugs[t] + '.html', '拜师与传承'),
        );
      })
      .join('') + shelf('lineages', 'manners'),
  );
  volume(
    'arena',
    '招式演武场',
    '两人轮流出招。甲乙与伤势为排演示例，不计算胜负。',
    src('/kungfu/skill/jinshe-zhang.c') +
      ' · ' +
      src('/kungfu/skill/lingbo-weibu.c') +
      ' · ' +
      src('/adm/daemons/combatd.c', 136) +
      shelf('arts', 'injury'),
    'arena',
  );
  volume(
    'arsenal',
    '天下兵器谱',
    '按武器伤害字段降序。材料与重量保留程序单位，条目内可查来源与特殊用途。',
    items
      .filter(([, i]) => i.wp)
      .sort((a, b) => b[1].wp.damage - a[1].wp.damage)
      .map(([f, i]) =>
        entry(
          link('item', f),
          esc(
            [
              i.material || '材质未记',
              '重 ' + i.w,
              '伤害 ' + (i.wp.damage ?? '未记'),
              i.book ? '可研读' : '',
            ].join('　'),
          ) +
            quote(i.long || i.name) +
            '携带或出售　' +
            (refs('npc', i.carried.concat(i.sold)) || '未见固定人物') +
            ' ' +
            src(f + '.c'),
        ),
      )
      .join('') + shelf('weapons', 'blades'),
  );
  const stalls = items
    .filter(([, i]) => i.food || i.water)
    .flatMap(([f, i]) => i.sold.flatMap((n) => (d.npcs[n]?.at || []).map((r) => [r, n, f])));
  volume(
    'flavors',
    '江湖饮食地图',
    '据卖家固定地点分区。点店址走进当地，饮食线索另见叫化鸡一案。',
    group(stalls, ([r]) => area(r))
      .map(([t, g]) =>
        entry(
          esc(t),
          g
            .map(
              ([r, n, f]) =>
                '<p>' +
                a('walk.html?r=' + d.rooms[r].pageSlug, d.rooms[r].s) +
                ' · ' +
                link('npc', n) +
                ' · ' +
                link('item', f) +
                '</p>',
            )
            .join(''),
        ),
      )
      .join('') + shelf('kitchen', 'remnants', 'essay-chicken'),
  );
  volume(
    'verses',
    '江湖诗词大会',
    '以诗中意象穿过地名、对白与武招。同词属于检索线索。',
    note(
      '从诗句认路',
      '张继《枫桥夜泊》把姑苏、寒山寺和夜半的钟声连在一起。先读游戏中的枫桥与寺门，再看同一地名在别处怎么写。' +
        a('town-suzhou.html', '苏州逐字对读'),
    ) +
      note(
        '从诗句认招',
        '李白《侠客行》在岛上按石室铺开。可沿着编号对读诗句与武学线索。' + a('poem.html', '走过二十四室'),
      ) +
      ['明月', '长江', '流水', '落花', '白云', '青山', '春风', '西湖', '寒山']
        .map((t) =>
          entry(
            t,
            [
              ...rooms.map(([f, r]) => [place(f), r.lg]),
              ...people.flatMap(([f, n]) => n.chat.map((s) => [link('npc', f), s])),
              ...Object.entries(d.skills).flatMap(([f, s]) =>
                (s.st?.act || []).map((v) => [link('skill', f), v.a]),
              ),
            ]
              .filter(([, s]) => s?.includes(t))
              .map(([l, s]) => l + quote(s))
              .join('') || '未检出',
          ),
        )
        .join('') +
      shelf('stone', 'allusions', 'poem', 'town-suzhou'),
  );
  volume(
    'geography',
    '武侠地理志',
    '编辑对读 · 现实地名、小说选录和游戏房间彼此独立。地图出口不代表实际距离。',
    [
      ['huashan', '陕西 · 华山', '笑傲江湖', '从苍龙岭转入有所不为轩，地貌与门派生活接在一起。'],
      ['suzhou', '江苏 · 苏州', '天龙八部', '读枫桥与寒山寺，再去独立区域燕子坞寻找慕容氏。'],
      ['shaolin', '河南 · 嵩山少林寺', '倚天屠龙记', '源码为少林另开一区，嵩山则另有书院和封禅台。'],
      ['dali', '云南 · 大理', '天龙八部', '大理与天龙寺分区书写，皇族和寺院各有一套人物。'],
    ]
      .map(([k, t, b, x]) =>
        entry(
          t + ' · 《' + b + '》',
          x + ' ' + a('world-' + k + '.html', '读游戏地志') + ' ' + a('novels.html', '查作品对照'),
        ),
      )
      .join(''),
  );
  volume(
    'neighbors',
    '江湖众生相',
    '循职业称谓寻访寻常人。按生活场景选录，保留同名者各自的去处。',
    people
      .filter(([, n]) =>
        /小二|掌柜|店主|村民|农夫|渔夫|艄公|守门|丫鬟|乞丐|厨师|伙计|马夫|樵夫|阿婆|铁匠/.test(n.name + n.title),
      )
      .map((row) => entry(esc(row[1].name), portrait(row)))
      .join('') + shelf('trades', 'voices'),
  );
  volume(
    'riddles',
    '江湖试眼力',
    '猜地点、辨人物、估身价、认招式，或循线索寻宝。答后可打开原始记录。',
    shelf('merchant', 'people', 'arts'),
    'quiz',
  );
  volume(
    'journal',
    '我的江湖游记',
    '按行走顺序串联最近一百站，附本机阅读足迹。可导出文字。',
    shelf('walk', 'excursions'),
    'journal',
  );
  page(
    'field',
    '江湖行旅',
    '从一棵榕树出发。沿街逛一逛，或者循一条旧线索翻阅档案。',
    sections.map(([id, t, x]) => entry(a(id + '.html', t), esc(x))).join(''),
  );
}
