export type Entry={id:string; name:string; description:string; image:string; location?:GeoLocation; region?:string; price?:number; days?:number};
export type Stop={id:string; day:number};
export function parseStops(input:unknown,ids:Set<string>):Stop[]{
  if(!Array.isArray(input))return [];
  return input.slice(0,60).filter(s=>s && ids.has(s.id)&&Number.isInteger(s.day)&&s.day>=1&&s.day<=90)
    .map(({id,day})=>({id,day})).sort((a,b)=>a.day-b.day);
}
export function sharedStops(hash:string,ids:Set<string>) {
  if(!hash.startsWith('#plan='))return [];
  return parseStops(hash.slice(6).split(',').map(raw=>{
    const [day,id]=raw.split(':');
    return {id,day:Number(day)};
  }),ids);
}
export function planHash(plan:Stop[]){
  return '#plan='+plan.map(s=>s.day+':'+s.id).join(',');
}
export function parseRates(xml:string){
  const date=xml.match(/<CurrencyRates[^>]*Date="([\d.]+)"/)?.[1];
  const rates:Record<string,number>={KGS:1};
  for(const [,code,nominal,value] of xml.matchAll(/<Currency ISOCode="([A-Z]{3})">\s*<Nominal>(\d+)<\/Nominal>\s*<Value>([\d.,]+)<\/Value>/g)){
    const rate=Number(value.replace(',','.'))/Number(nominal);
    if(Number.isFinite(rate)&&rate>0)rates[code]=rate;
  }
  if(!date||!rates.USD)throw new Error('Unavailable rates');
  return {date,rates};
}
