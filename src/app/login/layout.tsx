import './globals.css'

export const metadata = {
  robots: { index: false, follow: false },
  title: 'Traveler account | GuideBook',
  description: 'Sign in or register to review tours.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
