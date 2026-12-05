import getAllArticles from '@/lib/getAllArticles'
import { isRtlLocale } from '@/lib/localeMetadata';
import ArrowIcon from '@/components/ArrowIcon';
import styles from './page.module.css'
import { Metadata } from 'next'
import { Locale } from '@/lib/i18n.config'
import getArticle from '@/lib/getArticle';
import Article from './components/Article'
import { Suspense } from "react"
import LoadingSpinner from '../../Components/LoadingSpinner';
import SectionProgress from '../../Components/SectionProgress';
import { sectionProgressLabels } from '../../Components/section-progress-labels';
import Meta from './meta';
import { getDictionary } from '@/lib/dictionary'
import { notFound } from 'next/navigation'
import shared from '../../places/page.module.css';
import { absoluteSiteUrl, author, localizedAlternates, metaDescription, siteUrl } from '@/lib/seo';

// Cache Components needs at least one prerendered param per dynamic route, so it can
// validate the static shell, and it must do so for every locale. The newest English slug is
// prerendered in each locale (slugs are shared across languages); all other slugs render on
// first visit and are then kept as ISR output (data cached via cacheLife('content')).
export async function generateStaticParams() {
    const [first] = await getAllArticles('en');
    return first ? [{ articleUrl: first.url }] : [];
}

type Params = {
  params: Promise<{
      articleUrl: string,
      name: string,
      lang: Locale
  }>
}

export default async function Home(props: Params) {
  const params = await props.params;

  const {
    articleUrl,
    lang
  } = params;

  const { page } = await getDictionary(lang)
  const data = getArticle(articleUrl, lang)
  const article = await data
  if (!article) notFound()
  return (
    <div className={styles.main} dir={isRtlLocale(lang) ? 'rtl' : 'ltr'}>
      <Meta lang={lang} article={article} page={page}/>
      <Suspense fallback={<LoadingSpinner text={page.loading}/>}>
        <header className={styles.articleHeader} data-motion="float">
          <div className={styles.headerCopy}>
            <a href={`/${lang}/articles`} className={styles.breadcrumb}>
              <span aria-hidden="true"><ArrowIcon direction={isRtlLocale(lang) ? 'right' : 'left'}/></span>{page.articles.name}
            </a>
            <p className={shared.eyebrow}>{page.articles.name}</p>
            <h1 data-motion="swell">{article.title}</h1>
            <p className={styles.subtitle}>{article.subtitle}</p>
            <div className={styles.articleMeta}>
              <time dateTime={new Date(article.createdAt).toISOString()}>{new Date(article.createdAt).toLocaleDateString(page.langCode, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</time>
              <span aria-hidden="true">·</span>
              <span>{page.info.seen}{new Intl.NumberFormat(page.langCode).format(article.viewCount)}</span>
            </div>
          </div>
          <div className={styles.headerRule} aria-hidden="true"><span/></div>
        </header>
        <Article article={article} lang={lang}/>
      </Suspense>
      <SectionProgress copy={sectionProgressLabels(lang)} dir={isRtlLocale(lang) ? 'rtl' : 'ltr'}/>
    </div>
  )
}

export async function generateMetadata(props: Params): Promise<Metadata> {
  const params = await props.params;

  const {
    articleUrl,
    lang
  } = params;

  const article = await getArticle(articleUrl, lang)
  if (!article) notFound()
  const { page } = await getDictionary(lang)
  const description = metaDescription(article.subtitle.trim() || article.paragraphs[0]?.text)
  const pageUrl = absoluteSiteUrl(`${lang}/articles/${encodeURIComponent(article.url)}`)
  // Share images come from ./opengraph-image.tsx.
  const publishedTime = new Date(article.createdAt).toISOString()
  return {
    metadataBase: new URL(`${siteUrl}/`),
    title: article.title,
    description,
    keywords: article.keywords,
    authors: article.url === 'what-is-kyrgyzstan-known-for' ? [] : [author],
    creator: article.url === 'what-is-kyrgyzstan-known-for' ? null : author.url,
    applicationName: 'GuideBook of Kyrgyzstan',
    category: 'Travel',
    openGraph: {
      title: article.title,
      description,
      url: pageUrl,
      siteName: 'GuideBook of Kyrgyzstan',
      locale: page.langCode.replace('-', '_'),
      type: 'article',
      publishedTime,
      authors: article.url === 'what-is-kyrgyzstan-known-for' ? [] : [author.url],
    },
    alternates: {
      canonical: pageUrl,
      languages: localizedAlternates('articles', article.url),
    },
    twitter: {
      card: 'summary_large_image',
      creator: article.url === 'what-is-kyrgyzstan-known-for' ? undefined : author.twitter,
      title: article.title,
      description,
    },
    robots: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  }
}
