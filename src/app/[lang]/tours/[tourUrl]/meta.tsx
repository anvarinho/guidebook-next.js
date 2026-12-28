import { breadcrumbList, contentTrail, type Labels } from '@/lib/breadcrumbs';
import { tourPriceValidUntil, website, placeRefs, imageObject } from '@/lib/structuredData';
import { Locale } from "@/lib/i18n.config";
import { absoluteSiteUrl, metaDescription, safeJsonLd } from "@/lib/seo";
import { formatTourDuration } from '@/lib/formatTourDuration';

interface Props {
  lang: Locale;
  tour: TourInfo;
  page: Labels & { langCode:string; tours:{name:string; tourPage:{day:string;from:string}} };
}

export default function Meta({ lang, tour, page }: Props) {
  const url = absoluteSiteUrl(`${lang}/tours/${encodeURIComponent(tour.url)}`);
  const tourPage = page.tours.tourPage;
  const duration = formatTourDuration(tour.days.length, lang);
  const prices = tour.price.map(Number).filter(price => Number.isFinite(price) && price > 0);
  const description = metaDescription(
    tour.description,
    duration,
    prices.length ? `${tourPage.from} $${Math.min(...prices)}` : "",
  );
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TouristTrip",
        "@id": `${url}#trip`,
        url,
        name: tour.title,
        description,
        image: tour.images.slice(0, 6).map(imageObject),
        mainEntityOfPage: { "@id": `${url}#webpage` },
        itinerary: {
          "@type": "ItemList",
          numberOfItems: tour.days.length,
          itemListElement: tour.days.map((day, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: `${tourPage.day} ${index + 1}`,
            description: day.activities.join("; "),
            item: {
              "@type": "Trip", "@id": `${url}#day${index+1}`,
              name: `${tourPage.day} ${index+1}`,
              itinerary: day.places.length ? placeRefs(lang,day.places) : undefined,
            },
          })),
        },
        ...(prices.length ? {
          offers: {
            "@type": "AggregateOffer",
            url,
            priceValidUntil: tourPriceValidUntil,
            priceCurrency: "USD",
            lowPrice: Math.min(...prices),
            highPrice: Math.max(...prices),
          },
        } : {}),
      },
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: tour.title,
        description,
        inLanguage: page.langCode,
        isPartOf: website,
        mainEntity: { "@id": `${url}#trip` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      breadcrumbList(contentTrail(lang, page, 'tours', {url:tour.url, name:tour.title})),
    ],
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }} />;
}
