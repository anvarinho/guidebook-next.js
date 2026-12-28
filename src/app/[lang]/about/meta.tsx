import { siteUrl } from '@/lib/seo';
import { organization } from '@/lib/structuredData';

export const agency = {
  '@type': 'TravelAgency',
  ...organization,
  name: 'GuideBook of Kyrgyzstan',
  url: siteUrl,
  logo: `${siteUrl}/favicon.ico`,
  image: [`${siteUrl}/bozuy.jpg`, `${siteUrl}/bozteri.jpg`],
  telephone: process.env.NEXT_PUBLIC_PHONE_NUMBER,
  priceRange: '$$$',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Razzakov, 49',
    addressLocality: 'Bishkek',
    addressRegion: 'Chuy Region',
    postalCode: '720028',
    addressCountry: 'KG',
  },
  geo: { '@type': 'GeoCoordinates', latitude: 42.8746, longitude: 74.5698 },
  areaServed: { '@type': 'Country', name: 'Kyrgyzstan' },
  sameAs: [
    'https://apps.apple.com/us/app/guidebook-kyrgyzstan/id1575382810',
    'https://play.google.com/store/apps/details?id=com.anvarinho.guidebook',
  ],
};
