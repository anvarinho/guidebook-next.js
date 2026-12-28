import type { Locale } from './i18n.config';
import { isValidContentSlug } from './contentSlug';

export type Point={latitude:string; longitude:string};
export function point(location?:Point) {
  if(!location?.latitude.trim() || !location.longitude.trim()) return;
  const lat=Number(location.latitude), lon=Number(location.longitude);
  if(Math.abs(lat)<=90 && Math.abs(lon)<=180) return {lat,lon};
}
export function distance(a?:Point,b?:Point) {
  const one=point(a),two=point(b);
  if(!one || !two) return Infinity;
  const rad=Math.PI/180;
  const h=Math.sin((one.lat-two.lat)*rad/2)**2+
    Math.cos(one.lat*rad)*Math.cos(two.lat*rad)*Math.sin((one.lon-two.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function nearby(place:Place, records:PlaceAlias[]) {
  const excluded=new Set([place.url,...place.sights]);
  return records.filter(r=>r.region===place.region && !excluded.has(r.url))
    .map(r=>({r,km:distance(place.location,r.location)}))
    .sort((a,b)=>a.km-b.km || a.r.url.localeCompare(b.r.url)).slice(0,6).map(({r})=>r);
}

// Run on sanitized HTML, before its final allowlist pass. Never modify markup or existing links.
export function contextualLinks(records:Pick<PlaceAlias,'url'|'name'>[],lang:Locale,excluded:string[]=[]){
  const names=new Map<string,string|null>();
  for(const record of records){
    const name=record.name.trim();
    if(!isValidContentSlug(record.url)||name.length<4||name.length>100||/[<>&]/.test(name))continue;
    const key=name.toLowerCase();
    names.set(key,names.has(key)&&names.get(key)!==record.url?null:record.url);
  }
  const terms=[...names.keys()].filter(key=>names.get(key)).sort((a,b)=>b.length-a.length);
  const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern=terms.length?new RegExp('(?<![\\p{L}\\p{N}_])('+terms.map(escape).join('|')+')(?![\\p{L}\\p{N}_])','giu'):null;
  const used=new Set(excluded);
  let remaining=5;
  return (html:string)=>{
    if(!pattern||!remaining)return html;
    let skip=0;
    return html.split(/(<[^>]*>|&(?:#\d+|#x[\da-f]+|\w+);)/gi).map((part,i)=>{
      if(i%2){
        if(/^<(?:a|code|pre|h[1-6])(?:\s|>)/i.test(part))skip++;
        if(/^<\/(?:a|code|pre|h[1-6])>/i.test(part))skip=Math.max(0,skip-1);
        return part;
      }
      return skip||!remaining?part:part.replace(pattern,text=>{
        const slug=names.get(text.toLowerCase());
        if(!slug||used.has(slug)||!remaining)return text;
        used.add(slug);remaining--;
        return `<a href="/${lang}/places/${slug}">${text}</a>`;
      });
    }).join('');
  };
}
