import { cacheLife } from 'next/cache';
import { parseRates } from '@/lib/trip';

async function rates(){
  'use cache';
  cacheLife('hours');
  const res=await fetch('https://www.nbkr.kg/XML/daily.xml',{signal:AbortSignal.timeout(4000)});
  if(!res.ok)throw new Error('Rate source unavailable');
  return parseRates(await res.text());
}

export async function GET(){
  try {return Response.json(await rates(),{headers:{'Cache-Control':'public, max-age=3600'}});}
  catch {return Response.json({error:'unavailable'},{status:503});}
}
