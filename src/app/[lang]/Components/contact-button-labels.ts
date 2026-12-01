import reviewedLabels from '@/translations/ui/reviewed-labels.json';
import additionalContactMe from '@/translations/ui/app-lang-Components-ContactButton-tsx-contactMe.json';
import type { Locale } from '@/lib/i18n.config';

// Server-side on purpose: ContactButton gets one language's strings as a prop.
const contactMe: Record<string, string> = {
  ...additionalContactMe,
  en: "Any Questions?",
  es: "¿Alguna pregunta?",
  fr: "Des questions ?",
  de: "Noch Fragen?",
  it: "Domande?",
  ru: "Связаться?",
  kr: "질문이 있으신가요?",
  cn: "有问题吗？",
  jp: "質問はありますか？",
  ae: "هل لديك أي أسئلة؟",
};

export type ContactButtonCopy = { book: string; ask: string };

export const contactButtonLabels = (lang: Locale): ContactButtonCopy => ({
  book: (reviewedLabels as Record<string, { book: string }>)[lang]?.book ?? reviewedLabels.en.book,
  ask: contactMe[lang] ?? contactMe.en,
});
