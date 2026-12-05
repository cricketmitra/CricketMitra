import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeInningsChartSeries,
  computeRunDistribution,
  computeWagonWheelZones,
  generateBallCommentary,
  classifyPlayerArchetypes,
} from '../src/scoring/analyticsEngine';
import { calculatePlayerMVPPoints } from '../src/scoring/mvpCalculator';
import { extractYouTubeVideoId, getYouTubeEmbedUrl } from '../src/scoring/youtubeHelper';
import { computeUpdatedStandingRow } from '../src/scoring/cricketEngine';

describe('Analytics & MVP Engine', () => {
  it('computes Manhattan, Worm, and Run Rate series accurately', () => {
    const series = computeInningsChartSeries([8, 12, 4], [0, 1, 0], 45, 5);
    assert.equal(series.length, 3);
    assert.equal(series[0].cumulativeRuns, 8);
    assert.equal(series[1].cumulativeRuns, 20);
    assert.equal(series[1].wickets, 1);
    assert.equal(series[2].cumulativeRuns, 24);
    assert.equal(series[2].runRate, 8);
    assert.equal(series[2].requiredRunRate, 10.5);
  });

  it('computes run distribution and boundary percentages', () => {
    const dist = computeRunDistribution({
      dots: 10,
      ones: 8,
      twos: 2,
      threes: 0,
      fours: 3,
      sixes: 2,
      extras: 4,
    });
    assert.equal(dist.boundaryRuns, 24);
    assert.equal(dist.totalRuns, 40);
    assert.equal(dist.boundaryPercentage, 60);
    assert.equal(dist.dotBallPercentage, 40);
  });

  it('generates rich ball-by-ball commentary with shot zones', () => {
    const text = generateBallCommentary({
      overBall: '12.4',
      batterName: 'Aman Kumar',
      bowlerName: 'Rahul Ansari',
      runs: 6,
      shotZone: 'Deep Mid-Wicket',
    });
    assert.match(text, /12\.4 • SIX! Massive hit by Aman Kumar off Rahul Ansari towards Deep Mid-Wicket!/);
  });

  it('classifies CricHeroes-style player archetypes', () => {
    const badges = classifyPlayerArchetypes({
      isCaptain: true,
      strikeRate: 158,
      sixes: 22,
      wickets: 18,
      economy: 5.8,
    });
    const labels = badges.map((b) => b.label);
    assert.ok(labels.includes('Captain'));
    assert.ok(labels.includes('Destroyer'));
    assert.ok(labels.includes('Spearhead'));
    assert.ok(labels.includes('Economist'));
  });

  it('calculates MVP points breakdown', () => {
    const mvp = calculatePlayerMVPPoints({
      playerId: 'p1',
      playerName: 'Aman Kumar',
      teamId: 't1',
      teamName: 'Sarotiya Super Kings',
      batting: { runs: 54, balls: 32, fours: 5, sixes: 3, isOut: false },
      bowling: { overs: 3, maidens: 0, runsConceded: 15, wickets: 2, dotBalls: 8 },
      fielding: { catches: 1, runOuts: 0, stumpings: 0 },
    });
    assert.ok(mvp.totalPoints > 100);
    assert.ok(mvp.battingPoints > 0);
    assert.ok(mvp.bowlingPoints > 0);
    assert.ok(mvp.fieldingPoints > 0);
  });

  it('extracts YouTube Live video IDs from watch, live, and youtu.be URLs', () => {
    assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeVideoId('https://www.youtube.com/live/dQw4w9WgXcQ?feature=share'), 'dQw4w9WgXcQ');
    assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
    assert.equal(
      getYouTubeEmbedUrl('https://www.youtube.com/live/dQw4w9WgXcQ'),
      'https://www.youtube.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&playsinline=1'
    );
  });

  it('computes Wagon Wheel sectors across fielding zones', () => {
    const sectors = computeWagonWheelZones([
      { zone: 'Deep Mid-Wicket', runs: 6 },
      { zone: 'Deep Cover', runs: 4 },
    ]);
    assert.equal(sectors.length, 10);
    const midWicket = sectors.find((s) => s.zone === 'Deep Mid-Wicket');
    assert.equal(midWicket?.sixes, 1);
    assert.equal(midWicket?.percentage, 60);
  });

  it('updates tournament standings points and NRR after match completion', () => {
    const updated = computeUpdatedStandingRow(
      {
        team_id: 't1',
        team_name: 'Sarotiya Super Kings',
        team_short_name: 'SSK',
        team_logo_url: null,
        rank: 1,
        played: 1,
        won: 1,
        lost: 0,
        tied: 0,
        no_result: 0,
        points: 2,
        runs_scored: 160,
        overs_faced: 20,
        runs_conceded: 140,
        overs_bowled: 20,
        net_run_rate: 1.0,
      },
      {
        won: true,
        runsScored: 180,
        oversFacedDecimal: 20,
        runsConceded: 150,
        oversBowledDecimal: 20,
      }
    );
    assert.equal(updated.played, 2);
    assert.equal(updated.won, 2);
    assert.equal(updated.points, 4);
    assert.equal(updated.net_run_rate, 1.25);
  });
});
