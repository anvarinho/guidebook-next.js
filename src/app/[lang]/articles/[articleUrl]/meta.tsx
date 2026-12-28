import { breadcrumbList, contentTrail, type Labels } from '@/lib/breadcrumbs';
import { website, articleExtras, person, organization } from '@/lib/structuredData';
import { Locale } from "@/lib/i18n.config";
import { absoluteSiteUrl, metaDescription, safeJsonLd } from "@/lib/seo";

interface Props {
  article: Article;
  lang: Locale;
  page: Labels & { langCode: string };
}

export default function Meta({ lang, article, page }: Props) {
  const url = absoluteSiteUrl(`${lang}/articles/${encodeURIComponent(article.url)}`);
  const description = metaDescription(article.subtitle.trim() || article.paragraphs[0]?.text);
  const publishedDate = new Date(article.createdAt);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        url,
        headline: article.title,
        name: article.title,
        description,
        ...articleExtras(article, lang),
        ...(Number.isNaN(publishedDate.getTime()) ? {} : { datePublished: publishedDate.toISOString() }),
        inLanguage: page.langCode,
        author: article.url === 'what-is-kyrgyzstan-known-for' ? undefined : person,
        publisher: organization,
        mainEntityOfPage: { "@id": `${url}#webpage` },
      },
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: article.title,
        description,
        inLanguage: page.langCode,
        isPartOf: website,
        mainEntity: { "@id": `${url}#article` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      breadcrumbList(contentTrail(lang, page, 'articles', {url:article.url, name:article.title})),
    ],
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }} />;
}
