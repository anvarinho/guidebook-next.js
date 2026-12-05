import { notFound } from 'next/navigation'

// Cache Components: with a known param the layout's pathname hooks resolve while
// prerendering. Every other unknown path renders the same not-found UI on demand.
export async function generateStaticParams() {
  return [{ notFound: ['404'] }]
}

export default function UnknownPage() {
  notFound()
}
