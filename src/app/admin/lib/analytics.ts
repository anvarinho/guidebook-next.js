import type { DatabaseSync } from 'node:sqlite';
import type { Db } from 'mongodb';
import { imageExpr, localizedExpr, nonblank, safeArray, textCompleteExpr, type ContentKind } from './metrics';

export function history(db: DatabaseSync) {
  const day = db.prepare('SELECT date, visitors, contact_visitors FROM days ORDER BY date DESC LIMIT 1').get();
  if (!day || typeof day.date !== 'string') return null;
  const date = day.date;
  const vitals = db.prepare("SELECT metric,p75,n FROM vitals WHERE date=? AND device='all'").all(date);
  const form = db.prepare("SELECT clicks FROM events WHERE date=? AND event='form'").get(date);
  const places = db.prepare(`SELECT page,sum(views) AS views FROM pages
    WHERE date BETWEEN date(?,'-29 days') AND ? AND page LIKE '%/places/%'
    GROUP BY page HAVING sum(views)>0 ORDER BY views DESC LIMIT 5`).all(date,date);
  const months = db.prepare(`SELECT substr(date,1,7) AS month,sum(p.views) AS views,count(d.views) AS days
    FROM days d LEFT JOIN (SELECT date,sum(views) AS views FROM pages WHERE page LIKE '%/places/%' AND date >= date(?,'start of month','-11 months') GROUP BY date) p USING(date) WHERE date >= date(?,'start of month','-11 months')
    GROUP BY month ORDER BY month DESC`).all(date,date);
  const {visitors,contact_visitors: contacts} = day;
  const rate = typeof visitors==='number' && visitors>0 && typeof contacts==='number'
    ? (100*contacts/visitors).toFixed(1)+'%' : null;
  return { date, vitals, places, months, visitors, contacts, rate,
    forms: form?.clicks ?? (contacts == null ? null : 0) };
}

export async function audit(db: Db, kind: ContentKind, lang: string) {
  const field = (key:string) => nonblank(localizedExpr(key,lang));
  const description = kind==='articles'
    ? {$or:[field('$subtitle'),{$let:{vars:{first:{$arrayElemAt:[safeArray('$paragraphs'),0]}},in:field('$$first.text')}}]}
    : field('$description');
  const rows = await db.collection(kind).aggregate([
    ...(kind==='places' ? [{$match:{archivedAt:{$exists:false}}}] : []),
    {$limit:10001},
    {$project:{_id:0,url:1,text:textCompleteExpr(kind,lang),image:imageExpr(),
      title:field('$title'),description,keywords:field('$keywords')}}
  ],{maxTimeMS:5000,allowDiskUse:false}).toArray();
  if (rows.length>10000) return null;
  const fields = ['text','image','title','description','keywords'];
  return {kind,total:rows.length, missing:fields.map(key=>rows.filter(row=>!row[key]).length),
    issues:rows.map(row=>({url:typeof row.url==='string'?row.url:'',fields:fields.filter(key=>!row[key])}))
      .filter(row=>row.fields.length).sort((a,b)=>b.fields.length-a.fields.length).slice(0,10)};
}

export function performanceReport(db:DatabaseSync,date:string) {
  const devices=db.prepare("SELECT device,n,p75 FROM vitals WHERE date=? AND metric='lcp_ms' AND device!='all'").all(date);
  const slow=db.prepare("SELECT key,n,lcp_p75 FROM vitals_segments WHERE date=? AND dim='page' AND n>=3 ORDER BY lcp_p75 DESC LIMIT 8").all(date);
  const deployments=db.prepare(`SELECT ts,note,
    (SELECT p75 FROM vitals WHERE date=date(ts,'-1 day') AND device='all' AND metric='lcp_ms') AS before,
    (SELECT p75 FROM vitals WHERE date=date(ts,'+1 day') AND device='all' AND metric='lcp_ms') AS after
    FROM deploys ORDER BY ts DESC LIMIT 5`).all();
  return {devices,slow,deployments};
}
