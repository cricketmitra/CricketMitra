import TournamentsPage from '../page';

export default function LiveTournamentsPage() {
  return <TournamentsPage searchParams={Promise.resolve({ status: 'live' })} />;
}
