import StructuredDataCheck from "./StructuredDataCheck";
import Link from 'next/link';
import { LOCALES, CONTENT_KINDS, collectionQuery, type Query } from '../lib/metrics';
import { readAnalytics } from '../lib/readAnalytics';
import styles from './page.module.css';

export const metadata = {title:'Analytics | GuideBook administration'};
function metric(value:unknown,unit='',scale=1) {
  return typeof value==='number' ? (value/scale).toLocaleString('en',{maximumFractionDigits:3})+unit : '—';
}
function Row({label,value}:{label:string;value:React.ReactNode}) {
  return <div className={styles.row}><span>{label}</span><strong>{value}</strong></div>;
}

export default async function Analytics({searchParams}:{searchParams:Promise<Query>}) {
  const {lang}=collectionQuery(await searchParams,'places');
  const {cache,stale,stats,ops,content,accounts,reviews,pending,orders}=await readAnalytics(lang);
  const day=stats ? stats.date+' UTC' : 'Daily report unavailable';
  const stamp=ops ? new Date(ops.at).toISOString().slice(0,16).replace('T',' ')+' UTC' : 'Collector unavailable';
  const lookups = (ops?.hits ?? 0)+(ops?.misses ?? 0)+(ops?.staleEdge ?? 0);
  const share = (n:number|undefined,total:number|undefined) =>
    total && n!==undefined ? metric(n)+' · '+(100*n/total).toFixed(1)+'%' : '—';
  const peak=Math.max(1,...(stats?.months.map(row=>Number(row.views))??[]));
  return <div className="overview">
    <header className="overview-heading"><div><p className="eyebrow">GuideBook / Operations</p><h1>Analytics</h1></div>
      <Link className="button" href="/admin/traffic">Explore traffic ↗</Link></header>
    <p className="muted small">Daily report · {day} &nbsp; / &nbsp; Server snapshot · {stale?'Stale · ':''}{stamp} &nbsp; / &nbsp; — means unavailable</p>
    <div className={styles.grid}>
      <section className="panel"><p className="eyebrow">Performance</p><h2>Page experience</h2>
        {['lcp_ms','inp_ms','cls_x1000'].map(key=>{
          const v=stats?.vitals.find(row=>row.metric===key);
          return <Row key={key} label={key.split('_')[0].toUpperCase()+' p75'+(v?' · n='+v.n:'')}
            value={key==='cls_x1000'?metric(v?.p75,'',1000):metric(v?.p75,' ms')}/>;
        })}
        <Row label="API p95 · last hour" value={metric(ops?.api,' ms')}/>
        <p className="muted small">Daily browser samples and up to 30,000 recent API requests.</p>
      </section>
      <section className="panel"><p className="eyebrow">MongoDB · 24 hours</p><h2>Slow operations</h2>
        <Row label="Slow log entries" value={metric(ops?.slow)}/>
        <Row label="Reported CPU time" value={metric(ops?.cpu,' s')}/>
        <Row label="Collection scans" value={metric(ops?.scans)}/>
        <Row label="Longest operation" value={metric(ops?.max,' ms')}/>
        <p className="muted small">{ops?.partial?'Partial log window. ':''}GuideBook slow entries only. CPU samples · {metric(ops?.samples)}</p>
      </section>
      <section className="panel"><p className="eyebrow">Infrastructure</p><h2>Server health</h2>
        <Row label="Root disk used" value={metric(ops?.disk,'%')}/>
        <Row label="Latest backup archive" value={metric(ops?.backup,' h ago')}/>
        {['nginx','mongod','backend','frontend'].map(key=><Row key={key} label={key+' uptime'} value={ops?.[key]===0?'Inactive':metric(ops?.[key],' h')}/>)}
      </section>
      <section className="panel"><p className="eyebrow">Sales · {day}</p><h2>Inquiry funnel</h2>
        <Row label="Visitors" value={metric(stats?.visitors)}/>
        <Row label="Unique contact actors" value={metric(stats?.contacts)}/>
        <Row label="Contact action rate" value={stats?.rate??'—'}/>
        <Row label="Inquiry forms · success events" value={metric(stats?.forms)}/>
        <Row label="Stored orders · all dates" value={metric(orders)}/>
        <p className="muted small">Contact includes phone, email, WhatsApp, contact links and forms. Confirmed bookings and booking conversion are not tracked.</p>
      </section>
      <section className="panel"><p className="eyebrow">Customers · current totals</p><h2>Community</h2>
        <Row label="Registered customer accounts" value={metric(accounts)}/>
        <Row label="Tour review submissions" value={metric(reviews)}/>
        <Row label="Awaiting moderation" value={metric(pending)}/>
        <Row label="Saved places" value="Not tracked"/>
        <Link className="button" href="/admin/reviews">Review queue ↗</Link>
      </section>
      <section className="panel"><p className="eyebrow">Tourism · 30 days</p><h2>Popular destinations</h2>
        {stats?.places.length?stats.places.map(row=><Row key={String(row.page)} label={String(row.page)} value={metric(row.views)}/>):<p>No recorded place pages available.</p>}
        <p className="muted small">Page views in the daily rankings, split by language.</p>
      </section>
    </div>
    <section className="panel"><p className="eyebrow">Seasonal interest · up to 12 months</p><h2>Destination views by month</h2>
      <p className="muted small">Ranked place pages only. Days indicate reporting coverage. Traffic is a proxy for seasonal demand.</p>
      {stats?.months.map(row=><div className={styles.bar} key={String(row.month)}><span>{String(row.month)} · {String(row.days)}d</span>
        <div className="quality-track"><span style={{width:100*Number(row.views)/peak+'%'}}/></div><strong>{metric(row.views)}</strong></div>)??'—'}
    </section>
    <section className="panel"><div className="panel-title"><div><p className="eyebrow">Content &amp; SEO</p><h2>Metadata audit</h2></div>
      <form><label>Language <select name="lang" defaultValue={lang}>{LOCALES.map(code=><option key={code}>{code}</option>)}</select></label> <button className="button">Check</button></form></div>
      <p className="muted small">Stored fields before translation fallback. Article descriptions use the subtitle or first paragraph. Images check paths only. Keywords are optional. Archived places excluded.</p>
      <div className="table-scroll"><table><thead><tr>{['Collection','Translated','No image','No title','No description','No keywords'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{content.map((row,i)=><tr key={CONTENT_KINDS[i]}><th>{CONTENT_KINDS[i]}</th>{row?<><td>{row.total-row.missing[0]} / {row.total}</td>{row.missing.slice(1).map((n,j)=><td key={j}>{n}</td>)}</>:<td colSpan={5}>Unavailable</td>}</tr>)}</tbody></table></div>
      {content.map(row=>row && row.issues.length>0?<details className="data-details" key={row.kind}><summary>{row.kind} · up to ten records with gaps</summary>
        {row.issues.map((issue,i)=><Row key={i} label={issue.fields.join(', ')} value={issue.url && !/^\.{1,2}$/.test(issue.url)?<Link prefetch={false} href={'/admin/'+row.kind+'/'+encodeURIComponent(issue.url)}>{issue.url} ↗</Link>:'Missing slug'}/>)}</details>:null)}
    </section>
    <section className="panel">
      <p className="eyebrow">Network · {stamp}</p><h2>Nginx delivery</h2>
      <p className="muted small">{stale?'Collector stale. ':''}Up to one hour from the latest 16 MiB of the active log, including crawlers.</p>
      <Row label="Logged requests" value={metric(ops?.requests)}/>
      {[1,2,3].map(v=><Row key={v} label={'HTTP/'+v+(v===1?'.1 and earlier':'')} value={share(ops?.['h'+v],ops?.requests)}/>)}
      <Row label="Fresh hits and revalidations" value={share(ops?.hits,lookups)}/>
      <Row label="Misses and expired entries" value={share(ops?.misses,lookups)}/>
      <Row label="Stale and updating" value={share(ops?.staleEdge,lookups)}/>
      <Row label="Direct static responses" value={metric(ops?.static)}/>
      <Row label="Dynamic Brotli ratio · median" value={metric(ops?.br50,'×')}/>
      <Row label={'Visitor TTFB · p50 / p75 / p95 · n='+metric(ops?.ttfbN)}
        value={[50,75,95].map(p=>metric(ops?.['ttfb'+p],' ms')).join(' / ')}/>
      <Row label="Upstream response · p95" value={metric(ops?.origin95,' ms')}/>
      <Row label="Image optimizer upstream · p95 / max" value={metric(ops?.image95,' ms')+' / '+metric(ops?.image100,' ms')}/>
      <Row label="MiB sent · documents / images / assets / other"
        value={['html','image','asset','other'].map(key=>metric(ops?.[key+'Bytes'],'',1048576)).join(' / ')}/>
    </section>
    <section className="panel">
      <p className="eyebrow">Performance · {day}</p><h2>Page speed and cache</h2>
      <Row label="Next.js cache hits / lookups · process totals" value={cache?.reads?`${metric(cache.hits)} / ${metric(cache.reads)} (${Math.round(100*cache.hits/cache.reads)}%)`:'—'}/>
      <Row label="Returned entries past revalidation" value={metric(cache?.stale)}/>
      {stats?.performance?.devices.map(row=><Row key={String(row.device)} label={({m:'Mobile',d:'Desktop',t:'Tablet'}[String(row.device)]||String(row.device))+' LCP p75 · n='+row.n} value={metric(row.p75,' ms')}/>)}
      <h3>Slowest reported pages</h3>
      {stats?.performance?.slow.length?stats.performance.slow.map(row=><Row key={String(row.key)} label={String(row.key)+' · n='+row.n} value={metric(row.lcp_p75,' ms')}/>):<p>Waiting for page-level LCP samples (minimum three).</p>}
      <h3>Deployments</h3><p className="muted small">LCP p75 on the UTC day before and after deployment.</p>
      {stats?.performance?.deployments.length?stats.performance.deployments.map(row=><Row key={String(row.ts)} label={String(row.ts)+' · '+String(row.note)} value={metric(row.before,' ms')+' → '+metric(row.after,' ms')}/>):'—'}
    </section>
    <StructuredDataCheck key={lang} lang={lang}/>
  </div>;
}
