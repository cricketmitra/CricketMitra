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

  const override = (tournament.prize_details as Record<string, unknown> | undefined)?.allow_team_entry;
  const st = String(tournament.status || '').toLowerCase();
  const entriesOpen =
    !['completed', 'cancelled', 'suspended', 'draft'].includes(st) &&
    (override === true || (override !== false && st === 'registration_open'));

  if (!entriesOpen) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 space-y-4">
          <div className="inline-flex items-center px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-black uppercase">
            Entries Closed
          </div>
          <h1 className="text-2xl font-black text-[#102D24]">{tournament.name}</h1>
          <p className="text-sm text-slate-600">
            Is tournament mein team entry abhi band hai (tournament {String(tournament.status || 'ongoing').replace(/_/g, ' ')} hai).
            Agar organizer entry dobara chalu karenge to yeh form automatic open ho jayega.
          </p>
          <a
            href={`/tournament/${tournament.slug}`}
            className="inline-flex items-center justify-center bg-[#102D24] hover:bg-emerald-900 text-white font-black px-5 py-3 rounded-xl text-xs"
          >
            ← Back to Tournament
          </a>
        </div>
      </div>
    );
  }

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
