import type { Metadata, Viewport } from 'next';
import '../styles/globals.css';
import { LanguageProvider } from '../lib/languageContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { PWAInstallPrompt } from '../components/PWAInstallPrompt';

export const viewport: Viewport = {
  themeColor: '#059669',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: 'CricketMitra – Your Cricket, Your Community',
  description:
    'Local cricket tournament discovery and management platform. Live scores, fixtures, and rankings across Sarotiya, Mahagama, Godda (Jharkhand) and neighbouring regions.',
  manifest: '/manifest.json',
  keywords: [
    'CricketMitra',
    'Local cricket Godda',
    'Sarotiya cricket tournament',
    'Mahagama cricket',
    'Jharkhand cricket',
    'Bihar cricket',
    'Live cricket scoring',
  ],
  authors: [{ name: 'CricketMitra Team' }],
  metadataBase: new URL('https://cricketmitra.in'),
  openGraph: {
    title: 'CricketMitra – Your Cricket, Your Community',
    description: 'Local cricket tournaments, live scores, and rankings in Sarotiya, Mahagama, Godda (Jharkhand).',
    locale: 'en_IN',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-[#F4F7F5] text-[#17221D] flex flex-col min-h-screen">
        <LanguageProvider>
          <Navbar />
          <main className="flex-grow">{children}</main>
          <Footer />
          <PWAInstallPrompt />
        </LanguageProvider>
      </body>
    </html>
  );
}
