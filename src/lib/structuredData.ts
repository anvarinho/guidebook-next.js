import type { Locale } from './i18n.config';
import { absoluteSiteUrl, siteUrl, author, cleanSeoText } from './seo';
import { breadcrumbList, type Crumb, type Section } from './breadcrumbs';
import { isValidContentSlug } from './contentSlug';
import { localeMetadata } from './localeMetadata';

export const tourPriceValidUntil = '2026-12-31';
export const organization = {'@id':siteUrl+'/#organization'};
export const website = {'@id':siteUrl+'/#website'};
export const person = {'@type':'Person','@id':author.url+'#person',name:author.name,url:author.url};
export const publisherName = 'GuideBook of Kyrgyzstan';
export function graph(...nodes:object[]) {
  return {'@context':'https://schema.org','@graph':nodes};
}

export function imageObject(path:string) {
  const url = absoluteSiteUrl(path);
  return {'@type':'ImageObject',url,contentUrl:url};
}

export function coordinates(location?:GeoLocation) {
  if (!location?.latitude.trim() || !location.longitude.trim()) return;
  const latitude = Number(location.latitude), longitude = Number(location.longitude);
  if (Math.abs(latitude)<=90 && Math.abs(longitude)<=180) return {'@type':'GeoCoordinates',latitude,longitude};
}

export function placeRefs(lang:Locale, slugs:string[]) {
  return [...new Set(slugs.filter(isValidContentSlug))].map(slug=>({
    '@id':absoluteSiteUrl(`${lang}/places/${slug}`)+'#attraction',
  }));
}

export function articleExtras(article:Article, lang:Locale) {
  const parts = article.paragraphs;
  const text = parts.map(p=>cleanSeoText(p.text)).join(' ');
  const words = new Intl.Segmenter(localeMetadata[lang].tag,{granularity:'word'}).segment(text);
  let count=0;
  for (const part of words) if (part.isWordLike) count++;
  const refs = placeRefs(lang,parts.flatMap(p=>{
    const match = p.title && p.link?.match(/^places\/([a-z0-9-]+)\/?(?:[?#].*)?$/);
    return match ? [match[1]] : [];
  }));
  const paths = [article.image, ...parts.map(p=>p.image)].filter((s):s is string=>!!s);
  return {wordCount:count || undefined, mentions:refs.length?refs:undefined,
    image:[...new Set(paths)].slice(0,6).map(imageObject)};
}

export function webPage(lang:Locale, crumbs:Crumb[], type:string, fields:object) {
  const url=absoluteSiteUrl(crumbs[crumbs.length-1].href);
  return {'@type':type,'@id':url+'#webpage',url,inLanguage:localeMetadata[lang].tag,
    isPartOf:website,breadcrumb:{'@id':url+'#breadcrumb'},...fields};
}

const entities = {places:['TouristAttraction','attraction'],articles:['BlogPosting','article'],tours:['TouristTrip','trip']};
export function collectionGraph(lang:Locale, section:Section, crumbs:Crumb[], copy:{title:string;description:string},
  records:(PlaceAlias|Tour|ArticleAlias)[]) {
  const id=absoluteSiteUrl(crumbs[crumbs.length-1].href)+'#'+section;
  const [type,fragment]=entities[section];
  return graph(
    webPage(lang,crumbs,'CollectionPage',{name:copy.title,description:copy.description,mainEntity:{'@id':id}}),
    {'@type':'ItemList','@id':id,name:copy.title,numberOfItems:records.length,
      itemListElement:records.map((record,i)=>{
        const url=absoluteSiteUrl(`${lang}/${section}/${encodeURIComponent(record.url)}`);
        const image='images' in record?record.images[0]:record.image || record.paragraphs[0]?.image;
        return {'@type':'ListItem',position:i+1,item:{
          '@type':type,'@id':url+'#'+fragment,url,name:'name' in record?record.name:record.title,
          image:image?imageObject(image):undefined,
          offers:'lastPrice' in record && record.lastPrice>0 ? {
            '@type':'Offer',url,price:record.lastPrice,priceCurrency:'USD',priceValidUntil:tourPriceValidUntil,
          } : undefined,
          geo:'location' in record?coordinates(record.location):undefined,
          ...('createdAt' in record?{headline:record.title,datePublished:record.createdAt,publisher:organization}:{}),
        }};
      })},
    breadcrumbList(crumbs));
}
