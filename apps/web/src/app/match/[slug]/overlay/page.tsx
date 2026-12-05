import React from 'react';
import { notFound } from 'next/navigation';
import { getMatchById, getScoreSnapshot } from '../../../../lib/supabaseClient';
import BroadcastOverlayTicker from '../../../../components/BroadcastOverlayTicker';

export const dynamic = 'force-dynamic';

export default async function MatchBroadcastOverlayPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const match = await getMatchById(slug);
  if (!match) {
    notFound();
  }
  const snapshot = await getScoreSnapshot(match.id);

  return <BroadcastOverlayTicker match={match} snapshot={snapshot} />;
}
