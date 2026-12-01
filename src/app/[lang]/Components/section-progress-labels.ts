import labels from '@/translations/ui/section-navigation.json';
import type { Locale } from '@/lib/i18n.config';

// Server-side on purpose: SectionProgress gets one language's strings as a prop.
export type SectionProgressCopy = { sections: string; goTo: string };

export const sectionProgressLabels = (lang: Locale): SectionProgressCopy =>
  (labels as Record<string, SectionProgressCopy>)[lang] ?? labels.en;
