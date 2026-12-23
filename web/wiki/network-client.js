(()=>{
  const {nodes,edges,starts}=window.archiveNetwork;
  const root=document.getElementById('relmap');
  function el(tag,parent,text){
    const child=document.createElement(tag);
    child.textContent=text||'';
    parent.append(child);
    return child;
  }
  const bar=el('div',root);bar.className='folio-nav';
  const mode=el('select',bar);mode.setAttribute('aria-label','关系视图');
  ['人物关系','门派师承','武学关联','神兵流转','剧情线索','作品交叉'].forEach((t,i)=>el('option',mode,t).value=i);
  const type=el('select',bar);type.setAttribute('aria-label','关系类型');
  const query=el('input',bar);query.type='search';query.placeholder='按姓名、条目或路径查找';
  const chooser=el('select',bar);chooser.setAttribute('aria-label','中心条目');
  const graph=el('div',root);graph.className='webgraph';
  const info=el('div',root);info.setAttribute('aria-live','polite');
  const foot=el('div',root);foot.className='folio-nav';
  let center,offset,links,neighbors;
  const size=6;
  function select(id){
    center=id; offset=0;
    neighbors=links.filter(e=>e[1]===id||e[2]===id);
    chooser.value=id;
    draw();
  }
  function draw(){
    graph.replaceChildren();foot.replaceChildren();info.replaceChildren();
    if(!neighbors.length){el('p',info,'没有匹配的节点。');return;}
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');graph.append(svg);
    function button(x,y,label){
      const btn=el('button',graph,label);
      btn.style.left=x+'%';btn.style.top=y+'%';return btn;
    }
    function inspect(e){
      info.replaceChildren();
      const [,f,t,label,why,ref]=e;
      el('a',info,nodes[f][0]).href=nodes[f][1];
      info.append(' → '+label+' → ');
      el('a',info,nodes[t][0]).href=nodes[t][1];
      el('p',info,why);
      el('a',info,'查阅依据 ↗').href=ref;
    }
    button(50,50,nodes[center][0]).onclick=()=>location.href=nodes[center][1];
    const shown=neighbors.slice(offset,offset+size);
    shown.forEach((e,i)=>{
      const id=e[1]===center?e[2]:e[1];
      const angle=2*Math.PI*i/shown.length-Math.PI/2;
      const x=50+40*Math.cos(angle),y=50+41*Math.sin(angle);
      const l=document.createElementNS(svg.namespaceURI,'line');
      for(const [k,v] of Object.entries({x1:50,y1:50,x2:x,y2:y,stroke:'currentColor'}))l.setAttribute(k,v);
      l.setAttribute('stroke-width','.35');svg.append(l);
      const go=button(x,y,nodes[id][0]);
      go.title=nodes[id][2];
      go.onclick=()=>{
        center=id;
        if(query.value){query.value='';populate();}
        else select(id);
      };
      const outward=e[1]===center;
      const arrow=Math.abs(y-50)>Math.abs(x-50)?((y>50)===outward?'↓':'↑'):((x>50)===outward?'→':'←');
      const tag=button((50+x)/2,(50+y)/2,arrow+' '+e[3]);tag.className='edge';tag.onclick=()=>inspect(e);
    });
    inspect(shown[0]);
    const prev=el('button',foot,'上一组');prev.disabled=!offset;prev.onclick=()=>{offset-=size;draw();};
    el('small',foot,(offset+1)+'–'+(offset+shown.length)+' / '+neighbors.length);
    const next=el('button',foot,'下一组');next.disabled=offset+size>=neighbors.length;next.onclick=()=>{offset+=size;draw();};
  }
  function populate(){
    const q=query.value.trim().toLowerCase();
    const ids=[...new Set(links.flatMap(e=>[e[1],e[2]]))].filter(id=>(nodes[id][0]+' '+nodes[id][2]).toLowerCase().includes(q));
    chooser.replaceChildren();
    ids.forEach(id=>el('option',chooser,nodes[id][0]+' · '+nodes[id][2]).value=id);
    select(ids.includes(center)?center:ids[0]);
  }
  function filter(){links=edges.filter(e=>e[0]===+mode.value&&(!type.value||e[3]===type.value));populate();}
  mode.onchange=()=>{
    type.replaceChildren();el('option',type,'全部关系').value='';
    new Set(edges.filter(e=>e[0]===+mode.value).map(e=>e[3])).forEach(t=>el('option',type,t));
    query.value='';center=starts[+mode.value];filter();
  };
  query.oninput=populate;type.onchange=filter;
  chooser.onchange=()=>select(+chooser.value);
  mode.onchange();
})();
