'use client';
import {useEffect,useState} from 'react';
import type {parseRates} from '@/lib/trip';
import styles from './trip.module.css';

export default function Converter({locale}:{locale:string}){
  const [data,set]=useState<ReturnType<typeof parseRates>|null>();
  const [from,source]=useState('USD'),[to,target]=useState('KGS'),[value,amount]=useState('100');
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/trip/rates',{signal:controller.signal}).then(async res=>{
      if(!res.ok)throw new Error();
      set(await res.json());
    }).catch(()=>{if(!controller.signal.aborted)set(null);});
    return ()=>controller.abort();
  },[]);
  if(!data)return <p>{data===null?'Exchange rates unavailable.':'…'}</p>;
  const options=Object.keys(data.rates).map(code=><option key={code}>{code}</option>);
  return <><div className={styles.tools}>
    <input aria-label="Amount" type="number" min="0" value={value} onChange={e=>amount(e.target.value)}/>
    <select aria-label="From" value={from} onChange={e=>source(e.target.value)}>{options}</select> →
    <select aria-label="To" value={to} onChange={e=>target(e.target.value)}>{options}</select>
    <output>{Number(value)>=0&&new Intl.NumberFormat(locale,{style:'currency',currency:to}).format(Number(value)*data.rates[from]/data.rates[to])}</output>
  </div><small>National Bank of the Kyrgyz Republic · {data.date}</small></>;
}
