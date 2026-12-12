import type { MetadataRoute } from 'next';
import { getTournaments, getAllMatches } from '../lib/supabaseClient';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.live').replace(/\/+$/, '');
  const staticRoutes = [
    '',
    '/tournaments',
    '/matches',
    '/live',
    '/teams',
    '/players',
    '/rankings',
    '/organizers',
    '/download',
    '/about',
    '/contact',
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const [tournaments, matches] = await Promise.all([
    getTournaments().catch(() => []),
    getAllMatches().catch(() => []),
  ]);

  const tournamentRoutes = tournaments.map((t) => ({
    url: `${siteUrl}/tournament/${t.slug}`,
    lastModified: new Date(),
    changeFrequency: 'hourly' as const,
    priority: 0.9,
  }));

  const matchRoutes = matches.map((m) => ({
    url: `${siteUrl}/match/${m.id}`,
    lastModified: new Date(),
    changeFrequency: 'always' as const,
    priority: 0.9,
  }));

  return [...staticRoutes, ...tournamentRoutes, ...matchRoutes];
}
