import 'server-only';
import { isValidContentSlug } from './contentSlug';

// Bound the extra build cost to two popular URLs per collection across all locales.
export async function popularSlugs(kind:'places'|'articles'|'tours',available:string[]) {
  const slugs=new Set(available.slice(0,1));
  let db:import('node:sqlite').DatabaseSync|undefined;
  try{
    const {DatabaseSync}=await import('node:sqlite');
    db=new DatabaseSync(process.env.GUIDEBOOK_STATS_DB || '/var/lib/guidebook-stats/stats.sqlite',{readOnly:true});
    const rows=db.prepare(`SELECT page,sum(views) AS n FROM pages
      WHERE date >= date((SELECT max(date) FROM days),'-29 days') AND page LIKE ?
      GROUP BY page ORDER BY n DESC LIMIT 100`).all('%/'+kind+'/%');
    const scores=new Map<string,number>();
    for(const row of rows){
      const parts=String(row.page).split('/');
      const slug=parts[3];
      if(parts.length===4 && parts[2]===kind && isValidContentSlug(slug)&&available.includes(slug))
        scores.set(slug,(scores.get(slug)??0)+Number(row.n));
    }
    for(const [slug] of [...scores].sort((a,b)=>b[1]-a[1]).slice(0,2))slugs.add(slug);
  }catch{/* Local builds have no production traffic database. */}
  finally{db?.close();}
  return [...slugs];
}
