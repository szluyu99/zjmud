import fs from 'node:fs';
import path from 'node:path';
import {SITE,esc} from './static-shell.mjs';

const books=[
  ['people','人物志','lives parallel adaptations'],
  ['towns','六城地方志','town-city town-beijing town-changan town-dali town-hangzhou town-suzhou trades almanac'],
  ['arts','武学志','gloss lineages weapons allusions'],
  ['past','旧服纪事','primer terminal slang makers jokes community'],
];
export function volumes(dir){
  const chapters=new Map();
  const collect=(slug,title,desc,body)=>{
    if(books.some(([, ,keys])=>keys.split(' ').includes(slug)))chapters.set(slug,{title,desc,body});
  };
  function publish({page,entry}){
    const links=books.map(([key,title,keys])=>{
      const list=keys.split(' ');
      const toc=list.map(k=>'<a href="#'+k+'">'+esc(chapters.get(k).title)+'</a>').join('　');
      const content=list.map(k=>{
        const {title,desc,body}=chapters.get(k);
        const text=body.replace(/ id="([^"]+)"/g,' id="'+k+'-$1"').replace(/href="([^"]+)"/g,(_,url)=>{
          if(url.startsWith('#'))return 'href="#'+k+'-'+url.slice(1)+'"';
          const local=url.match(/^([\w-]+)\.html(?:#(.+))?$/);
          if(local&&list.includes(local[1]))return 'href="#'+local[1]+(local[2]?'-'+local[2]:'')+'"';
          return 'href="'+new URL(url,SITE+'/wiki/archive/').href+'"';
        });
        return '<article id="'+k+'"><a href="#top">返回目录</a><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p>'+text+'</article>';
      }).join('');
      const file='volume-'+key+'.htm';
      fs.writeFileSync(path.join(dir,file),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>书剑 · '+title+'</title><style>body{max-width:40em;margin:auto;padding:5%;font:18px/1.9 serif;color:#37291c;background:#fffaf1;overflow-wrap:anywhere}article{margin-top:5em;break-before:page}section{border-top:1px solid #dacdb7;margin-top:2em}pre,blockquote{white-space:pre-wrap;margin:1em}a{color:#884028}h3{break-after:avoid}</style><body id="top"><h1>书剑 · '+title+'</h1>'+toc+content+'</body></html>');
      return entry('<a download href="'+file+'">下载《'+title+'》</a>',list.map(k=>chapters.get(k).title).join(' · '));
    });
    page('volumes','专题合订本','单文件简体 HTML，含目录和全文。保存后可以离线阅读，卷外资料和源码链接需要联网。',links.join(''));
  }
  return {collect,publish};
}
