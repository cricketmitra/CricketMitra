import type { MetadataRoute } from 'next';
import { getTournaments, getAllMatches, getTeams, getPlayers } from '../lib/supabaseClient';
import { getSiteUrl } from '../lib/siteConfig';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { path: '', priority: 1.0, changeFrequency: 'hourly' as const },
    { path: '/live', priority: 0.95, changeFrequency: 'always' as const },
    { path: '/matches', priority: 0.9, changeFrequency: 'hourly' as const },
    { path: '/tournaments', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/tournaments/live', priority: 0.85, changeFrequency: 'hourly' as const },
    { path: '/tournaments/upcoming', priority: 0.85, changeFrequency: 'daily' as const },
    { path: '/tournaments/completed', priority: 0.8, changeFrequency: 'daily' as const },
    { path: '/points', priority: 0.9, changeFrequency: 'hourly' as const },
    { path: '/results', priority: 0.9, changeFrequency: 'hourly' as const },
    { path: '/teams', priority: 0.8, changeFrequency: 'daily' as const },
    { path: '/players', priority: 0.8, changeFrequency: 'daily' as const },
    { path: '/rankings', priority: 0.85, changeFrequency: 'daily' as const },
    { path: '/organizers', priority: 0.75, changeFrequency: 'weekly' as const },
    { path: '/download', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/about', priority: 0.6, changeFrequency: 'monthly' as const },
    { path: '/contact', priority: 0.6, changeFrequency: 'monthly' as const },
    { path: '/privacy-policy', priority: 0.3, changeFrequency: 'yearly' as const },
    { path: '/terms-and-conditions', priority: 0.3, changeFrequency: 'yearly' as const },
  ].map((route) => ({
    url: `${siteUrl}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const [tournaments, matches, teams, players] = await Promise.all([
    getTournaments().catch(() => []),
    getAllMatches().catch(() => []),
    getTeams().catch(() => []),
    getPlayers().catch(() => []),
  ]);

  const tournamentRoutes: MetadataRoute.Sitemap = tournaments
    .filter((t) => Boolean(t.slug))
    .map((t) => ({
      url: `${siteUrl}/tournament/${t.slug}`,
      lastModified: t.updated_at ? new Date(t.updated_at) : now,
      changeFrequency: 'hourly' as const,
      priority: 0.9,
    }));

  const matchRoutes: MetadataRoute.Sitemap = matches.map((m) => {
    const isActive =
      m.status === 'in_progress' ||
      m.status === 'innings_break' ||
      m.status === 'super_over' ||
      m.status === 'toss';
    return {
      url: `${siteUrl}/match/${m.id}`,
      lastModified: m.updated_at ? new Date(m.updated_at) : now,
      changeFrequency: isActive ? ('always' as const) : ('daily' as const),
      priority: isActive ? 0.95 : 0.8,
    };
  });

  const teamRoutes: MetadataRoute.Sitemap = teams
    .filter((team) => Boolean(team.slug))
    .map((team) => ({
      url: `${siteUrl}/team/${team.slug}`,
      lastModified: team.updated_at ? new Date(team.updated_at) : now,
      changeFrequency: 'daily' as const,
      priority: 0.75,
    }));

  const playerRoutes: MetadataRoute.Sitemap = players
    .filter((p) => Boolean(p.slug))
    .map((p) => ({
      url: `${siteUrl}/player/${p.slug}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : now,
      changeFrequency: 'daily' as const,
      priority: 0.7,
    }));

  return [...staticRoutes, ...tournamentRoutes, ...matchRoutes, ...teamRoutes, ...playerRoutes];
}
