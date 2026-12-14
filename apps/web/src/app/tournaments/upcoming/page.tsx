import TournamentsPage from '../page';

export const dynamic = 'force-dynamic';

export default function UpcomingTournamentsPage() {
  return <TournamentsPage searchParams={Promise.resolve({ status: 'published' })} />;
}
