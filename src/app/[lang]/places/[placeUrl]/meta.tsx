import { breadcrumbList, contentTrail, type Labels } from '@/lib/breadcrumbs';
import { website, coordinates, imageObject } from '@/lib/structuredData';
import { Locale } from "@/lib/i18n.config";
import { absoluteSiteUrl, metaDescription, safeJsonLd } from "@/lib/seo";

interface Props {
  place: Place;
  lang: Locale;
  page: Labels & { langCode: string };
}

export default function Meta({ lang, place, page }: Props) {
  const url = absoluteSiteUrl(`${lang}/places/${encodeURIComponent(place.url)}`);
  const geo = coordinates(place.location);
  const description = metaDescription(place.description);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TouristAttraction",
        "@id": `${url}#attraction`,
        url,
        name: place.name,
        description,
        image: place.images.slice(0, 6).map(imageObject),
        containedInPlace: {
          "@type": "AdministrativeArea",
          name: place.region,
          containedInPlace: { "@type": "Country", name: "Kyrgyzstan" },
        },
        address: {
          "@type": "PostalAddress",
          addressRegion: place.region,
          addressCountry: "KG",
        },
        geo,
        ...(geo ? {hasMap: `https://www.google.com/maps/search/?api=1&query=${geo.latitude},${geo.longitude}`} : {}),
        mainEntityOfPage: { "@id": `${url}#webpage` },
      },
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: place.title,
        description,
        inLanguage: page.langCode,
        isPartOf: website,
        mainEntity: { "@id": `${url}#attraction` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      breadcrumbList(contentTrail(lang, page, 'places', {url:place.url, name:place.name, region:place.region})),
    ],
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }} />;
}
