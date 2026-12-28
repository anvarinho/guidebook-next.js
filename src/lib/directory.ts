import 'server-only';
import { cache } from 'react';
import { getSitemapContent } from './contentApi';
import { placesSchema } from './contentSchemas';
import type { Locale } from './i18n.config';

// One hourly cache shared by regional links, recommendations and the traveler tools.
export const directory=cache(async (lang:Locale)=>{
  const records=new Map<string,PlaceAlias>();
  for(let offset=0;offset<10000;){
    const batch=await getSitemapContent('places',placesSchema,{lang,offset:String(offset),limit:'100'});
    if(!batch.length) break;
    const before=records.size;
    for(const record of batch)records.set(record.url,record);
    if(records.size===before) break;
    offset+=batch.length;
  }
  return [...records.values()];
});
