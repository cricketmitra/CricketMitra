import React from 'react';
import Link from 'next/link';
import { Shield, MapPin, Trophy, Phone, ArrowRight } from 'lucide-react';

export default function OrganizersPage() {
  const organizers = [
    {
      id: 'o1',
      slug: 'sarotiya-youth-cricket-club',
      name: 'Sarotiya Youth Cricket Club',
      locality: 'Sarotiya, Mahagama (814165)',
      tournamentsCount: 4,
      phone: '+91 98765 43210',
      verified: true,
      description: 'Successfully organizing grassroots cricket tournaments in Sarotiya for the past 6 seasons.',
    },
    {
      id: 'o2',
      slug: 'mahagama-sports-association',
      name: 'Mahagama Sports Association',
      locality: 'Mahagama Bazar, Godda',
      tournamentsCount: 2,
      phone: '+91 98765 43211',
      verified: true,
      description: 'Premier sports body promoting youth cricket talent across the Mahagama subdivision.',
    },
  ];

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
          Registered and verified cricket organizers across Godda, Mahagama, and Sarotiya.
        </p>
      </div>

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
                <span className="text-xs text-slate-400 font-semibold">
                  {org.tournamentsCount} Tournaments Hosted
                </span>
              </div>
              <h3 className="text-xl font-black text-[#102D24]">{org.name}</h3>
              <p className="text-xs text-slate-500 mt-1">{org.description}</p>
              <div className="flex items-center gap-2 text-xs text-slate-600 mt-3">
                <MapPin size={14} className="text-[#16A36A]" />
                <span>{org.locality}</span>
              </div>
            </div>

            <Link
              href="/tournaments"
              className="bg-[#102D24] hover:bg-[#16A36A] text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>View Hosted Tournaments</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
