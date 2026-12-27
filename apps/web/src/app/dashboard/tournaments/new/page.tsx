import PublicTournamentCreateClient from '../../../../components/PublicTournamentCreateClient';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Create Cricket Tournament – Host on CricketMitra',
  description:
    'Register or login as a CricketMitra organizer and submit your local or tennis ball cricket tournament for admin approval.',
  alternates: { canonical: '/dashboard/tournaments/new' },
};

export default function NewTournamentPage() {
  return <PublicTournamentCreateClient />;
}
