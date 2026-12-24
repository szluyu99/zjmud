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
        if (save(key,[])) {save('walk',[]);shelf(host,false);}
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
    const salute=book.querySelector('[data-salute]');
    if(salute){
      salute.hidden=false;
      const [sex,role,age]=salute.querySelectorAll('select,input');
      const [result,rude]=salute.querySelectorAll('output');
      salute.oninput=()=>{
        if(!age.value||!age.checkValidity()){result.textContent='请输入有效年龄';rude.textContent='';return;}
        const f=sex.selectedIndex===1, c=role.selectedIndex, n=+age.value;
        const respect=f?
          [n<18?'小姑娘':n<50?'姑娘':'婆婆',n<18?'小师太':'师太',n<18?'小仙姑':'仙姑',n<18?'小姑娘':n<50?'姑娘':'婆婆']:
          [n<20?'小兄弟':n<50?'壮士':'老爷子',n<18?'小师父':'大师',n<18?'道兄':'道长',n<18?'小老弟':n<50?'壮士':'老前辈'];
        const self=f?(c===1?(n<50?'贫尼':'老尼'):(n<30?'小女子':'妾身')):
          c===1?(n<50?'贫僧':'老纳'):c===2?'贫道':n<50?'在下':'老头子';
        result.textContent='自称「'+self+'」　别人敬称「'+respect[c]+'」';
        rude.textContent=f?(c===1?'贼尼':c===2?'妖女':n<30?'小贱人':'死老太婆'):
          c===1?(n<50?'死秃驴':'老秃驴'):c===2?'死牛鼻子':n<20?'小王八蛋':n<50?'臭贼':'老匹夫';
      };
      salute.oninput();
    }
    const actors=book.querySelector('[data-actors]');
    if (actors) {
      actors.hidden=false;
      const fields=actors.querySelectorAll('input');
      const spans=[...book.querySelectorAll('[data-view]')].map(el=>[el,el.textContent]);
      const preview=()=>{
        const [N,n]=[...fields].map((el,i)=>el.value.trim()||['甲','乙'][i]);
        for(const [el,text] of spans) {
          const names={N,n,P:el.dataset.view==='0'?'你':'他',p:el.dataset.view==='2'?'你':'对方',S:'在下',s:'老子',R:'阁下',r:'你这家伙',C:'我',c:'朋友'};
          el.textContent=text.replace(/\$([NnPpSsRrCc])(?![A-Za-z])/g,(_,v)=>names[v]);
        }
      };
      actors.oninput=preview;
      preview();
    }
    const purse=book.querySelector('[data-purse]');
    if(purse){
      purse.oninput=()=>purse.closest('.folio').querySelector('output').textContent=purse.checkValidity()&&purse.value?'可买 '+Math.floor(+purse.value/+purse.dataset.purse)+' 只包子':'请输入非负整数';
      purse.oninput();
    }
    const option=(label,key,values,apply)=>{
      const select=node('select','',tools);
      select.setAttribute('aria-label',label);
      for(const v of values)node('option',label+' '+v,select).value=v;
      const current=read(key,values[0]);
      select.value=values.includes(current)?current:values[0];
      select.onchange=()=>{apply(select.value);save(key,select.value);};
      apply(select.value);
    };
    option('字号','size',['18','16','20','22','24'],v=>book.style.setProperty('--size',v+'px'));
    option('行距','spacing',['1.9','1.5','2.3'],v=>book.style.setProperty('--spacing',v));
    option('纸色','paper',['默认','宣纸','墨色'],v=>book.dataset.paper=v);
    const focus=node('button','专注阅读',tools);
    focus.onclick=()=>{
      const on=book.classList.toggle('quiet');
      focus.textContent=on?'恢复版面':'专注阅读';
      focus.setAttribute('aria-pressed',String(on));
    };
    const rows=[...book.querySelectorAll('.folio')];
    // 保留原有链接的片段定位。页面末尾放一个前进按钮，长卷读完本页可直接续读。
    const following=node('button','继续下一页',book);
    following.type='button';
    const title=book.querySelector('h1').textContent;
    for(const md of [false,true])node('button',md?'导出 Markdown':'导出 TXT',tools).onclick=()=>{
      const copy=book.cloneNode(true);
      copy.querySelectorAll('button,.read-tools,.shelves,.folio-bar,.folio-nav,[data-actors],input,output').forEach(el=>el.remove());
      if(md)for(const el of copy.querySelectorAll('a'))el.textContent='['+el.textContent+']('+el.href+')';
      for(const el of copy.querySelectorAll('h1,h2,h3,h4,p,pre,li,dd,dt,blockquote,.folio,summary,br')){
        if(md&&/^H\d$/.test(el.tagName))el.prepend('#'.repeat(+el.tagName[1])+' ');
        if(md&&el.tagName==='PRE'){el.prepend('\n\`\`\`\n');el.append('\n\`\`\`\n');}
        el.append('\n');
      }
      const url=URL.createObjectURL(new Blob([copy.textContent],{type:'text/plain;charset=utf-8'}));
      const dl=document.createElement('a');
      dl.href=url; dl.download=title+(md?'.md':'.txt');dl.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    };
    following.hidden=true;
    const settings=node('details','',tools);
    node('summary','阅读设置与导出',settings);
    settings.append(ink,...tools.querySelectorAll('select'),...Array.from(tools.querySelectorAll('button')).filter(b=>b.textContent.startsWith('导出')));
    const input=tools.querySelector('input');
    if(!input)return;
    const texts=rows.map(el=>el.textContent.toLowerCase());
    const pick=tools.querySelector('[data-pick]');
    const nav=node('div','',tools);
    nav.className='folio-nav';
    const prev=node('button','上一页',nav);
    const jump=node('select','',nav);
    jump.setAttribute('aria-label','段落目录');
    const next=node('button','下一页',nav);
    const all=node('button','展开全卷',nav);
    const count=tools.querySelector('small');
    let visible=rows, current=0, expanded=false;
    const limit=60;
    const headings=[...book.querySelectorAll(':scope > h2')];
    const groups=headings.map(h=>{
      const group=[];
      for(let el=h.nextElementSibling;el&&el.tagName!=='H2';el=el.nextElementSibling)group.push(el);
      return [h,group];
    });
    if(headings.length>1){
      const toc=node('select','',tools);
      toc.setAttribute('aria-label','章节目录');
      node('option','跳到章节',toc);
      for(const h of headings)node('option',h.textContent,toc);
      toc.onchange=()=>{
        const group=groups[toc.selectedIndex-1];
        if(!group)return;
        const target=group[1].find(el=>rows.includes(el));
        if(target)showEntry(target);
        group[0].scrollIntoView({block:'start'});
        toc.selectedIndex=0;
      };
    }
    function display() {
      const show=new Set(expanded?visible:visible.slice(current,current+limit));
      for(const el of rows)el.hidden=!show.has(el);
      for(const [h,group] of groups) {
        const entries=group.filter(el=>el.classList.contains('folio'));
        if(entries.length)h.hidden=!entries.some(el=>show.has(el));
      }
      prev.disabled=expanded||current===0;
      next.disabled=expanded||current+limit>=visible.length;
      following.hidden=next.disabled;
      prev.hidden=next.hidden=all.hidden=visible.length<=limit;
      all.textContent=expanded?'分页阅读':'展开全卷';
      count.textContent=visible.length+' / '+rows.length+(visible.length>limit&&!expanded?' · 第 '+(current/limit+1)+' 页':'');
      jump.value=visible[current]?.id||'';
    }
    function showEntry(el) {
      if(!visible.includes(el)){input.value='';input.oninput();}
      current=Math.floor(visible.indexOf(el)/limit)*limit;
      display();
      jump.value=el.id;
      el.scrollIntoView({block:'center'});
    }
    input.oninput=()=>{
      const words=input.value.toLowerCase().trim().split(/\s+/);
      visible=rows.filter((el,i)=>words.every(w=>texts[i].includes(w)));
      current=0;
      pick.disabled=!visible.length;
      jump.replaceChildren();
      for(const el of visible)node('option',el.textContent.trim().slice(0,35),jump).value=el.id;
      display();
    };
    input.oninput();
    all.onclick=()=>{expanded=!expanded;display();};
    prev.onclick=()=>{current-=limit;display();};
    next.onclick=()=>{current+=limit;display();};
    following.onclick=()=>{next.onclick();tools.scrollIntoView({block:'start'});};
    jump.onchange=()=>{location.hash=jump.value;showEntry(document.getElementById(jump.value));};
    pick.onclick=()=>{
      const el=visible[Math.floor(Math.random()*visible.length)];
      book.querySelector('.picked')?.classList.remove('picked');
      el.classList.add('picked');
      showEntry(el);
    };
    const follow=()=>{
      const target=document.getElementById(location.hash.slice(1));
      if(target&&rows.includes(target))showEntry(target);
    };
    book.showEntry=showEntry;
    addEventListener('hashchange',follow);
    if(location.hash)requestAnimationFrame(follow);
  }
  let release = () => {};
  function mount(main, kind, other) {
    release();
    release = () => {};
    const daily=main.querySelector('[data-daily]');
    if(daily&&window.ArchiveEssays?.length){
      const today=new Date(), day=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate())/86400000;
      const [slug,name]=window.ArchiveEssays[day%window.ArchiveEssays.length];
      const lang=location.pathname.endsWith('-trad.html')?'-trad':'';
      node('small','今日选读　',daily);
      node('a',name,daily).href=new URL('archive/'+slug+lang+'.html',base).href;
    }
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
    if(kind==='static' && /^(archive|p)\//.test(id)){
      const key='walk', here={title:entry.title,url:location.href};
      const path=read(key,[]).filter(x=>typeof x.url==='string'&&x.url.startsWith(base.href));
      if(path.at(-1)?.url!==here.url)path.push(here);
      save(key,path.slice(-30));
      const trail=node('details','',bar);
      trail.className='walk';
      node('summary','漫游足迹 · '+Math.min(30,path.length),trail);
      const ol=node('ol','',trail);
      for(const x of path.slice(-30))node('a',x.title,node('li','',ol)).href=x.url;
      node('button','从本页重新开始',trail).onclick=()=>{
        if(save(key,[here])){trail.remove();}else node('small','本机无法保存',trail);
      };
    }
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
    if (last && headings[last.i]) node('button','续读 · '+last.title,bar).onclick = () => book?.showEntry ? book.showEntry(headings[last.i]) : headings[last.i].scrollIntoView({block:'center'});
    const progress=book&&headings.length?node('small','',bar):null;
    const showProgress=i=>{if(progress)progress.textContent='阅读位置 '+(i+1)+' / '+headings.length;};
    showProgress(last&&headings[last.i]?last.i:0);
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
      if(i>=0)showProgress(i);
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
