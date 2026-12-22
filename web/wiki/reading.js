// 两种阅读入口共用本机书架。只记录本百科页面，角色属性和游戏存档不在这里保存。
(() => {
  const base = new URL('.', document.currentScript.src);
  const store = 'wiki-reader-v1:';
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(store + key)) ?? fallback; } catch { return fallback; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(store + key, JSON.stringify(value)); return true; }
    catch { return false; }
  };
  function visits(game) {
    const prefix = 'wiki-visit:' + game + ':', ids = new Set();
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(prefix)) ids.add(k.slice(prefix.length)); } catch {}
    return ids;
  }
  function node(tag, text, parent) {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }
  function shelf(host, brief) {
    host.replaceChildren();
    for (const [key,title] of [['favorites','我的收藏'],['recent','最近阅读']]) {
      const list = read(key, []);
      if (brief && !list.length) continue;
      const h = node('h3',title,host);
      if (!list.length) node('p',key === 'recent' ? '暂时没有阅读记录。' : '在条目标题下点「收藏」，就能在这里找到。',host);
      if (!brief && list.length && key === 'recent') node('button','清空历史',h).onclick = () => {
        if (save(key,[])) shelf(host,false);
      };
      for (const entry of list.slice(0,brief ? 3 : list.length)) {
        const url = new URL(entry.url,base);
        if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) continue;
        const row = node('div','',host);
        row.className = 'read-row';
        node('a',entry.title,row).href = url.href;
        const pos = read('pos:'+entry.id,null);
        if (pos) node('small',pos.title,row);
        if (!brief && key === 'favorites') node('button','移除',row).onclick = () => {
          if (save(key,list.filter(e => e.id !== entry.id))) shelf(host,false);
        };
      }
    }
  }
  let picks;
  function bindExcerpt(host) {
    const button = host.querySelector('button');
    button.onclick = async () => {
      button.disabled = true;
      try {
        picks ??= await fetch(new URL('archive/picks-'+Math.floor(Math.random()*32)+'.json',base)).then(r => r.json());
        const item = picks.splice(Math.floor(Math.random()*picks.length),1)[0];
        if (!picks.length) picks = null;
        const a = host.querySelector('a');
        a.href = new URL('archive/'+item.url,base).href;
        a.textContent = item.title;
        host.querySelector('blockquote').textContent = item.text;
        button.textContent = '再翻一页';
      } catch { button.textContent = '未能取到摘录，点击重试'; }
      finally { button.disabled = false; }
    };
  }
  function bindCollection(book) {
    const tools = book.querySelector('.folio-bar');
    tools.hidden = false;
    const ink = tools.querySelector('[data-ink]');
    const apply = enabled => {
      book.classList.toggle('terminal',enabled);
      ink.setAttribute('aria-pressed',String(enabled));
    };
    apply(read('terminal',false));
    ink.onclick = () => {
      const enabled = !book.classList.contains('terminal');
      apply(enabled);
      save('terminal',enabled);
    };
    const input = tools.querySelector('input');
    if (!input) return;
    const rows = [...book.querySelectorAll('.folio')];
    const texts = rows.map(el=>el.textContent.toLowerCase());
    const pick = tools.querySelector('[data-pick]');
    let visible = rows;
    input.oninput = () => {
      const words = input.value.toLowerCase().trim().split(/\s+/);
      visible = rows.filter((el,i) => {
        el.hidden = !words.every(w=>texts[i].includes(w));
        return !el.hidden;
      });
      tools.querySelector('small').textContent = visible.length+' / '+rows.length;
      pick.disabled = !visible.length;
    };
    input.oninput();
    pick.onclick = () => {
      const el = visible[Math.floor(Math.random()*visible.length)];
      book.querySelector('.picked')?.classList.remove('picked');
      el.classList.add('picked');
      el.scrollIntoView({block:'center'});
    };
  }
  let release = () => {};
  function mount(main, kind, other) {
    release();
    release = () => {};
    const excerpt = main.querySelector('[data-excerpt]');
    if (excerpt) bindExcerpt(excerpt);
    const book = main.querySelector('.collection');
    if (book) bindCollection(book);
    const library = main.querySelector('[data-bookshelf]');
    if (library) { shelf(library,kind !== 'shelf'); return; }
    const title = main.querySelector('h1,h2');
    if (!title || ['search','feedback','me','atlas'].includes(kind)) return;
    const url = new URL(location.href);
    url.searchParams.delete('embed');
    if (kind === 'static') url.hash = '';
    const id = other || url.href;
    const entry = {id, title:title.textContent.trim(), url:url.href};
    const update = (key, include, limit) => {
      const list = read(key,[]).filter(e => e.id !== id);
      if (include) list.unshift(entry);
      return save(key,list.slice(0,limit));
    };
    const bar = document.createElement('div');
    bar.className = 'read-tools';
    const subtitle = title.nextElementSibling;
    (subtitle?.matches('.muted, .lead') ? subtitle : title).after(bar);
    const fav = node('button','',bar);
    let saved = read('favorites',[]).some(e => e.id === id);
    const paint = () => { fav.textContent = saved ? '★ 已收藏' : '☆ 收藏'; fav.setAttribute('aria-pressed',String(saved)); };
    paint();
    fav.onclick = () => {
      if (update('favorites',!saved,500)) { saved = !saved; paint(); }
      else fav.textContent = '浏览器未允许保存';
    };
    node('a','书架',bar).href = new URL('?g=zjmud#/shelf',base).href;
    if (!update('recent',true,40)) node('small','无法保存本机进度',bar);
    const steps = [...main.querySelectorAll(main.querySelector('[data-stage-key]') ? '[data-stage-key]' : '.trail > li, .plan > li, article.article > h2[id^="s"]')];
    const done = new Set(read('done:'+id,[]));
    if (steps.length) {
      const count = node('small','',bar);
      const keys = steps.map((el,i) => el.dataset.stageKey ?? i + ':' + (el.querySelector('.ph b') || el).textContent.trim().slice(0,36));
      const refresh = () => { count.textContent = '已勾选 ' + keys.filter(k => done.has(k)).length + ' / ' + keys.length; };
      steps.forEach((el,i) => {
        const label = document.createElement('label');
        label.className = 'read-check';
        const box = node('input','',label);
        box.type = 'checkbox';
        box.checked = done.has(keys[i]);
        box.onchange = () => {
          if (box.checked) done.add(keys[i]); else done.delete(keys[i]);
          save('done:'+id,[...done]);
          refresh();
        };
        label.append('完成');
        el.append(label);
      });
      refresh();
    }
    const headings = steps.length ? steps : [...main.querySelectorAll(book ? '.folio' : 'h3,article h2')];
    const last = read('pos:'+id,null);
    if (last && headings[last.i]) node('button','续读 · '+last.title,bar).onclick = () => headings[last.i].scrollIntoView({block:'center'});
    let timer;
    const track = () => {
      let i = -1;
      if (book && !book.querySelector('.folio[hidden]')) {
        // 长卷按排版顺序二分，避免每次滚动读取上千个位置。
        let end = headings.length;
        while (end-i > 1) {
          const mid = (i+end) >> 1;
          if (headings[mid].getBoundingClientRect().top <= innerHeight * .45) i = mid;
          else end = mid;
        }
      } else {
        i = headings.findLastIndex(h => !h.hidden && h.getBoundingClientRect().top <= innerHeight * .45);
      }
      if (i >= 0) save('pos:'+id,{i,title:(headings[i].querySelector('.ph b, :scope > b') || headings[i]).textContent.replace(/完成$/, '').trim().slice(0,24)});
    };
    const scroll = () => { clearTimeout(timer); timer = setTimeout(track,180); };
    if (headings.length) addEventListener('scroll',scroll,{passive:true});
    release = () => { clearTimeout(timer); removeEventListener('scroll',scroll); };
  }
  window.WikiReading = { visits, mount };
  if (document.currentScript.hasAttribute('data-static')) {
    const main = document.getElementById('main');
    const target = main.querySelector('.go a[href*="#/"],a[data-interactive]');
    if (target) document.querySelector('.navswitch').href = target.href;
    mount(main,'static',location.pathname.slice(base.pathname.length).replace(/-trad\.html$/,'.html'));
  }
})();
