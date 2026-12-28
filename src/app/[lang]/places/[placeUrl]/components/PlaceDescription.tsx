import styles from '../page.module.css';
import { renderContentHtml } from '@/lib/contentHtml.server';

interface Props {
  text: string | Record<string, string>;
  highlights: string[];
  name: string;
  lang?: string;
  decorate?:(html:string)=>string;
}

export default function PlaceDescription({ text, decorate, highlights = [], lang = 'en' }: Props) {
  const content = typeof text === 'string' ? text : text[lang] || text.en || Object.values(text)[0] || '';
  return <div className={styles.container} data-motion-children dangerouslySetInnerHTML={{ __html: renderContentHtml(content, { lang, decorate, highlights, classes: styles }) }} />;
}