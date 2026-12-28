import { popularSlugs } from '@/lib/popular';
import Breadcrumbs from '@/components/Breadcrumbs';
import { contentTrail } from '@/lib/breadcrumbs';
import getAllArticles from '@/lib/getAllArticles'
import { isRtlLocale } from '@/lib/localeMetadata';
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
import { absoluteSiteUrl, author, localizedAlternates, metaDescription, siteUrl } from '@/lib/seo';

export async function generateStaticParams() {
  const records=await getAllArticles('en');
  const slugs=await popularSlugs('articles',records.map(record=>record.url));
  return slugs.map(articleUrl=>({articleUrl}));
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

  const [article, { page }] = await Promise.all([getArticle(articleUrl, lang), getDictionary(lang)])
  if (!article) notFound()
  return (
    <div className={styles.main} dir={isRtlLocale(lang) ? 'rtl' : 'ltr'}>
      <Meta lang={lang} article={article} page={page}/>
      <Suspense fallback={<LoadingSpinner text={page.loading}/>}>
        <header className={styles.articleHeader} data-motion="float">
          <div className={styles.headerCopy}>
            <Breadcrumbs items={contentTrail(lang, page, 'articles', {url:article.url, name:article.title})}/>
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

  const [article, { page }] = await Promise.all([getArticle(articleUrl, lang), getDictionary(lang)])
  if (!article) notFound()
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
