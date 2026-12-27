export default function Loading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Branded Animated Live Loading Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#102D24] border border-emerald-800/80 p-6 sm:p-8 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full border-[3px] border-[#F4B942] border-t-transparent animate-spin shrink-0" />
          <div className="space-y-1.5 flex-1">
            <div className="h-5 w-44 rounded-lg bg-emerald-800/80 animate-pulse" />
            <div className="h-3 w-64 max-w-full rounded-md bg-emerald-900/90 animate-pulse" />
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-700 text-[11px] font-black text-[#F4B942] tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-[#16A36A] animate-ping" />
            Loading Live Data
          </span>
        </div>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-emerald-950/70 border border-emerald-800/60 animate-pulse" />
          ))}
        </div>
      </div>

      {/* Match / Tournament Card Skeletons */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-3xl bg-white border border-slate-200 p-5 space-y-4 shadow-sm animate-pulse">
            <div className="flex items-center justify-between">
              <div className="h-5 w-24 rounded-full bg-emerald-100" />
              <div className="h-4 w-16 rounded-full bg-slate-200" />
            </div>
            <div className="space-y-2.5">
              <div className="h-6 w-3/4 rounded-lg bg-slate-200" />
              <div className="h-4 w-1/2 rounded-md bg-slate-100" />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <div className="h-10 rounded-xl bg-emerald-50" />
              <div className="h-10 rounded-xl bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
