import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import { breadcrumbList, contentTrail, regionId } from '@/lib/breadcrumbs';
import { directory } from '@/lib/directory';
import { getDictionary } from '@/lib/dictionary';
import type { Locale } from '@/lib/i18n.config';
import { localeMetadata } from '@/lib/localeMetadata';
import { absoluteSiteUrl, localizedPageAlternates } from '@/lib/seo';
import { graph, webPage } from '@/lib/structuredData';
import styles from './page.module.css';

type Props = {params: Promise<{lang:Locale}>};

export async function generateMetadata({params}:Props) {
  const {lang}=await params;
  const {page}=await getDictionary(lang);
  const title=page.sights['must-see'].subtitle;
  const url=absoluteSiteUrl(lang+'/regions');
  return {title,description:page.sights.description,
    alternates:{canonical:url,languages:localizedPageAlternates('regions')},
    openGraph:{title,url,description:page.sights.description,locale:localeMetadata[lang].og}};
}

// Reuse the hourly paginated cache. The API may return fewer rows than requested.
async function readRegions(lang:Locale) {
  const groups=new Map<string,Map<string,string>>();
  for(const place of await directory(lang)) {
    const region=place.region.trim().normalize('NFC');
    if(!region) continue;
    const group=groups.get(region) ?? new Map<string,string>();
    group.set(place.url,place.name);
    groups.set(region,group);
  }
  return [...groups];

}

export default async function RegionDirectory({params}:Props) {
  const {lang}=await params;
  const [{page},groups]=await Promise.all([getDictionary(lang),readRegions(lang)]);
  const title=page.sights['must-see'].subtitle;
  const crumbs=[...contentTrail(lang,page,'places'),{name:title,href:'/'+lang+'/regions'}];
  const collator=new Intl.Collator(localeMetadata[lang].tag);
  const sorted=groups.sort(([a],[b])=>collator.compare(a,b));
  const list=sorted.map(([name],i)=>({
    '@type':'ListItem',position:i+1,name,url:absoluteSiteUrl(lang+'/regions#'+encodeURIComponent(regionId(name))),
  }));
  return <div className={styles.directory}>
    <JsonLd data={graph(webPage(lang,crumbs,'CollectionPage',{
      name:title,mainEntity:{'@type':'ItemList',numberOfItems:list.length,itemListElement:list},
    }),breadcrumbList(crumbs))}/>
    <Breadcrumbs items={crumbs}/>
    <h1>{title}</h1>
    <div className={styles.links}>{sorted.map(([region])=>
      <a key={region} href={'#'+encodeURIComponent(regionId(region))}>{region}</a>)}</div>
    {sorted.map(([region,places])=><section key={region} id={regionId(region)}>
      <h2>{region} <small>{places.size}</small></h2>
      <ul>{[...places].sort(([,a],[,b])=>collator.compare(a,b)).map(([slug,name])=>
        <li key={slug}><a href={`/${lang}/places/${encodeURIComponent(slug)}`}>{name}</a></li>)}</ul>
    </section>)}
  </div>;
}
