import getAllTours from '@/lib/getAllTours'
import { isRtlLocale } from '@/lib/localeMetadata';
import ArrowIcon from '@/components/ArrowIcon';
import { Locale } from "@/lib/i18n.config";
import getTour from "@/lib/getTour";
import styles from "./page.module.css";
import shared from "../../places/page.module.css";
import { Metadata } from "next";
import { Suspense } from "react";
import LoadingSpinner from "../../Components/LoadingSpinner";
import DayView from "./DayView";
import { getDictionary } from "@/lib/dictionary";
import { formatTourDuration } from '@/lib/formatTourDuration';
import Link from "next/link";
import Meta from "./meta";
import { notFound } from "next/navigation";
import TourGallery from "./TourGallery";
import TourReviews from "./TourReviews";
import TourDescription from "./TourDescription";
import SectionProgress from "../../Components/SectionProgress";
import { sectionProgressLabels } from "../../Components/section-progress-labels";
import { getTransferMessages } from "../../manas-airport-transfers/translations/load";
import { absoluteSiteUrl, author, localizedAlternates, metaDescription, siteUrl } from "@/lib/seo";

// Cache Components needs at least one prerendered param per dynamic route, so it can
// validate the static shell, and it must do so for every locale. The newest English slug is
// prerendered in each locale (slugs are shared across languages); all other slugs render on
// first visit and are then kept as ISR output (data cached via cacheLife('content')).
export async function generateStaticParams() {
    const [first] = await getAllTours('en');
    return first ? [{ tourUrl: first.url }] : [];
}

type Params = {
  params: Promise<{ tourUrl: string; lang: Locale }>;
};

