import TournamentsPage from '../page';

export const dynamic = 'force-dynamic';

export default function CompletedTournamentsPage() {
  return <TournamentsPage searchParams={Promise.resolve({ status: 'completed' })} />;
}
