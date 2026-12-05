import getAllPlaces from '@/lib/getAllPlaces'
import getPlace from "@/lib/getPlace"
import PlaceArticle from "./components/PlaceArticle"
import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Locale } from '@/lib/i18n.config'
import { getDictionary } from '@/lib/dictionary'
import Meta from "./meta"
import { absoluteSiteUrl, author, localizedAlternates, metaDescription, siteUrl } from "@/lib/seo"

// Cache Components needs at least one prerendered param per dynamic route, so it can
// validate the static shell, and it must do so for every locale. The newest English slug is
// prerendered in each locale (slugs are shared across languages); all other slugs render on
// first visit and are then kept as ISR output (data cached via cacheLife('content')).
export async function generateStaticParams() {
    const [first] = await getAllPlaces('en');
    return first ? [{ placeUrl: first.url }] : [];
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

    const placeData = getPlace(placeUrl, lang)
    const data = await placeData
    const { page } = await getDictionary(lang)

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

    const { page } = await getDictionary(lang)
    const placeData = getPlace(placeUrl, lang)
    const place = await placeData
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
