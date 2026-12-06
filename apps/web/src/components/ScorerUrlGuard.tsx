'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { getCurrentSession, UserSession } from '../lib/authService';

interface ScorerUrlGuardProps {
  tournamentName: string;
  children: React.ReactNode;
}

export default function ScorerUrlGuard({ tournamentName, children }: ScorerUrlGuardProps) {
  const [checked, setChecked] = useState(false);
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    setSession(getCurrentSession());
    setChecked(true);
  }, []);

  if (!checked) return null;

  const isScorerOrAdmin = session?.role === 'admin' || session?.role === 'scorer';
  if (!session || !isScorerOrAdmin) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-4 shadow-sm">
        <ShieldAlert className="mx-auto text-red-600" size={36} />
        <h2 className="text-xl font-black text-[#102D24]">Official Scorer Sign-In Required</h2>
        <p className="text-xs text-slate-600">
          Only an authorized Official Scorer for this tournament or Platform Admin can operate the scoring console.
        </p>
        <Link
          href="/login"
          className="inline-block bg-[#16A36A] text-white text-xs font-black px-5 py-2.5 rounded-xl"
        >
          Sign In as Official Scorer
        </Link>
      </div>
    );
  }

  const assigned = (session.tournamentName || '').trim().toLowerCase();
  const target = (tournamentName || '').trim().toLowerCase();
  const isUnrestricted = !assigned || assigned === 'all tournaments' || assigned === 'cricketmitra';

  if (
    session.role === 'scorer' &&
    !isUnrestricted &&
    target &&
    !target.includes(assigned) &&
    !assigned.includes(target)
  ) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-3xl p-8 border border-red-200 text-center space-y-4 shadow-sm">
        <ShieldAlert className="mx-auto text-red-600" size={36} />
        <h2 className="text-xl font-black text-red-700">Tournament Access Restricted</h2>
        <p className="text-xs text-slate-600">
          Your Scorer ID is assigned to <strong>{session.tournamentName}</strong>. You cannot score matches belonging to <strong>{tournamentName}</strong>.
        </p>
        <Link
          href="/dashboard/scorer"
          className="inline-block bg-[#102D24] text-white text-xs font-black px-5 py-2.5 rounded-xl"
        >
          Back to My Assigned Matches
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
