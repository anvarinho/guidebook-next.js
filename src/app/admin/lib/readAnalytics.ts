import 'server-only';
import { report } from './reportCache';
import { readFile } from 'node:fs/promises';
import { requireAdmin } from '@/lib/auth';
import { connectToDatabase } from './mongodb';
import { audit, history, performanceReport } from './analytics';
import { CONTENT_KINDS } from './metrics';

async function traffic() {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(process.env.GUIDEBOOK_STATS_DB || '/var/lib/guidebook-stats/stats.sqlite',{readOnly:true});
  try {
    const stats=history(db);
    if(!stats)return null;
    try {return {...stats,performance:performanceReport(db,stats.date)};}
    catch {return {...stats,performance:null};}
  } finally { db.close(); }
}

async function snapshot(file:string) {
  const raw = JSON.parse(await readFile(file,'utf8'));
  if (!Number.isSafeInteger(raw?.at) || raw.at<=0 || raw.at>Date.now()) return null;
  const values: Record<string,number> = {};
  for (const [key,value] of Object.entries(raw)) {
    if (typeof value==='number' && Number.isFinite(value) && value>=0) values[key]=value;
  }
  return values;
}

export async function readAnalytics(lang:string) {
  await requireAdmin();
  const mongo = connectToDatabase();
  const count = (collection:string,filter={}) => mongo.then(db=>
    db.collection(collection).countDocuments(filter,{maxTimeMS:4000})).catch(()=>null);
  const [stats,ops,content,accounts,reviews,pending,orders,cache] = await Promise.all([
    traffic().catch(()=>null),snapshot(process.env.GUIDEBOOK_OPS_FILE || '/var/lib/guidebook-stats/ops.json').catch(()=>null),
    Promise.all(CONTENT_KINDS.map(kind=>report('audit:'+kind+':'+lang,()=>mongo.then(db=>audit(db,kind,lang))).catch(()=>null))),
    count('users',{role:'user',isAdmin:{$ne:true}}),count('tour_reviews'),
    count('tour_reviews',{status:'pending'}),count('orders'),
    snapshot((process.env.GUIDEBOOK_USE_CACHE_DIR || '.next-build/cache/use-cache')+'/stats.json').catch(()=>null)
  ]);
  return {cache:cache && Date.now()-cache.at<180000 ? cache : null,stale:!!ops && Date.now()-ops.at>1800000,stats,ops,content,accounts,reviews,pending,orders};
}
