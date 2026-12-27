import languageLabels from '@/translations/ui/app-lang-Components-Flags-tsx-copy.json';
import additionalLabels from '@/translations/ui/app-lang-places-placeUrl-components-PlaceGallery-tsx-labels.json';
import type { Locale } from '@/lib/i18n.config';

// Server-side on purpose: PlaceGallery gets one language's strings as a prop.
// [gallery, previous photo, next photo, photo, close]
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

const closeLabels: Record<string, string> = {
  en: 'Close', it: 'Chiudi', fr: 'Fermer', de: 'Schließen', es: 'Cerrar',
  jp: '閉じる', kr: '닫기', ae: 'إغلاق', cn: '关闭', ru: 'Закрыть',
};

export function placeGalleryLabels(lang: Locale): PlaceGalleryCopy {
  const close = lang in languageLabels ? languageLabels[lang as keyof typeof languageLabels].close : closeLabels[lang];
  return [...(labels[lang] ?? labels.en), close];
}
