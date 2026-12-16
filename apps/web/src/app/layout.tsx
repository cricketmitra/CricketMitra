import type { Metadata, Viewport } from 'next';
import '../styles/globals.css';
import { LanguageProvider } from '../lib/languageContext';
import { BrandingProvider } from '../lib/brandingContext';
import { ThemeProvider } from '../lib/themeContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { PWAInstallPrompt } from '../components/PWAInstallPrompt';
import GlobalToastHost from '../components/GlobalToastHost';

export const viewport: Viewport = {
  themeColor: '#091E16',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'CricketMitra – Your Cricket, Your Community',
  description:
    'Grassroots cricket tournament discovery and live ball-by-ball scoring platform. Real scores, fixtures, and standings across grassroots and regional cricket tournaments.',
  manifest: '/manifest.json',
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
    'Grassroots cricket platform',
    'Live cricket scoring',
    'Tournament management',
    'Ball-by-ball scorecards',
    'Cricket fixtures and results',
  ],
  authors: [{ name: 'CricketMitra Team' }],
  metadataBase: new URL('https://cricketmitra.in'),
  openGraph: {
    title: 'CricketMitra – Your Cricket, Your Community',
    description: 'Grassroots cricket tournaments, verified live scorecards, and player rankings across all regions.',
    locale: 'en_IN',
    type: 'website',
  },
};

const themeBootScript = `(function(){try{var m=localStorage.getItem('cm_theme_mode');var t=(m==='light'||m==='dark')?m:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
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
