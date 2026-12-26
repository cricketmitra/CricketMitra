import React from 'react';
import Link from 'next/link';
import { Shield, MapPin, Phone, ArrowRight } from 'lucide-react';
import { getTournaments } from '../../lib/supabaseClient';

export const revalidate = 0;

export const metadata = {
  title: 'Tournament Organizers',
  description:
    'Connect with verified local cricket tournament organizers hosting tennis ball and grassroots tournaments on CricketMitra.',
  alternates: { canonical: '/organizers' },
};

export default async function OrganizersPage() {
  const tournaments = await getTournaments().catch(() => []);
  const seen = new Set<string>();
  const organizers = tournaments
    .filter((t) => {
      const key = `${t.venue_name}-${t.contact_number}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((t) => ({
      id: t.id,
      slug: t.slug,
      name: `${t.name} Committee`,
      locality: t.venue_name,
      phone: t.contact_number || 'Organizer Desk',
      description: t.description,
    }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <div className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
          Community Directory
        </div>
        <h1 className="text-3xl font-black text-[#102D24] tracking-tight">
          Tournament Organizers
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Verified tournament hosts active on CricketMitra.
        </p>
      </div>

      {organizers.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-sm text-slate-500">
          No organizers listed yet. Host a tournament to appear in this directory!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {organizers.map((org) => (
            <div
              key={org.id}
              className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2.5 py-0.5 rounded-full">
                    ✓ Verified Organizer
                  </span>
                </div>
                <h3 className="text-xl font-black text-[#102D24]">{org.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{org.description}</p>
                <div className="flex items-center gap-2 text-xs text-slate-600 mt-3">
                  <MapPin size={14} className="text-[#16A36A]" />
                  <span>{org.locality}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-mono text-slate-600">
                  <Phone size={13} className="text-[#16A36A]" />
                  {org.phone}
                </span>
                <Link
                  href={`/tournament/${org.slug}`}
                  className="font-bold text-[#16A36A] hover:underline flex items-center gap-1"
                >
                  <span>View Tournament</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