export default async function Tour(props: Params) {
  const params = await props.params;

  const {
    tourUrl,
    lang
  } = params;

  const [data, { page }] = await Promise.all([getTour(tourUrl, lang), getDictionary(lang)]);
  if (!data) notFound();
  const t = page.tours.tourPage;
  const preparation = page.tours.TourPreparation;
  const transferMessages = tourUrl === "manas-airport-transfers" ? await getTransferMessages(lang) : null;

  return (
    <div className={styles.main} dir={isRtlLocale(lang) ? 'rtl' : 'ltr'}>
      <Meta lang={lang} tour={data} page={page} />
      <article>
        <header className={styles.header} data-motion="float">
          <div className={styles.heading}>
            <Link href={`/${lang}/tours`} className={styles.breadcrumb}>
              <span aria-hidden="true"><ArrowIcon direction={isRtlLocale(lang) ? 'right' : 'left'}/></span>{page.tours.name}
            </Link>
            <h1 data-motion="swell">{data.title}</h1>
          </div>
          <div className={styles.summaryCard}>
            <p className={styles.priceLabel}>{t.from}</p>
            <p className={styles.heroPrice}><bdi>${data.price[data.price.length - 1]}</bdi></p>
            <dl className={styles.facts}>
              <div><dt>{t.duration}</dt><dd>{formatTourDuration(data.days.length, lang)}</dd></div>
              <div><dt>{t.level}</dt><dd>{data.level}</dd></div>
            </dl>
            <a href="#itinerary" className={styles.detailsLink}>
              {t.details}<span className={shared.cardArrow} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M6 18 18 6M6 6h12v12"/></svg></span>
            </a>
          </div>
        </header>
        <Suspense fallback={<LoadingSpinner text={page.loading}/>}>
          <div className={styles.heroGallery} data-motion="leave">
            <TourGallery images={data.images} name={data.title} lang={lang} priority transitionName={`tour-${tourUrl}`}/>
          </div>
          <div className={styles.overview} data-motion="takeover" data-section data-section-label={data.title}>
            {transferMessages && <p className={styles.transferComparison} data-motion="rise">
              <Link href={`/${lang}/manas-airport-transfers`}>{transferMessages.s216} <span aria-hidden="true"><ArrowIcon direction="up-right"/></span></Link>
            </p>}
            <TourDescription description={data.description} lang={lang} />
          </div>
          <section id="itinerary" className={styles.itinerary} aria-labelledby="itinerary-title" data-section>
            <div className={styles.sectionHeading} data-motion="rise">
              <h2 id="itinerary-title">{t.details}</h2><span aria-hidden="true"/>
            </div>
            <nav className={styles.daysNavigation} aria-label={t.details} data-motion="rise">
              {data.days.map((_, index) => <a href={`#day${index + 1}`} key={index}>{t.day} {index + 1}</a>)}
              <a href="#note">{t.note}</a>
            </nav>
            <div className={styles.days}>
              {data.days.map((day, index) => <DayView key={index} params={{ day, index, lang }}/>) }
            </div>
          </section>
          <TourReviews key={data._id} id={data._id} path={`/${lang}/tours/${tourUrl}`} />
          <section className={styles.extra} id="note" aria-labelledby="info-title" data-section>
            <div className={styles.sectionHeading} data-motion="rise">
              <h2 id="info-title">{t.addInfo}</h2><span aria-hidden="true"/>
            </div>
            <div className={styles.infoList}>
              {data.price.length > 1 && <div className={styles.infoCard} data-motion="rise">
                <h3>{t.price}</h3>
                <table className={styles.pricingTable}>
                  <tbody>{data.price.map((fee, index) => <tr key={index}>
                    <th scope="row">{index + 1} {index === data.price.length - 1 ? t.andMore : index === 0 ? t.person : t.persons}</th>
                    <td><bdi>${fee}</bdi></td>
                  </tr>)}</tbody>
                </table>
              </div>}
              <div className={styles.infoCard} data-motion="rise">
                <h3>{t.includings}</h3>
                <ul className={styles.included}>{data.includings.map((text, index) => <li key={index}>{text}</li>)}</ul>
              </div>
              <div className={styles.infoCard} data-motion="rise">
                <h3>{t.excludings}</h3>
                <ul className={styles.excluded}>{data.excludings.map((text, index) => <li key={index}>{text}</li>)}</ul>
              </div>
            </div>
          </section>
          <section className={styles.essentials} aria-labelledby="essentials-title" data-section>
            <div className={styles.essentialsIntro} data-motion="rise">
              <p className={shared.eyebrow}>{t.note}</p>
              <h2 id="essentials-title">{preparation.title}</h2>
              <p>{preparation.Description}</p>
            </div>
            <div className={styles.packingList}>
              {Object.entries(preparation.Options).map(([key, value]) => <div key={key} data-motion="rise">
                <div className={styles.packingItem}><h3>{key}</h3><p>{value}</p></div>
              </div>)}
              <p className={styles.preparationNote} data-motion="rise">{preparation.overview}</p>
            </div>
          </section>
        </Suspense>
        <SectionProgress copy={sectionProgressLabels(lang)} dir={isRtlLocale(lang) ? 'rtl' : 'ltr'}/>
      </article>
    </div>
  );
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;

  const {
    tourUrl,
    lang
  } = params;

  const [tour, { page }] = await Promise.all([getTour(tourUrl, lang), getDictionary(lang)]);
  if (!tour) notFound();
  const tourPage = page.tours.tourPage;
  const duration = formatTourDuration(tour.days.length, lang);
  const availablePrices = tour.price.filter(price => Number.isFinite(price) && price > 0);
  const startingPrice = availablePrices.length ? Math.min(...availablePrices) : null;
  const description = metaDescription(
    tour.description,
    duration,
    startingPrice === null ? "" : `${tourPage.from} $${startingPrice}`,
  );
  const pageUrl = absoluteSiteUrl(`${lang}/tours/${encodeURIComponent(tour.url)}`);
  // Share images come from ./opengraph-image.tsx.
  return {
    metadataBase: new URL(`${siteUrl}/`),
    title: tour.title,
    description,
    keywords: tour.keywords,
    applicationName: "GuideBook of Kyrgyzstan",
    category: "Travel",
    openGraph: {
      title: tour.title,
      description: description,
      url: pageUrl,
      siteName: "GuideBook of Kyrgyzstan",
      locale: page.langCode.replace("-", "_"),
      type: "website",
    },
    alternates: {
      canonical: pageUrl,
      languages: localizedAlternates("tours", tour.url),
    },
    twitter: {
      card: "summary_large_image",
      creator: author.twitter,
      title: tour.title,
      description: description,
    },
    robots: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  };
}
