export default function TournamentsLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse">
      <div className="h-12 w-64 rounded-xl bg-slate-200" />
      <div className="h-24 rounded-2xl bg-slate-200" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-80 rounded-xl bg-slate-200 border border-slate-300" />
        ))}
      </div>
    </div>
  );
}
