'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { getCurrentSession, UserSession } from '../lib/authService';

export default function TournamentsHeaderHostButton() {
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    setSession(getCurrentSession());
  }, []);

  // Scorers and Players should not see Host Tournament button
  if (session && session.role !== 'organizer' && session.role !== 'admin') {
    return null;
  }

  const targetUrl = session ? '/dashboard/tournaments/new' : '/login?role=organizer';

  return (
    <Link
      href={targetUrl}
      className="inline-flex items-center gap-2 bg-[#16A36A] hover:bg-emerald-600 text-white font-bold px-4 py-2.5 rounded-xl text-xs sm:text-sm shadow transition-colors self-start sm:self-auto"
    >
      <PlusCircle size={16} />
      <span>Host a Tournament</span>
    </Link>
  );
}
