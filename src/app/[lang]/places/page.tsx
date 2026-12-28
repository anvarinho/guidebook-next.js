import { isRtlLocale } from '@/lib/localeMetadata';
import ArrowIcon from '@/components/ArrowIcon';
import { siteUrl, absoluteSiteUrl, author, localizedPageAlternates } from "@/lib/seo";
import { Suspense } from "react";
import getPlacesWithWeather from "@/lib/getPlacesWithWeather";
import styles from './page.module.css'
import { Metadata } from 'next'
import PlaceListItem from "./components/PlaceListItem";
import { getDictionary } from '@/lib/dictionary'
import { Locale } from '@/lib/i18n.config'
import { LoadMore } from "./load-more";
import LoadingSpinner from "../Components/LoadingSpinner";
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import { contentTrail } from '@/lib/breadcrumbs';
import { collectionGraph } from '@/lib/structuredData';
import Link from 'next/link';
import { aboutContent } from '../about/content';

import { directory } from '@/lib/directory';
import { notFound } from 'next/navigation';

type ListingProps={params:Promise<{lang:Locale;number?:string}>};
function pageNumber(number?:string){
  if(number===undefined)return 1;
  if(!/^[1-9]\d{0,2}$/.test(number)||Number(number)<2)notFound();
  return Number(number);
}

export default async function Places({params}:ListingProps) {
  const {lang,number}=await params;
  const current=pageNumber(number);
  const offset=(current-1)*12;
  const [{page}, records] = await Promise.all([getDictionary(lang),current===1 ? getPlacesWithWeather(lang) : directory(lang)]);
  const places=current===1?records:records.slice(offset,offset+12);
  if(current>1 && !places.length)notFound();
  const crumbs = contentTrail(lang, page, 'places');
  if(current>1) crumbs.push({name:String(current),href:`/${lang}/places?page=${current}`});
  return (
      <div className={`${styles.main} ${styles.listingPage} ${styles.sleekMotion}`} dir={isRtlLocale(lang) ? 'rtl' : 'ltr'}>
        <JsonLd data={collectionGraph(lang, 'places', crumbs, page.sights, places)}/>
          <header className={styles.pageIntro}>
            <div className={styles.introTitle}>
              <Breadcrumbs items={crumbs}/>
              <h1>{page.sights.title}</h1>
            </div>
            <div className={styles.introAside}>
              <p className={styles.description}>{page.sights.description}</p>
              <a className={styles.exploreLink} href={`/${lang}/regions`}>{page.sights["must-see"].subtitle}</a>
              <a href="#destinations" className={styles.exploreLink}>{page.sights.sights}<span aria-hidden="true"><ArrowIcon direction="down"/></span></a>
            </div>
          </header>
          <section id="destinations" className={styles.featuredSection} aria-label={page.sights.sights}>
            <div className={styles.featuredGrid}>
              {places.slice(0, 3).map((place, i) => <PlaceListItem key={place._id} place={place} lang={lang} priority={i === 0} featured order={i}/>)}
            </div>
          </section>
          <div className={styles.collectionHeading} data-motion="rise">
            <h2>{page.sights.sights}</h2>
            <span className={styles.collectionLine} aria-hidden="true"/>
            <span aria-hidden="true"><ArrowIcon direction="down-left"/></span>
          </div>
          <div className={styles.placesDiv}>
            <div className={styles.placesList}>
                <Suspense fallback={
                  <div className={styles.loadingSpinnerWrapper}>
                    <LoadingSpinner text={page.loading} />
                  </div>}>
                  {places.slice(3).map((place, i) => <PlaceListItem key={place._id} place={place} lang={lang} order={i}/>)}
                  <LoadMore key={lang+current} start={offset} total={current>1?records.length:undefined} lang={lang} initialIds={places.map(place => place._id)}/>
                </Suspense>
            </div>
          </div>
          <div className={styles.contactPanel} data-motion="rise">
            <div><h2>{aboutContent[lang].invitation}</h2><p>{aboutContent[lang].invitationBody}</p></div>
            <Link href={`/${lang}/contact`}>{page.about.buttons.contact_us}<span aria-hidden="true"><ArrowIcon direction="up-right"/></span></Link>
          </div>
      </div>
  )
}

export async function generateMetadata({params}:ListingProps):Promise<Metadata> {
  const {lang,number}=await params;
  const current=pageNumber(number);
  const suffix=current===1?'':'?page='+current;
  const { page } = await getDictionary(lang)
  const pageUrl = absoluteSiteUrl(`${lang}/places${suffix}`)
  const title = page.sights.title+(current===1?'':' · '+current)
  const description = page.sights.description.replace(/\s+/g, ' ').trim().slice(0, 160)
  const imageUrl = `${siteUrl}/uploads/kel-suu1.jpg`
  return {
      metadataBase: siteUrl ? new URL(`${siteUrl}/`) : undefined,
      title: {
        absolute: title
      },
      description,
      keywords: page.sights.keywords,
      applicationName:"GuideBook of Kyrgyzstan",
      category: "Travel",
      openGraph: {
        title,
        description: page.sights.description,
        url: pageUrl,
        siteName: 'GuideBook of Kyrgyzstan',
        images: {
            url: imageUrl,
            secureUrl: imageUrl,
            width: 800,
            height: 600,
            alt: "Kel-Suu Lake"
        },
        locale: page.langCode.replace("-",'_'),
        type: 'website',
      },
      twitter: {
        card: "summary_large_image",
        creator: author.twitter,
        title,
        description: page.sights.description,
        siteId: "",
        images: {
            url: imageUrl,
            width: 800,
            height: 600,
            alt: "Kel-Suu Lake",
            type:"image/jpeg"
        }
      },
      appLinks: {
        ios: {
          url: "https://apps.apple.com/us/app/guidebook-kyrgyzstan/id1575382810",
          app_store_id: "id1575382810",
          app_name: "GuideBook of Kyrgyzstan"
        },
        android: {
          url: "https://play.google.com/store/apps/details?id=com.anvarinho.guidebook",
          package: "com.anvarinho.guidebook",
          app_name: "GuideBook of Kyrgyzstan"
        },
        web: {
          url: pageUrl,
          should_fallback: true,
        }
      },
      alternates: {
        canonical: pageUrl,
        languages: localizedPageAlternates("places"+suffix)
    },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
    },
  }
}
