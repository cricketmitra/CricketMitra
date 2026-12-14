import TournamentsPage from '../page';

export const dynamic = 'force-dynamic';

export default function LiveTournamentsPage() {
  return <TournamentsPage searchParams={Promise.resolve({ status: 'live' })} />;
}
