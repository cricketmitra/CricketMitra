'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { HostWhatsAppManager } from '../../../components/HostWhatsAppManager';
import { getCurrentSession, UserSession } from '../../../lib/authService';

export default function WhatsAppConnectionPage() {
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    const sess = getCurrentSession();
    if (sess) {
      setSession(sess);
    }
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#102D24] transition-colors"
      >
        <ArrowLeft size={16} />
        <span>Back to Organizer Dashboard</span>
      </Link>

      <HostWhatsAppManager
        tournamentName={session?.tournamentName || 'Sarotiya Premier League 2026'}
        hostName={session?.name || 'Tournament Host'}
        hostPhone={session?.phone || '+91 98765 43210'}
        organizerClub={session?.tournamentName || 'Sarotiya Youth Club'}
        slug="spl-2026"
      />
    </div>
  );
}
