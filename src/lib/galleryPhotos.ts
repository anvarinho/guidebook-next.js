import 'server-only';
import english from '@/translations/media/en.json';
import { articleImageAlt } from './articleImageAlt';
import getBlurredDataUrls from './getBlurredDataUrls';
import type { Locale } from './i18n.config';

type MediaText = Record<string, { alt?: string; caption?: string }>;
export type GalleryPhoto = { src: string; alt: string; caption?: string; blur: string };

export async function galleryPhotos(images: string[], lang: Locale): Promise<GalleryPhoto[]> {
  const defaults: MediaText = english;
  const localized: MediaText = lang === 'en' ? defaults : (await import(`../translations/media/${lang}.json`)).default;
  const placeholders = getBlurredDataUrls(images);
  return images.map((image, index) => {
    const path = image.replace(/^\/+/, '');
    const src = /^https?:\/\//i.test(image) ? image : `${process.env.NEXT_PUBLIC_URL || ''}/${path}`;
    const key = new URL(src, 'https://central-asia.live').pathname;
    const text = localized[key];
    const fallback = defaults[key];
    return {
      src,
      blur: placeholders[index],
      alt: text?.alt || articleImageAlt(key, lang, fallback?.alt || ''),
      caption: text?.caption || fallback?.caption,
    };
  });
}
