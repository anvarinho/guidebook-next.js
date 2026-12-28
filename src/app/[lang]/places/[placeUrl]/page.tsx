import { popularSlugs } from '@/lib/popular';
import { directory } from '@/lib/directory'
import getPlace from "@/lib/getPlace"
import PlaceArticle from "./components/PlaceArticle"
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Locale } from '@/lib/i18n.config'
import { getDictionary } from '@/lib/dictionary'
import Meta from "./meta"
import { absoluteSiteUrl, author, localizedAlternates, metaDescription, siteUrl } from "@/lib/seo"

export async function generateStaticParams() {
  const records=await directory('en');
  const slugs=await popularSlugs('places',records.map(record=>record.url));
  return slugs.map(placeUrl=>({placeUrl}));
}

type Params = {
    params: Promise<{
        placeUrl: string,
        name: string,
        lang: Locale
    }>
}

export default async function PlacePage(props: Params) {
    const params = await props.params;

    const {
        placeUrl,
        lang
    } = params;

    const [data, { page }] = await Promise.all([getPlace(placeUrl, lang), getDictionary(lang)])

    if (!data) notFound()
    return (
            <>
                <Meta lang={lang} place={data} page={page}/>
                <PlaceArticle promise={Promise.resolve(data)} lang={lang}/>
            </>
    )
}

export async function generateMetadata(
    props: {
        params: Promise<{ lang: Locale; placeUrl: string }>
      }
): Promise<Metadata> {
    const params = await props.params;

    const {
        lang,
        placeUrl
    } = params;

    const [place, { page }] = await Promise.all([getPlace(placeUrl, lang), getDictionary(lang)])
    if (!place) notFound()
    const pageUrl = absoluteSiteUrl(`${lang}/places/${encodeURIComponent(place.url)}`)
    const description = metaDescription(place.description)
    // Share images come from ./opengraph-image.tsx.
    return {
        metadataBase: new URL(`${siteUrl}/`),
        title: place.title || `${place.name} in ${place.region}, Kyrgyzstan`,
        description,
        keywords: place.keywords,
        applicationName: 'GuideBook of Kyrgyzstan',
        category: "Travel",
        openGraph: {
            title: place.title,
            description: description,
            url: pageUrl,
            siteName: 'GuideBook of Kyrgyzstan',
            locale: page.langCode.replace("-", "_"),
            type: 'website',
        },
        alternates: {
            canonical: pageUrl,
            languages: localizedAlternates("places", place.url),
        },
        twitter: {
            card: "summary_large_image",
            creator: author.twitter,
            title: place.title,
            description: description,
        },
        robots: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
        }
    }
}
