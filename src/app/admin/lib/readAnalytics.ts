import 'server-only';
import { readFile } from 'node:fs/promises';
import { requireAdmin } from '@/lib/auth';
import { connectToDatabase } from './mongodb';
import { audit, history } from './analytics';
import { CONTENT_KINDS } from './metrics';

async function traffic() {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(process.env.GUIDEBOOK_STATS_DB || '/var/lib/guidebook-stats/stats.sqlite',{readOnly:true});
  try { return history(db); } finally { db.close(); }
}

async function snapshot() {
  const raw = JSON.parse(await readFile(process.env.GUIDEBOOK_OPS_FILE || '/var/lib/guidebook-stats/ops.json','utf8'));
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
  const [stats,ops,content,accounts,reviews,pending,orders] = await Promise.all([
    traffic().catch(()=>null),snapshot().catch(()=>null),
    Promise.all(CONTENT_KINDS.map(kind=>mongo.then(db=>audit(db,kind,lang)).catch(()=>null))),
    count('users',{role:'user',isAdmin:{$ne:true}}),count('tour_reviews'),
    count('tour_reviews',{status:'pending'}),count('orders')
  ]);
  return {stale:!!ops && Date.now()-ops.at>1800000,stats,ops,content,accounts,reviews,pending,orders};
}
