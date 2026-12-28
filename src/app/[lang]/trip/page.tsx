import {tripLabels} from '@/lib/tripLabels';
import { directory } from '@/lib/directory';
import { getDictionary } from '@/lib/dictionary';
import getAllTours from '@/lib/getAllTours';
import getAllArticles from '@/lib/getAllArticles';
import { cleanSeoText } from '@/lib/seo';
import type { Locale } from '@/lib/i18n.config';
import { localeMetadata } from '@/lib/localeMetadata';
import { isValidContentSlug } from '@/lib/contentSlug';
import Planner from './Planner';

export const metadata={title:'My trip · GuideBook',robots:{index:false,follow:true}};
export default async function Trip({params}:{params:Promise<{lang:Locale}>}){
  const {lang}=await params;
  const [{page},places,tours,articles]=await Promise.all([getDictionary(lang),directory(lang),getAllTours(lang),getAllArticles(lang)]);
  const entries=[
    ...places.map(p=>({id:'places/'+p.url,name:p.name,description:p.title,image:p.images[0],location:p.location,region:p.region})),
    ...tours.map(t=>({id:'tours/'+t.url,name:t.title,description:cleanSeoText(t.description).slice(0,200),image:t.images[0],days:t.daysCount,price:t.lastPrice})),
    ...articles.map(a=>({id:'articles/'+a.url,name:a.title,description:cleanSeoText(a.subtitle).slice(0,200),image:a.image||a.paragraphs[0]?.image||''})),
  ].filter(e=>isValidContentSlug(e.id.slice(e.id.indexOf('/')+1)));
  return <Planner copy={tripLabels(lang)} lang={lang} locale={localeMetadata[lang].tag} entries={entries}
    labels={[page.sights.name,page.tours.name,page.articles.name,page.tours.tourPage.day,page.tours.tourPage.from]}/>;
}
