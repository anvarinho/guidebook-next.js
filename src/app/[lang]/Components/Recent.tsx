'use client';
import {useEffect} from 'react';
import {usePathname} from 'next/navigation';

export default function Recent(){
  const path=usePathname();
  useEffect(()=>{
    const id=path.match(/^\/[a-z]{2,3}\/((?:places|articles|tours)\/[a-z0-9-]+)$/)?.[1];
    if(!id)return;
    try{
      const value=JSON.parse(localStorage.getItem('gb:recent')||'[]');
      const old=Array.isArray(value)?value.filter(x=>typeof x==='string'&&x!==id):[];
      localStorage.setItem('gb:recent',JSON.stringify([id,...old.slice(0,19)]));
    }catch{/* Storage may be disabled. */}
  },[path]);
  return null;
}
