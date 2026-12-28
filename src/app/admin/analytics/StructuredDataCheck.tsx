'use client';

import SiteAudit from './SiteAudit';
import {readSeo} from './siteAudit';
import { useState } from 'react';
import { isValidContentSlug } from '@/lib/contentSlug';
import styles from './page.module.css';

const sections=['places','tours','articles','regions','about','contact','manas','manas-airport-transfers'];

export function inspectMarkup(doc:Document, path:string) {
  const issues:string[]=[];
  const canonical=doc.querySelector('link[rel="canonical"]')?.getAttribute('href');
  if (!canonical || new URL(canonical).pathname+new URL(canonical).search!==path || doc.querySelectorAll('link[rel="canonical"]').length!==1)
    issues.push('Missing, duplicate or unexpected canonical URL');
  const nodes=Array.from(doc.querySelectorAll('script[type="application/ld+json"]')).flatMap(script=>{
    try {
      const data=JSON.parse(script.textContent || '');
      return data['@graph'] || (Array.isArray(data)?data:[data]);
    } catch { issues.push('Invalid JSON-LD'); return []; }
  });
  const types:string[]=Array.from(new Set(nodes.map(node=>node?.['@type']).filter(Boolean)));
  const labels=Array.from(doc.querySelectorAll('[data-breadcrumbs] li'));
  const trails=nodes.filter(n=>n?.['@type']==='BreadcrumbList');
  const items=trails[0]?.itemListElement;
  if (trails.length!==1 || !Array.isArray(items) || items.length<2 || items.length!==labels.length) {
    issues.push('Expected one breadcrumb list matching the visible trail');
  } else {
    labels.forEach((li,i)=>{
      const item=items[i];
      const anchor=li.querySelector('a')?.getAttribute('href');
      const expected=i===items.length-1 ? canonical : anchor && canonical && new URL(anchor,canonical).href;
      if (!expected || item?.position!==i+1 || item.item!==expected || item.name!==li.querySelector('bdi')?.textContent)
        issues.push('Breadcrumb mismatch at position '+(i+1));
    });
  }
  const page=nodes.find(n=>n?.['@id']===canonical+'#webpage');
  if(!page || !page.breadcrumb || page.breadcrumb['@id']!==trails[0]?.['@id'])
    issues.push('Page missing its breadcrumb reference');
  if(page?.mainEntity?.['@id'] && !nodes.some(n=>n?.['@id']===page.mainEntity['@id']))
    issues.push('Unresolved main entity');
  for(const node of nodes) {
    if(node?.['@type']==='TouristAttraction' && !node.geo) issues.push('No coordinates');
    if(node?.['@type']==='BlogPosting' && !node.author) issues.push('No credited author');
  }
  const dates=Array.from(doc.querySelectorAll('script[type="application/ld+json"]')).flatMap(s=>
    [...(s.textContent||'').matchAll(/"priceValidUntil"\s*:\s*"(\d{4}-\d\d-\d\d)"/g)].map(match=>match[1]));
  if(dates.some(date=>date<new Date().toISOString().slice(0,10))) issues.push('Expired tour pricing');
  return {issues,types};
}

export default function StructuredDataCheck({lang}:{lang:string}) {
  const [section,setSection]=useState('places');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [report,setReport]=useState<(ReturnType<typeof inspectMarkup> & {url:string;seo:ReturnType<typeof readSeo>})>();
  const detail=section==='places'||section==='articles'||section==='tours';

  async function check(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReport(undefined);
    setError('');
    const slug=String(new FormData(event.currentTarget).get('slug')||'').trim();
    if(slug && !isValidContentSlug(slug)) return setError('Enter a destination, article or tour slug only.');
    const path='/'+lang+'/'+section+(slug?'/'+slug:'');
    setBusy(true);
    try {
      const res=await fetch(path,{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
      if(!res.ok) throw new Error();
      const doc=new DOMParser().parseFromString(await res.text(),'text/html');
      const result=inspectMarkup(doc,path);
      setReport({...result,seo:readSeo(doc,path,lang,result.issues),url:new URL(path,window.location.origin).href});
    } catch { setError('Could not read this public page. Check the slug and try again.'); }
    finally { setBusy(false); }
  }

  return <><section className="panel">
    <p className="eyebrow">SEO · {lang.toUpperCase()}</p><h2>Structured data</h2>
    <p className="muted small">Check one public page against its visible breadcrumbs and canonical URL. Leave the slug blank to check a listing.</p>
    <form className={styles.check} onSubmit={check}>
      <label>Page <select value={section} disabled={busy} onChange={e=>{setSection(e.target.value);setReport(undefined);setError('');}}>
        {sections.map(name=><option key={name}>{name}</option>)}
      </select></label>
      {detail && <label>Slug <input key={section} readOnly={busy} name="slug" maxLength={200}/></label>}
      <button className="button" disabled={busy}>{busy?'Checking…':'Check page'}</button>
    </form>
    <div role="status">{error}{report && <>
      <div className={styles.grid}>
        <div><small>Search preview</small><p>{report.url}</p><strong>{report.seo.title}</strong><p>{report.seo.description}</p></div>
        <div><small>Social preview · text</small><p>{report.seo.preview}</p><p>{report.seo.social}</p></div>
      </div><p>{report.types.join(' · ')}</p>
      {report.issues.length?<ul>{report.issues.map(issue=><li key={issue}>{issue}</li>)}</ul>:<strong>Page checks passed</strong>}
      <div className={styles.check}>
        <a href={'https://search.google.com/test/rich-results?url='+encodeURIComponent(report.url)} target="_blank" rel="noreferrer">Google Rich Results Test ↗</a>
        <a href={'https://validator.schema.org/#url='+encodeURIComponent(report.url)} target="_blank" rel="noreferrer">Schema.org Validator ↗</a>
      </div>
    </>}</div>
  </section><SiteAudit lang={lang} inspect={(doc,path)=>inspectMarkup(doc,path).issues}/></>;
}
