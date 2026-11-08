import TournamentsPage from '../page';

export default function CompletedTournamentsPage() {
  return <TournamentsPage searchParams={Promise.resolve({ status: 'completed' })} />;
}
