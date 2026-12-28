'use client';
import {useState,useRef,useEffect} from 'react';
import boundary from '@/lib/generated/kg-boundary.json';
import {point} from '@/lib/destinations';
import type {Entry,Stop} from '@/lib/trip';
import styles from './trip.module.css';

// Natural Earth, 1:50m Admin 0 countries, public domain. Equirectangular at 41°N.
const project=(lon:number,lat:number)=>[(lon-69)*75,(43.6-lat)*100];
const outline=boundary.map(([lon,lat])=>project(lon,lat).join(',')).join(' ');
export default function TripMap({places,select,plan}:{places:Entry[];select:(group:Entry[])=>void;plan:Stop[]}){
  const [scale,zoom]=useState(1);
  const root=useRef<HTMLDivElement>(null);
  const [width,setWidth]=useState(320);
  useEffect(()=>{
    if(!root.current)return;
    const resize=new ResizeObserver(([box])=>setWidth(Math.max(1,box.contentRect.width)));
    resize.observe(root.current);
    return ()=>resize.disconnect();
  },[]);
  const markers=places.flatMap(entry=>{
    const pos=point(entry.location);
    if(!pos)return [];
    const [x,y]=project(pos.lon,pos.lat);
    return x>=0&&x<=880&&y>=0&&y<=470?[{entry,x,y}]:[];
  });
  const cols=Math.max(1,Math.floor(width*scale/52));
  const rows=Math.max(1,Math.floor(width*scale*470/880/52));
  const cells=new Map<number,typeof markers>();
  for(const m of markers){
    const key=Math.min(cols-1,Math.floor(m.x/880*cols))+cols*Math.min(rows-1,Math.floor(m.y/470*rows));
    const group=cells.get(key)??[];
    group.push(m);cells.set(key,group);
  }
  const line=plan.map(s=>markers.find(m=>m.entry.id===s.id)).filter(Boolean).map(m=>m!.x+','+m!.y).join(' ');
  return <>
    <div className={styles.tools}>
      <button aria-label="Zoom out" disabled={scale===1} onClick={()=>zoom(scale-1)}>−</button>
      <button aria-label="Zoom in" disabled={scale===6} onClick={()=>zoom(scale+1)}>+</button>
      <small>Natural Earth · {markers.length}</small>
    </div>
    <div className={styles.map} ref={root}>
      <div style={{position:'relative',width:scale*100+'%',aspectRatio:'880/470'}}>
        <svg viewBox="0 0 880 470" aria-hidden="true" width="100%">
          <polygon points={outline} fill="currentColor" opacity=".09"/>
          <polygon points={outline} stroke="currentColor" opacity=".5" fill="none"/>
          <polyline points={line} fill="none" stroke="var(--main-active-color)" strokeWidth="3" strokeDasharray="6 4"/>
        </svg>
        {[...cells].map(([key,group])=>{
          const title=group.map(m=>m.entry.name).join(', ');
          return <button key={key} type="button" title={title} aria-label={title}
            aria-pressed={group.some(m=>plan.some(s=>s.id===m.entry.id))}
            style={{left:((key%cols)+.5)*100/cols+'%',top:(Math.floor(key/cols)+.5)*100/rows+'%'}}
            onClick={()=>select(group.map(m=>m.entry))}>{group.length>1?group.length:'•'}</button>;
        })}
      </div>
    </div>
  </>;
}
