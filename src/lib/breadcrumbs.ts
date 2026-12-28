import type { Locale } from './i18n.config';
import { absoluteSiteUrl } from './seo';

export type Crumb = { name: string; href: string };
export type Section = 'places' | 'articles' | 'tours';
export type Labels = {
  navigation: { url: string; text: string }[];
  sights: {name: string}; tours: {name: string}; articles: {name: string};
};

export function regionId(name: string) {
  return 'region-' + name.trim().normalize('NFC').replace(/\s+/gu, '-');
}

export function trail(lang: Locale, page: Pick<Labels,'navigation'>, path: string, name: string): Crumb[] {
  const home = page.navigation.find(link => link.url === '/')?.text || 'GuideBook';
  return [{name:home, href:`/${lang}`}, {name, href:`/${lang}/${path}`}];
}

export function contentTrail(lang: Locale, page: Labels, section: Section,
  record?: {url:string; name:string; region?:string}) {
  const crumbs = trail(lang, page, section, page[section === 'places' ? 'sights' : section].name);
  if (record?.region?.trim()) {
    crumbs.push({name:record.region.trim(), href:`/${lang}/regions#${encodeURIComponent(regionId(record.region))}`});
  }
  if (record) crumbs.push({name:record.name, href:`/${lang}/${section}/${encodeURIComponent(record.url)}`});
  return crumbs;
}

export function breadcrumbList(crumbs: Crumb[]) {
  const url = absoluteSiteUrl(crumbs[crumbs.length-1].href);
  return {
    '@type':'BreadcrumbList', '@id':url+'#breadcrumb',
    itemListElement:crumbs.map(({name,href},index)=>({
      '@type':'ListItem', position:index+1, name, item:absoluteSiteUrl(href),
    })),
  };
}
