import {i18n} from '@/lib/i18n.config';
import {hreflangByLocale} from '@/lib/seo';

export type AuditPage={path:string;title:string;description:string;links:string[];issues:string[];preview:string;social:string};
const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu,' ').trim();
export function auditGraph(pages:AuditPage[],home:string){
  const byPath=new Map(pages.map(p=>[p.path,p]));
  const depth=new Map([[home,0]]);
  const incoming=new Set<string>();
  const problems=new Map(pages.map(p=>[p.path,[...p.issues]]));
  const queue=[home];
  for(const path of queue){
    for(const link of byPath.get(path)?.links??[]){
      if(depth.has(link)||!byPath.has(link))continue;
      depth.set(link,depth.get(path)!+1);queue.push(link);
    }
  }
  for(const page of pages)for(const link of page.links){
    if(link!==page.path)incoming.add(link);
    if(!byPath.has(link))problems.get(page.path)!.push('Link outside scanned sitemap · '+link);
    else if(byPath.get(link)?.issues.includes('HTTP 404'))problems.get(page.path)!.push('Broken link · '+link);
  }
  for(const field of ['title','description'] as const){
    const groups=new Map<string,string[]>();
    for(const page of pages){
      const key=normalize(page[field]);
      if(!key)continue;
      const list=groups.get(key)??[];
      list.push(page.path);groups.set(key,list);
    }
    for(const group of groups.values())if(group.length>1)for(const path of group)
      problems.get(path)!.push('Duplicate '+field+' · '+group.find(other=>other!==path));
  }
  return pages.map(p=>{
    const issues=problems.get(p.path)!;
    if(p.path!==home&&!incoming.has(p.path))issues.push('No incoming links found');
    if(!depth.has(p.path))issues.push('Unreachable from home in scan');
    return {path:p.path,depth:depth.get(p.path),issues};
  });
}

export function readSeo(doc:Document,path:string,lang:string,issues:string[]):AuditPage {
  const meta=(key:string)=>doc.querySelector(`meta[name="${key}"],meta[property="${key}"]`)?.getAttribute('content')?.trim()||'';
  const title=doc.querySelector('title')?.textContent?.trim()||'';
  const description=meta('description');
  if(!title)issues.push('Missing title');
  if(!description)issues.push('Missing description');
  if(doc.querySelectorAll('title').length>1||doc.querySelectorAll('meta[name="description"]').length>1)issues.push('Repeated metadata tag');
  const missing=doc.querySelectorAll('img:not([alt])').length;
  if(missing)issues.push(missing+' images without alt attributes');
  const url=new URL(path,location.origin);
  const suffix=url.pathname.slice(lang.length+1)+url.search;
  const translations=new Map(Array.from(doc.querySelectorAll('link[hreflang]'),link=>[link.getAttribute('hreflang'),link.getAttribute('href')]));
  const incorrect=i18n.locales.filter(code=>{
    const href=translations.get(hreflangByLocale[code]);
    if(!href)return true;
    const target=new URL(href,url);
    return target.pathname+target.search!=='/'+code+suffix;
  });
  if(incorrect.length)issues.push(incorrect.length+' missing or inconsistent language links');
  const links=new Set<string>();
  for(const link of doc.querySelectorAll('a[href]')){
    try{
      const target=new URL(link.getAttribute('href')!,url);
      if(target.origin!==url.origin)continue;
      const item=target.pathname.replace(/\/$/,'')+(target.searchParams.has('page')?'?page='+target.searchParams.get('page'):'');
      if(publicPath(item,lang))links.add(item);
    }catch{issues.push('Malformed link');}
  }
  return {path,title,description,links:[...links],issues,preview:meta('og:title'),social:meta('og:description')};
}

export function publicPath(path:string,lang:string){
  if(path==='/'+lang)return true;
  if(!path.startsWith('/'+lang+'/'))return false;
  return /^(?:places(?:\?page=\d{1,3})?|tours|articles|regions|about|contact|manas|manas-airport-transfers|(?:places|articles|tours)\/[a-z0-9-]{1,200})$/.test(path.slice(lang.length+2));
}
