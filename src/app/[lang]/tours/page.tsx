import { isRtlLocale } from '@/lib/localeMetadata';
import ArrowIcon from '@/components/ArrowIcon';
import { siteUrl, author, listingAlternates } from "@/lib/seo";
import React, { Suspense } from "react";
import styles from './page.module.css'
import { Metadata } from 'next'
import { Locale } from '@/lib/i18n.config'
import { getDictionary } from '@/lib/dictionary'
import getAllTours from '@/lib/getAllTours'
import TourListItem from './components/TourListItem'
import LoadingSpinner from '../Components/LoadingSpinner'
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import { contentTrail } from '@/lib/breadcrumbs';
import { collectionGraph } from '@/lib/structuredData';
import shared from '../places/page.module.css';
import Link from 'next/link';
import { aboutContent } from '../about/content';

export default async function Tours(
  props: {
    params: Promise<{lang : Locale}>
  }
) {
  const params = await props.params;

  const {
    lang
  } = params;

  const [{ page }, toursData] = await Promise.all([getDictionary(lang), getAllTours(lang)]);

  const crumbs = contentTrail(lang, page, 'tours');
  return (
    <div className={`${shared.main} ${shared.listingPage}`} dir={isRtlLocale(lang) ? 'rtl' : 'ltr'}>
      <JsonLd data={collectionGraph(lang, 'tours', crumbs, page.tours, toursData)}/>
      <header className={shared.pageIntro}>
        <div className={shared.introTitle}>
          <Breadcrumbs items={crumbs}/>
          <h1>{page.tours.title}</h1>
        </div>
        <div className={shared.introAside}>
          <p className={shared.description}>{page.tours.description}</p>
          <a href="#tours" className={shared.exploreLink}>{page.tours.name}<span aria-hidden="true"><ArrowIcon direction="down"/></span></a>
        </div>
      </header>
      <Suspense fallback={<LoadingSpinner text={page.loading}/>}>
        <section id="tours" className={shared.featuredSection} aria-label={page.tours.name}>
          <div className={`${shared.featuredGrid} ${styles.featuredGrid}`}>
            {toursData.slice(0, 3).map((tour, i) => <TourListItem key={tour._id} tour={tour} lang={lang} featured order={i}/>)}
          </div>
          {toursData.length > 3 && <>
            <div className={shared.collectionHeading} data-motion="rise">
              <h2>{page.tours.name}</h2>
              <span className={shared.collectionLine} aria-hidden="true"/>
              <span aria-hidden="true"><ArrowIcon direction="down-left"/></span>
            </div>
            <div className={shared.placesList}>
              {toursData.slice(3).map((tour, i) => <TourListItem key={tour._id} tour={tour} lang={lang} order={i}/>)}
            </div>
          </>}
        </section>
      </Suspense>
      <section className={styles.story} aria-labelledby="tour-story-title">
        <div data-motion="rise"><h2 id="tour-story-title">{page.tours.subtitle}</h2></div>
        <div className={styles.storyCopy}>
          {page.tours.description1.split(/\r?\n\s*\r?\n/).filter(Boolean).map((paragraph, i) => (
            <div key={i} data-motion="rise"><p>{paragraph}</p></div>
          ))}
        </div>
      </section>
      <div className={shared.contactPanel} data-motion="rise">
        <div><h2>{aboutContent[lang].invitation}</h2><p>{aboutContent[lang].invitationBody}</p></div>
        <Link href={`/${lang}/contact`}>{page.about.buttons.contact_us}<span aria-hidden="true"><ArrowIcon direction="up-right"/></span></Link>
      </div>
    </div>
  );
}

export async function generateMetadata(
  props: {
    params: Promise<{lang : Locale}>
  }
): Promise<Metadata> {
  const params = await props.params;

  const {
    lang
  } = params;

  const alternates = listingAlternates(lang, "tours")
  const { page } = await getDictionary(lang)
  const description = page.tours.description.substring(0, 159)
  return {
    title: {
      absolute: page.tours.title
    },
    description: description,
    keywords: page.tours.keywords,
    applicationName:"GuideBook of Kyrgyzstan",
    category: "Travel",
      openGraph: {
        title: page.tours.title,
        description: description,
        url: alternates.canonical,
        siteName: 'GuideBook of Kyrgyzstan',
        images: {
            url: `${siteUrl}/uploads/kel-suu1.jpg`,
            secureUrl: `${siteUrl}/uploads/kel-suu1.jpg`,
            width: 800,
            height: 600,
            alt: "Kel-Suu Lake",
            type:"image/jpeg"
        },
        locale: page.langCode.replace("-",'_'),
        type: 'website',
      },
      twitter: {
        card: "summary_large_image",
        creator: author.twitter,
        title: page.tours.title,
        description: description,
        siteId: "",
        images: {
            url: `${siteUrl}/uploads/kel-suu1.jpg`,
            width: 800,
            height: 600,
            alt: "Kel-Suu Lake"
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
          url: alternates.canonical,
          should_fallback: true,
        }
      },
      alternates,
  }
}
