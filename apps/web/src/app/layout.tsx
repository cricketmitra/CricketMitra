import type { Metadata, Viewport } from 'next';
import '../styles/globals.css';
import { LanguageProvider } from '../lib/languageContext';
import { BrandingProvider } from '../lib/brandingContext';
import { ThemeProvider } from '../lib/themeContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { PWAInstallPrompt } from '../components/PWAInstallPrompt';
import GlobalToastHost from '../components/GlobalToastHost';
import { getSiteUrl } from '../lib/siteConfig';

export const viewport: Viewport = {
  themeColor: '#091E16',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: {
    default: 'CricketMitra – Live Cricket Scoring, Tournaments & Scorecards',
    template: '%s | CricketMitra',
  },
  description:
    'CricketMitra is India’s grassroots cricket tournament & live ball-by-ball scoring platform. Track live cricket scores, points tables, fixtures, results, teams, and YouTube live streams across local & tennis ball tournaments.',
  manifest: '/manifest.json',
  category: 'sports',
  applicationName: 'CricketMitra',
  alternates: {
    canonical: siteUrl,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'CricketMitra',
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  keywords: [
    'CricketMitra',
    'cricketmitra.in',
    'Live cricket scoring',
    'Local cricket tournament',
    'Tennis ball cricket tournament',
    'Ball by ball cricket scorecard',
    'Grassroots cricket platform India',
    'Cricket tournament management',
    'Cricket points table',
    'Cricket fixtures and results',
    'YouTube live cricket streaming',
    'Jharkhand cricket tournament',
    'Godda cricket tournament',
    'Cricket scoring app',
  ],
  authors: [{ name: 'CricketMitra Team' }],
  creator: 'Muzaffar Iqbal Ishaati',
  publisher: 'CricketMitra',
  metadataBase: new URL(siteUrl),
  openGraph: {
    title: 'CricketMitra – Live Cricket Scoring, Tournaments & Scorecards',
    description:
      'Live ball-by-ball cricket scores, tournament points tables, match results, teams, and live streaming on CricketMitra.',
    url: siteUrl,
    siteName: 'CricketMitra',
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: '/apple-touch-icon.png',
        width: 180,
        height: 180,
        alt: 'CricketMitra – Live Cricket Scoring Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CricketMitra – Live Cricket Scoring, Tournaments & Scorecards',
    description:
      'Follow live ball-by-ball cricket scores, tournament points tables, fixtures, and results across India.',
    images: ['/apple-touch-icon.png'],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'CricketMitra',
      url: siteUrl,
      logo: `${siteUrl}/apple-touch-icon.png`,
      description:
        'Grassroots cricket tournament discovery, live ball-by-ball scoring, points tables, and YouTube live streaming platform.',
    },
    {
      '@type': 'WebSite',
      name: 'CricketMitra',
      url: siteUrl,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${siteUrl}/players?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-IN" className="h-full" data-theme="light" style={{ colorScheme: 'light' }}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="bg-[var(--background)] text-[var(--text-primary)] flex flex-col min-h-screen overflow-x-hidden">
        <BrandingProvider>
          <ThemeProvider>
            <LanguageProvider>
              <Navbar />
              <main className="flex-grow pb-20 lg:pb-0">{children}</main>
              <Footer />
              <PWAInstallPrompt />
              <GlobalToastHost />
            </LanguageProvider>
          </ThemeProvider>
        </BrandingProvider>
      </body>
    </html>
  );
}
