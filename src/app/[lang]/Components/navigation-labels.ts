import additionalLabels from '@/translations/ui/app-lang-Components-Navigation-tsx-labels.json';
import type { Locale } from '@/lib/i18n.config';

// Server-side on purpose: the client Navigation gets one language's strings as a prop,
// so browsers no longer download every language's labels.
export type NavigationCopy = { open: string; close: string; navigation: string };

const labels: Record<Locale, NavigationCopy> = {
    ...additionalLabels as Record<Locale, NavigationCopy>,
  en: { open: 'Open menu', close: 'Close menu', navigation: 'Main navigation' },
  fr: { open: 'Ouvrir le menu', close: 'Fermer le menu', navigation: 'Navigation principale' },
  de: { open: 'Menü öffnen', close: 'Menü schließen', navigation: 'Hauptnavigation' },
  es: { open: 'Abrir menú', close: 'Cerrar menú', navigation: 'Navegación principal' },
  it: { open: 'Apri menu', close: 'Chiudi menu', navigation: 'Navigazione principale' },
  ru: { open: 'Открыть меню', close: 'Закрыть меню', navigation: 'Основная навигация' },
  ae: { open: 'فتح القائمة', close: 'إغلاق القائمة', navigation: 'التنقل الرئيسي' },
  cn: { open: '打开菜单', close: '关闭菜单', navigation: '主导航' },
  jp: { open: 'メニューを開く', close: 'メニューを閉じる', navigation: 'メインナビゲーション' },
  kr: { open: '메뉴 열기', close: '메뉴 닫기', navigation: '주 메뉴' },
}

export const navigationLabels = (lang: Locale): NavigationCopy => labels[lang] ?? labels.en;
