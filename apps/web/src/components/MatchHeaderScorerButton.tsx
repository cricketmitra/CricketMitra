'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { PenTool } from 'lucide-react';
import { getCurrentSession } from '../lib/authService';

interface MatchHeaderScorerButtonProps {
  matchId: string;
}

export default function MatchHeaderScorerButton({ matchId }: MatchHeaderScorerButtonProps) {
  const [canScore, setCanScore] = useState(false);

  useEffect(() => {
    const session = getCurrentSession();
    if (session && (session.role === 'scorer' || session.role === 'admin')) {
      setCanScore(true);
    }
  }, []);

  // For public visitors or other non-scorer roles, do NOT show Scorer Console
  if (!canScore) {
    return null;
  }

  return (
    <Link
      href={`/scorer/${matchId}`}
      className="bg-[#F4B942] hover:bg-amber-400 text-[#102D24] font-black text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow transition-all"
      title="Official Designated Ground Scorer Console"
    >
      <PenTool size={14} />
      <span>Scorer Console</span>
    </Link>
  );
}
