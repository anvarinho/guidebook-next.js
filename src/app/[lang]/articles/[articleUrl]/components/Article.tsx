import { directory } from '@/lib/directory';
import { contextualLinks } from '@/lib/destinations';
import { sectionProgressLabels } from '../../../Components/section-progress-labels';
import { cleanSeoText } from '@/lib/seo';
import { articleImageAlt } from '@/lib/articleImageAlt';
import getBase64 from '@/lib/getLocalBase64';
import { imagePlaceholder } from '@/lib/imagePlaceholder';
import ArrowIcon from '@/components/ArrowIcon';
import styles from '../page.module.css'
import { Locale } from "@/lib/i18n.config";
import Paragraph from './Paragraph'
import { getDictionary } from '@/lib/dictionary'

import Image from "next/image";
import { ViewTransition } from "react";

type Props = {
  article: Article,
  lang: Locale,
}

export default async function Article({ article, lang }: Props) {
  const baseUrl = `${process.env.NEXT_PUBLIC_URL}/`;
  const createdAtDate = new Date(article.createdAt);
  const dayOfMonth = createdAtDate.toLocaleString();
  const [{page},destinations] = await Promise.all([getDictionary(lang),directory(lang).catch(()=>[])]);
  const decorate=contextualLinks(destinations,lang,article.paragraphs.flatMap(p=>p.link?.startsWith('places/')?[p.link.slice(7)]:[]));
  const words=cleanSeoText(article.paragraphs.map(p=>p.text).join(' ')).split(/\s+/).length;
  const readingTime=new Intl.NumberFormat(page.langCode,{style:'unit',unit:'minute',unitDisplay:'short'}).format(Math.max(1,Math.ceil(words/210)));
  const headings=article.paragraphs.map((p,i)=>({name:p.title,index:i+1})).filter(p=>p.name.trim());
  return (
    <article className={styles.article}>
        {article.image && (
          <div className={styles.heroImage} data-motion="leave">
              <ViewTransition name={`article-${article.url}`} share="morph" default="none">
              <picture className={styles.image} style={article.url === 'what-is-kyrgyzstan-known-for' ? { aspectRatio: '1600 / 900' } : undefined}>
                <Image
                {...imagePlaceholder(getBase64(article.image))}
                src={baseUrl + article.image} 
                alt={articleImageAlt(article.image, lang, article.title)}
                sizes={article.url === 'what-is-kyrgyzstan-known-for' ? "(max-width: 700px) calc(100vw - 32px), (max-width: 991px) calc(100vw - 48px), (max-width: 1280px) calc(100vw - 80px), 1200px" : "(min-width: 800px) 546px, (min-width: 760px) calc(-795vw + 6752px), (min-width: 620px) 526px, calc(92vw - 26px)"}
                // sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                fill 
                preload
                />
              </picture>
              </ViewTransition>
          </div>
        )}
        <div className={styles.articleLayout} data-motion="takeover">
          <div className={styles.body}>
            {article.paragraphs.map((paragraph, index) => (
              <Paragraph index={index} decorate={decorate} key={index} paragraph={paragraph} lang={lang} priority={index === 0 && !article.image}/>
            ))}
          </div>
          <aside className={styles.aside}>
            <div className={styles.asideInner}>
              <p className={styles.asideLabel}>{page.articles.name}</p>
              <p className={styles.asideText}>{article.title}</p>
              {headings.length>1 && <details className={styles.contents}>
                <summary>{sectionProgressLabels(lang).sections} · {readingTime}</summary>
                {headings.map(h=><a key={h.index} href={'#paragraph-'+h.index}>{h.name}</a>)}
              </details>}
              <a href="#article-end" className={styles.asideLink}><ArrowIcon direction="down"/> <span>{page.info.seen}{article.viewCount}</span></a>
            </div>
          </aside>
        </div>
        <div id="article-end" className={styles.info} data-motion="rise">
          <time dateTime={article.createdAt.toLocaleString()}>{page.info.created}{dayOfMonth}</time>
          <span>{page.info.seen}{new Intl.NumberFormat(page.langCode).format(article.viewCount)}</span>
        </div>
      </article>
  )
}
