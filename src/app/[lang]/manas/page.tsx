import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import { breadcrumbList, trail } from '@/lib/breadcrumbs';
import { graph, webPage } from '@/lib/structuredData';
import { getDictionary } from '@/lib/dictionary';
import { localeMetadata } from "@/lib/localeMetadata";
import type { Metadata, Viewport } from "next";
import "../../cormorant-sc.css";
import assets from "./assets.json";
import Manas from "./Manas";
import { interactiveMessages } from "./interactive-messages";
import ManasContent from "./ManasContent";
import { absoluteSiteUrl, localizedPageAlternates } from "@/lib/seo";
import type { Locale } from "@/lib/i18n.config";
import { getManasMessages, manasLanguages } from "./translations";
import "./manas.css";

type PageProps = { params: Promise<{ lang: Locale }> };

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params;
  const messages = await getManasMessages(params.lang);
  const title = messages.metaTitle;
  const description = messages.metaDescription;
  return {
  title: { absolute: title },
  description,
  alternates: { canonical: absoluteSiteUrl(`${params.lang}/manas`), languages: localizedPageAlternates("manas") },
  openGraph: {
    title,
    description,
    type: "website",
    url: absoluteSiteUrl(`${params.lang}/manas`),
    locale: localeMetadata[params.lang].og,
    images: [{ url: "/manas/manas-hero.jpg", width: assets["/manas/manas-hero.jpg"].width, height: assets["/manas/manas-hero.jpg"].height, alt: messages.metaImage }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/manas/manas-hero.jpg"] },
  };
}

export const viewport: Viewport = { themeColor: [
  { media: '(prefers-color-scheme: light)', color: '#ffffff' },
  { media: '(prefers-color-scheme: dark)', color: '#000000' },
] };

export default async function ManasPage(props: PageProps) {
  const params = await props.params;
  const [messages,{page}] = await Promise.all([getManasMessages(params.lang),getDictionary(params.lang)]);
  const crumbs = trail(params.lang,page,'manas',messages.s004);
  const data = graph(webPage(params.lang,crumbs,'WebPage',{
    name:messages.metaTitle,description:messages.metaDescription,image:absoluteSiteUrl('manas/manas-hero.jpg'),
  }),breadcrumbList(crumbs));
  return <Manas className="font-manas-panel" key={params.lang} messages={interactiveMessages(messages)} language={manasLanguages[params.lang]}>
    <JsonLd data={data}/>
    <ManasContent messages={messages} breadcrumbs={<Breadcrumbs items={crumbs}/>}/>
  </Manas>;
}
