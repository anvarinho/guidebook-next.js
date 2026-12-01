import additionalLabels from '@/translations/ui/app-lang-places-placeUrl-components-PlaceGallery-tsx-labels.json';
import type { Locale } from '@/lib/i18n.config';

// Server-side on purpose: PlaceGallery gets one language's strings as a prop.
// [gallery, previous photo, next photo, photo]
export type PlaceGalleryCopy = string[];

const labels: Record<string, PlaceGalleryCopy> = {
    ...additionalLabels,
  en: ['Photo gallery', 'Previous photo', 'Next photo', 'Photo'],
  ru: ['Фотогалерея', 'Предыдущее фото', 'Следующее фото', 'Фото'],
  ae: ['معرض الصور', 'الصورة السابقة', 'الصورة التالية', 'صورة'],
  fr: ['Galerie photo', 'Photo précédente', 'Photo suivante', 'Photo'],
  de: ['Fotogalerie', 'Vorheriges Foto', 'Nächstes Foto', 'Foto'],
  it: ['Galleria fotografica', 'Foto precedente', 'Foto successiva', 'Foto'],
  es: ['Galería de fotos', 'Foto anterior', 'Foto siguiente', 'Foto'],
  jp: ['フォトギャラリー', '前の写真', '次の写真', '写真'],
  kr: ['사진 갤러리', '이전 사진', '다음 사진', '사진'],
  cn: ['照片图库', '上一张照片', '下一张照片', '照片'],
};

export const placeGalleryLabels = (lang: Locale): PlaceGalleryCopy => labels[lang] ?? labels.en;
