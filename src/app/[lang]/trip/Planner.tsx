'use client';
import {useEffect,useMemo,useState} from 'react';
import {keepGuide,forgetGuide} from '@/lib/offlineTrip';
import dynamic from 'next/dynamic';
import {distance} from '@/lib/destinations';
import {parseStops,planHash,sharedStops,type Entry,type Stop} from '@/lib/trip';
import styles from './trip.module.css';

const TripMap=dynamic(()=>import('./Map'));
const Converter=dynamic(()=>import('./Converter'));
const tools=['Explore','Map','Saved','Recent','My trip','Compare','Currency'] as const;
type Tab=typeof tools[number];
function stored(key:string):unknown{
  try {return JSON.parse(localStorage.getItem('gb:'+key)||'[]');}catch{return [];}
}
function ids(key:string,valid:Set<string>){
  const data=stored(key);
  return Array.isArray(data)?data.filter((id):id is string=>typeof id==='string'&&valid.has(id)):[];
}
function toggle(items:string[],id:string) {
  return items.includes(id)?items.filter(item=>item!==id):[id,...items];
}

export default function Planner({entries,lang,locale,labels,copy}:{copy:string[];entries:Entry[];lang:string;locale:string;labels:string[]}) {
  const byId=useMemo(()=>new Map(entries.map(e=>[e.id,e])),[entries]);
  const valid=useMemo(()=>new Set(byId.keys()),[byId]);
  const [saved,save]=useState<string[]>([]),[recent,recently]=useState<string[]>([]),[compare,choose]=useState<string[]>([]);
  const [plan,planTrip]=useState<Stop[]>([]),[incoming,preview]=useState<Stop[]>([]);
  const [tab,open]=useState<Tab>('Explore'),[search,query]=useState(''),[category,filter]=useState('');
  const [limit,more]=useState(24),[notice,notify]=useState(''),[ready,enable]=useState(false);
  const [selection,select]=useState<Entry[]>([]);
  const [day,setDay]=useState(1);
  useEffect(()=>{
    function load(){
      save(ids('saved',valid));recently(ids('recent',valid));choose(ids('compare',valid).slice(0,3));
      planTrip(parseStops(stored('plan'),valid));
      const shared=sharedStops(location.hash,valid);
      preview(shared);
      if(shared.length)open('My trip');
      enable(true);
    }
    load();
    window.addEventListener('hashchange',load);
    return ()=>window.removeEventListener('hashchange',load);
  },[valid]);

  function write(key:string,value:unknown){
    try {localStorage.setItem('gb:'+key,JSON.stringify(value));notify('');}
    catch{notify('Storage unavailable. Changes will last only for this visit.');}
  }
  function update(stops:Stop[]){
    const next=parseStops(stops,valid);
    planTrip(next);write('plan',next);
  }
  function changeList(key:'saved'|'compare',id:string){
    const next=toggle(key==='saved'?saved:compare,id);
    if(key==='saved')save(next);else choose(next);
    write(key,next);
  }
  async function share(){
    const url=location.origin+location.pathname+planHash(plan);
    try {
      if(navigator.share)await navigator.share({url,title:'My trip · Kyrgyzstan'});
      else {await navigator.clipboard.writeText(url);notify('Trip link copied.');}
    } catch(e){if((e as Error).name!=='AbortError')notify(url);}
  }
  const resolve=(id:string)=>byId.get(id)!;
  const pool=tab==='Saved'?saved.map(resolve):tab==='Recent'?recent.map(resolve):tab==='Map'&&selection.length?selection:entries;
  const results=pool.filter(e=>(tab!=='Map'||e.location)&&(!category||e.id.startsWith(category+'/'))&&
    [e.name,e.description,e.region].join(' ').toLocaleLowerCase(locale).includes(search.trim().toLocaleLowerCase(locale)));
  const stops=incoming.length?incoming:plan;
  const itinerary=stops.map((s,index)=>{
    const entry=resolve(s.id);
    const km=index?distance(resolve(stops[index-1].id).location,entry.location):Infinity;
    return {...s,entry,km};
  });
  const [busy,working]=useState(false);
  async function offline(){
    working(true);
    const lines=['GuideBook · Kyrgyzstan',...itinerary.map(s=>labels[3]+' '+s.day+' · '+s.entry.name)];
    const chosen=[...new Set([...stops.map(s=>s.id),...saved])];
    let incomplete=0;
    for(const id of chosen){
      const item=resolve(id);
      const url=location.origin+'/'+lang+'/'+id;
      lines.push('',item.name,url);
      if(item.location)lines.push(item.location.latitude+', '+item.location.longitude);
      try{
        const res=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000)});
        if(!res.ok)throw new Error();
        const doc=new DOMParser().parseFromString(await res.text(),'text/html');
        const content=doc.querySelector('#place-article-body')||doc.querySelector('article');
        if(!content)throw new Error();
        content.querySelectorAll('script,style,button,nav,form,svg,iframe,template,[hidden]').forEach(el=>el.remove());
        lines.push([...content.querySelectorAll('h1,h2,h3,h4,p,li,tr')].map(el=>el.textContent?.trim()).filter(Boolean).join('\n'));
      }catch{incomplete++;lines.push(item.description);}
    }
    const body=lines.join('\n');
    const kept=await keepGuide(lang,body).catch(()=>false);
    const file=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=file;a.download='GuideBook-'+lang+'.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(file),30000);
    working(false);
    notify((kept?'Offline guide saved. Reopen this page offline for the text version.':'Text file downloaded.')+
      (incomplete?' '+incomplete+' pages could only be saved as summaries.':''));
  }
  return <div className={styles.planner}>
    <h1>{copy[4]}</h1>
    <div className={styles.tools}>{tools.map((t,i)=><button key={t} aria-pressed={tab===t} onClick={()=>{
      open(t);notify('');filter('');query('');select([]);more(24);
    }}>{copy[i]}{t==='Saved'?' · '+saved.length:t==='Compare'?' · '+compare.length:''}</button>)}</div>
    <p role="status">{notice}</p>
    {tab==='Currency'?<Converter locale={locale}/>:tab==='My trip'?<>
      {incoming.length>0&&<div className={styles.tools}>Shared itinerary
        <button onClick={()=>{update(incoming);preview([]);history.replaceState(null,'',location.pathname);}}>Replace my plan</button>
        <button onClick={()=>{preview([]);history.replaceState(null,'',location.pathname);}}>Keep my plan</button></div>}
      {!stops.length&&<p>Choose a day and add stops from Explore.</p>}
      {itinerary.map(({entry,day,km},i)=><div className={styles.stop} key={i}>
        <strong>{labels[3]} {day}</strong><a href={'/'+lang+'/'+entry.id}>{entry.name}</a>
        {Number.isFinite(km)&&<small>{km.toFixed(1)} km · straight line</small>}
        {!incoming.length&&<div className={styles.tools}>
          <button aria-label="Move earlier" disabled={!i||stops[i-1].day!==day} onClick={()=>{
            const next=[...plan];[next[i-1],next[i]]=[next[i],next[i-1]];update(next);
          }}>↑</button>
          <button onClick={()=>update(plan.filter((_,j)=>j!==i))}>{copy[10]}</button>
        </div>}
      </div>)}
      <div className={styles.tools}>
        {!incoming.length&&<button disabled={!plan.length} onClick={share}>{copy[12]}</button>}
        <button onClick={()=>window.print()}>{copy[11]}</button>
        <button disabled={busy||(!stops.length&&!saved.length)} onClick={offline}>{busy?'Preparing…':'Download offline guide'}</button>
        <button disabled={busy} onClick={()=>forgetGuide(lang).then(()=>notify('Offline copy removed.')).catch(()=>notify('Cannot access browser storage.'))}>Remove offline copy</button>
      </div>
    </>:tab==='Compare'?<>
      {!compare.length&&<p>Select up to three tours in Explore.</p>}
      <div className={styles.grid}>{compare.map(resolve).map(t=><section key={t.id}>
        <h2><a href={'/'+lang+'/'+t.id}>{t.name}</a></h2><p>{labels[3]} · {t.days}</p>
        <strong>{labels[4]} ${t.price}</strong><p>{t.description}</p>
        <button onClick={()=>changeList('compare',t.id)}>{copy[10]}</button>
      </section>)}</div>
    </>:<>
      <div className={styles.tools}>
        <input type="search" placeholder={copy[8]} aria-label={copy[8]} value={search} onChange={e=>{query(e.target.value);more(24);select([]);}}/>
        {tab!=='Map'&&<select aria-label="Collection" value={category} onChange={e=>{filter(e.target.value);more(24);}}>
          <option value="">{copy[9]}</option>{['places','tours','articles'].map((key,i)=><option key={key} value={key}>{labels[i]}</option>)}
        </select>}
        <label>{labels[3]} <input type="number" min="1" max="90" value={day} onChange={e=>setDay(Math.min(90,Math.max(1,Math.floor(Number(e.target.value)))))}/></label>
      </div>
      {tab==='Map'&&<><TripMap places={selection.length?entries:results} select={group=>{select(group);query('');more(24);}} plan={plan}/>
        {!!selection.length&&<button onClick={()=>select([])}>Show all</button>}</>}
      <p>{results.length}</p>
      <div className={styles.grid}>{results.slice(0,limit).map(entry=><section key={entry.id}>
        <small>{entry.region||labels[['places','tours','articles'].indexOf(entry.id.split('/')[0])]}</small>
        <h2><a href={'/'+lang+'/'+entry.id}>{entry.name}</a></h2>
        {entry.description!==entry.name&&<p>{entry.description}</p>}
        <div className={styles.tools}>
          <button disabled={!ready} aria-pressed={saved.includes(entry.id)} onClick={()=>changeList('saved',entry.id)}>{saved.includes(entry.id)?copy[2]:copy[7]}</button>
          <button disabled={!ready||plan.length>=60||plan.some(s=>s.id===entry.id&&s.day===day)} onClick={()=>{update([...plan,{id:entry.id,day}]);preview([]);}}>+ {labels[3]} {day}</button>
          {entry.price!==undefined&&<button aria-pressed={compare.includes(entry.id)} disabled={!ready||(!compare.includes(entry.id)&&compare.length===3)} onClick={()=>changeList('compare',entry.id)}>{copy[5]}</button>}
        </div>
      </section>)}</div>
      {limit<results.length&&<button onClick={()=>more(limit+24)}>Show more</button>}
      {tab==='Recent'&&recent.length>0&&<button onClick={()=>{recently([]);write('recent',[]);}}>Clear history</button>}
    </>}
    <small>Saved on this device. Shared links include only itinerary stops and days.</small>
  </div>;
}
