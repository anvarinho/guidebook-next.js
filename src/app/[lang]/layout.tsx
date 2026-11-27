import { author, siteUrl } from "@/lib/seo";
import './globals.css'
import './Components/motion/motion.css'
import type { Metadata } from 'next'
import { Locale, i18n } from '@/lib/i18n.config'
import { localeMetadata } from '@/lib/localeMetadata'
import Footer from './Components/Footer'
import FooterVisibility from './Components/FooterVisibility'
// import Analytics from './Components/Analytics'
import FontPreloads from './Components/FontPreloads'
import LocaleFonts, { exo2Locales } from './Components/LocaleFonts'
import RealUserBeacon from './Components/RealUserBeacon'

import Navbar from './Components/Navbar'
import ContactButton from './Components/ContactButton'
import { contactButtonLabels } from './Components/contact-button-labels'
import LanguageShell from './Components/LanguageShell'
import Flags from './Components/Flags'
import commonCopy from '@/translations/ui/common.json'
import { flagAssets } from '@/lib/flagAssets'
import Meta from './metalayout';
import { getDictionary } from '@/lib/dictionary'
import { contactInfo } from '@/lib/contactInfo'
import ContactDialog from './contact/components/ContactDialog'
import { contactCopy } from './contact/content'

export async function generateStaticParams() {
  return i18n.locales.map(locale => ({ lang: locale }))
}

// Next 16.5: every public page must be produced as complete static output (ISR). The build fails
// if request-time rendering creeps in, and the first visit to a slug that was not prerendered
// waits for the full page instead of streaming a fallback shell, so missing slugs return a real
// 404 status, not a 200 that shows the not-found UI.
export const ensureStatic = 'navigation'

export default async function RootLayout(
  props: {
    children: React.ReactNode,
    params: Promise<{ lang: string }>
  }
) {
  const params = await props.params;

  const {
    children
  } = props;

  const lang = params.lang as Locale
  const { page } = await getDictionary(lang)
  const contact = contactInfo(page)
  return (
    <html lang={localeMetadata[lang].tag} dir={localeMetadata[lang].dir} data-scroll-behavior="smooth">
      <head>
        <FontPreloads lang={lang}/>
        <LocaleFonts lang={lang}/>
        <RealUserBeacon/>
        <Meta lang={lang}/>
      </head>

      <body className={exo2Locales.includes(lang) ? 'font-exo-2' : 'font-bai-jamjuree'}>
        {/* Google Analytics disabled (PageSpeed: unused JS). Re-enable:
        {process.env.GOOGLE_ANALYTICS_ID && <Analytics id={process.env.GOOGLE_ANALYTICS_ID}/>} */}
        <LanguageShell
          loadingLabel={page.loading}
          navbar={<Navbar lang={lang}/>}
          footer={<FooterVisibility><Footer lang={lang}/></FooterVisibility>}
          controls={<><ContactButton copy={contactButtonLabels(lang)}/><Flags lang={lang} flag={flagAssets[lang]} label={commonCopy[lang].languageMenu} nativeName={localeMetadata[lang].nativeName}/></>}
        >
          {children}
        </LanguageShell>
        <ContactDialog lang={lang} title={page.about.buttons.contact_us}
          phone={contact.phone} email={contact.email} address={contact.address} copy={contactCopy[lang]}/>
      </body>
    </html>
  )
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "GuideBook of Kyrgyzstan",
    template: `%s | GuideBook of Kyrgyzstan`
  },
  authors: [author],
  creator: author.url,
  applicationName: "GuideBook of Kyrgyzstan",
  description: 'Discover the unexplored beauty of Kyrgyzstan with our comprehensive Guidebook, your passport to an enchanting land of natural wonders, vibrant culture, and timeless traditions. This meticulously crafted guide is your trusted companion for an unforgettable expedition through this Central Asian gem.',
  keywords: "Kyrgyzstan travel guide, Central Asia tourism, Bishkek city attractions, Issyk-Kul Lake, Tien Shan mountains, Silk Road history, Karakol trekking routes, Nomadic culture, Ala Archa National Park, Osh bazaar, Cultural festivals, Burana Tower, Kyrgyz cuisine, Son-Kul Lake, Sary-Chelek Nature Reserve, Historical sites, Petroglyphs, Kyrgyz yurts, Horseback riding tours, Pamir Highway, Arslanbob walnut forests, Kyrgyz handicrafts, Nomadic yurt stays, Song Kol horse trek, Sary-Mogol village, Tash Rabat caravanserai, Jyrgalan Valley, Sulaiman-Too Sacred Mountain, Kyrgyz art and music, Cultural etiquette in Kyrgyzstan",
  category: 'Travel',
  robots: { index: true, follow: true, 'max-image-preview': 'large' },
  openGraph: {
    siteName:"GuideBook of Kyrgyzstan",
    title: "Welcome to Kyrgyzstan! | GuideBook of Kyrgyzstan",
    description: 'Discover the unexplored beauty of Kyrgyzstan with our comprehensive Guidebook, your passport to an enchanting land of natural wonders, vibrant culture, and timeless traditions. This meticulously crafted guide is your trusted companion for an unforgettable expedition through this Central Asian gem.',
    url: `${siteUrl}/en/`,
    type: "website",
    locale: 'en_US',
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  appLinks: {
    ios: {
      url: "https://apps.apple.com/us/app/guidebook-kyrgyzstan/id1575382810",
      app_store_id: "id1575382810",
      app_name: "GuideBook of Kyrgyzstan"
    },
    android: {
      url: "https://play.google.com/store/apps/details?id=com.anvarinho.guidebook",
      package: "com.anvarinho.guidebook",
      app_name: "GuideBook of Kyrgyzstan"
    },
    web: {
      url: "https://central-asia.live",
      should_fallback: true,
    }
  },
  // Title, description and image come from each page (or the generated default card).
  twitter: { card: "summary_large_image" },
}
