import TournamentsPage from '../page';

export default function UpcomingTournamentsPage() {
  return <TournamentsPage searchParams={Promise.resolve({ status: 'published' })} />;
}
