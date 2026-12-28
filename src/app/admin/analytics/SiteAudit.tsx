'use client';
import {useEffect,useRef,useState} from 'react';
import {auditGraph,publicPath,readSeo,type AuditPage} from './siteAudit';
import styles from './page.module.css';

export default function SiteAudit({lang,inspect}:{lang:string;inspect:(doc:Document,path:string)=>string[]}){
  const [progress,status]=useState(''),[running,busy]=useState(false);
  const [rows,report]=useState<ReturnType<typeof auditGraph>>([]);
  const [showAll,show]=useState(false);
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  async function start(){
    const run=new AbortController();
    controller.current=run;
    busy(true);report([]);status('Reading sitemap…');
    const home='/'+lang;
    const pages:AuditPage[]=[];
    const request=(path:string)=>fetch(path,{credentials:'omit',redirect:'error',signal:AbortSignal.any([run.signal,AbortSignal.timeout(15000)])});
    try{
      const index=await request('/sitemap.xml');
      if(!index.ok)throw new Error();
      const xml=(text:string)=>Array.from(new DOMParser().parseFromString(text,'application/xml').getElementsByTagName('loc'),node=>new URL(node.textContent!).pathname+new URL(node.textContent!).search);
      const paths=new Set<string>();
      for(const shard of xml(await index.text()).filter(p=>p.startsWith('/sitemaps/sitemap/'+lang+'-')&&p.endsWith('.xml'))){
        const res=await request(shard);
        if(!res.ok)throw new Error();
        for(const path of xml(await res.text()))if(publicPath(path,lang))paths.add(path);
      }
      if(!paths.has(home))throw new Error();
      for(const path of paths){
        status(`${pages.length} / ${paths.size} · ${path}`);
        try{
          const res=await request(path);
          if(res.status===429||res.status>=500)throw new RangeError();
          if(!res.ok)pages.push({path,issues:['HTTP '+res.status],title:'',description:'',links:[],preview:'',social:''});
          else{
            const doc=new DOMParser().parseFromString(await res.text(),'text/html');
            pages.push(readSeo(doc,path,lang,path===home?[]:inspect(doc,path)));
          }
        }catch(error){
          if(run.signal.aborted||error instanceof RangeError)throw error;
          pages.push({path,issues:['Request failed or redirected'],title:'',description:'',links:[],preview:'',social:''});
        }
        await new Promise(resolve=>setTimeout(resolve,500));
        if(run.signal.aborted)throw new Error();
      }
      const result=auditGraph(pages,home);
      report(result);
      status(`${pages.length} pages checked · ${result.filter(p=>p.issues.length).length} need review`);
    }catch{status(run.signal.aborted?'Scan stopped.':'Scan stopped. Check the sitemap, server load or rate limit.');}
    finally{busy(false);}
  }
  return <section className="panel">
    <p className="eyebrow">SEO · {lang.toUpperCase()}</p><h2>Internal links and metadata</h2>
    <p className="muted small">Reads this language’s public sitemap pages one at a time. Checks duplicate titles and descriptions, canonical URLs, language links, image alt attributes and click depth. Keep this tab open. Unlisted links need manual review.</p>
    <div className={styles.check}><button className="button" onClick={running?()=>controller.current?.abort():start}>{running?'Stop scan':'Scan language'}</button>
      <span role="status">{progress}</span>
      {!!rows.length&&<label><input type="checkbox" checked={showAll} onChange={e=>show(e.target.checked)}/> Include passing pages</label>}
    </div>
    {!!rows.length&&<div className="table-scroll"><table><thead><tr><th>Page</th><th>Clicks</th><th>Findings</th></tr></thead><tbody>
      {rows.filter(r=>showAll||r.issues.length).map(r=><tr key={r.path}><td><a href={r.path}>{r.path}</a></td><td>{r.depth??'—'}</td><td>{r.issues.join(' · ')||'Passed'}</td></tr>)}
    </tbody></table></div>}
  </section>;
}
