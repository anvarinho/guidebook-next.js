import { galleryPhotos } from '@/lib/galleryPhotos';
import type { Locale } from '@/lib/i18n.config';
import PlaceGallery from '../../places/[placeUrl]/components/PlaceGallery';
import { placeGalleryLabels } from '../../places/[placeUrl]/components/place-gallery-labels';

export default async function TourGallery({ images, name, lang, priority = false, transitionName }: {
  images: string[]; name: string; lang: Locale; priority?: boolean; transitionName?: string;
}) {
  if (!images.length) return null;
  return <PlaceGallery photos={await galleryPhotos(images, lang)} name={name} copy={placeGalleryLabels(lang)} priority={priority} transitionName={transitionName}/>;
}
