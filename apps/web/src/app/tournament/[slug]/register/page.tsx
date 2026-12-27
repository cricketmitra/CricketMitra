import { notFound } from 'next/navigation';
import { getTournamentBySlug } from '../../../../lib/supabaseClient';
import PublicTeamJoinClient from '../../../../components/PublicTeamJoinClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function TournamentTeamRegisterPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tournament = await getTournamentBySlug(slug);
  if (!tournament) notFound();

  return (
    <PublicTeamJoinClient
      tournamentId={tournament.id}
      tournamentName={tournament.name}
      tournamentSlug={tournament.slug}
      venueName={tournament.venue_name || 'Cricket Ground'}
      entryFee={Number(tournament.entry_fee || 0)}
      overs={Number(tournament.overs || 10)}
    />
  );
}
