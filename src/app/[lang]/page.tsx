import JsonLd from '@/components/JsonLd';
import { organization, website } from '@/lib/structuredData';
import { localeMetadata } from "@/lib/localeMetadata";
import { absoluteSiteUrl, localizedPageAlternates } from "@/lib/seo";
import type { Metadata, Viewport } from "next";
import Intro from "@/app/intro/Intro";
import type { Locale } from "@/lib/i18n.config";
import { getIntroMessages, introLanguages } from "@/app/intro/translations";
import { getDictionary } from "@/lib/dictionary";
import getBase64 from "@/lib/getLocalBase64";

type HomeProps = { params: Promise<{ lang: Locale }> };

export async function generateMetadata(props: HomeProps): Promise<Metadata> {
  const params = await props.params;
  const messages = await getIntroMessages(params.lang);
  return {
    title: { absolute: messages.metaTitle },
    description: messages.metaDescription,
    alternates: { canonical: absoluteSiteUrl(params.lang), languages: localizedPageAlternates() },
    openGraph: { title: messages.metaTitle, description: messages.metaDescription,
      url: absoluteSiteUrl(params.lang), type: "website", locale: localeMetadata[params.lang].og },
    twitter: { card: "summary_large_image", title: messages.metaTitle, description: messages.metaDescription },
  };
}

export const viewport: Viewport = { themeColor: "#1b3e32" };

export default async function Home(props: HomeProps) {
  const params = await props.params;
  const [messages, { page }] = await Promise.all([
    getIntroMessages(params.lang), getDictionary(params.lang),
  ]);
  const links = [
    { label: page.sights.name, href: `/${params.lang}/places` },
    { label: page.tours.name, href: `/${params.lang}/tours` },
  ];
  const url = absoluteSiteUrl(params.lang);
  return <><JsonLd data={{
    '@context':'https://schema.org','@type':'WebPage','@id':url+'#webpage',url,
    name:messages.metaTitle,description:messages.metaDescription,inLanguage:localeMetadata[params.lang].tag,
    isPartOf:website,about:organization,
  }}/><Intro key={params.lang} messages={messages} language={introLanguages[params.lang]} locale={params.lang} links={links}
    heroBlurDataURL={getBase64("/intro/optimized/sky-clouds-hero.webp")} /></>;
}
