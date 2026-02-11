// Revenue and earnings signal detector
// Analyzes quarterly income statements for revenue acceleration, improving margins, earnings growth

import type { Signal, IncomeStatementData } from '../types.js';

interface RevenueAnalysis {
  revenueGrowthRates: number[]; // QoQ growth rates, newest first
  isAccelerating: boolean; // growth rate increasing
  grossMarginTrend: number; // positive = improving
  operatingMarginTrend: number;
  netMarginTrend: number;
  latestRevenueGrowth: number;
  latestEpsGrowth: number;
  quartersAnalyzed: number;
  latestDate: string;
}

const MIN_QUARTERS = 3; // need at least 3 quarters to detect trends

function computeGrowthRate(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function computeTrend(values: number[]): number {
  // Simple trend: average of sequential differences
  // Positive = improving, negative = declining
  if (values.length < 2) return 0;
  let totalDiff = 0;
  for (let i = 0; i < values.length - 1; i++) {
    totalDiff += values[i] - values[i + 1]; // newest - older = positive if improving
  }
  return totalDiff / (values.length - 1);
}

function analyzeRevenue(statements: IncomeStatementData[]): RevenueAnalysis | null {
  if (!statements || statements.length < MIN_QUARTERS) return null;

  // Sort newest first
  const sorted = [...statements].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  // Compute QoQ revenue growth rates
  const revenueGrowthRates: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    revenueGrowthRates.push(
      computeGrowthRate(sorted[i].revenue, sorted[i + 1].revenue),
    );
  }

  // Revenue acceleration: recent growth > prior growth
  const isAccelerating =
    revenueGrowthRates.length >= 2 && revenueGrowthRates[0] > revenueGrowthRates[1];

  // Margin trends (using the ratio fields directly)
  const grossMargins = sorted.map((s) => s.grossProfitRatio);
  const operatingMargins = sorted.map((s) => s.operatingIncomeRatio);
  const netMargins = sorted.map((s) => s.netIncomeRatio);

  // EPS growth
  const latestEpsGrowth =
    sorted.length >= 2
      ? computeGrowthRate(sorted[0].epsdiluted, sorted[1].epsdiluted)
      : 0;

  return {
    revenueGrowthRates,
    isAccelerating,
    grossMarginTrend: computeTrend(grossMargins),
    operatingMarginTrend: computeTrend(operatingMargins),
    netMarginTrend: computeTrend(netMargins),
    latestRevenueGrowth: revenueGrowthRates[0] ?? 0,
    latestEpsGrowth,
    quartersAnalyzed: sorted.length,
    latestDate: sorted[0].date,
  };
}

function scoreRevenueAcceleration(analysis: RevenueAnalysis): number {
  // Up to 35 points for revenue acceleration
  let score = 0;

  if (analysis.isAccelerating) {
    score += 15;
    // Bonus for magnitude of acceleration
    const accelDelta = analysis.revenueGrowthRates[0] - analysis.revenueGrowthRates[1];
    score += Math.min(20, accelDelta * 2);
  }

  // Positive revenue growth itself is worth something
  if (analysis.latestRevenueGrowth > 0) {
    score += Math.min(10, analysis.latestRevenueGrowth / 2);
  }

  return Math.max(0, Math.min(35, score));
}

function scoreMargins(analysis: RevenueAnalysis): number {
  // Up to 35 points for improving margins
  let score = 0;

  // Gross margin improving: up to 15 pts
  if (analysis.grossMarginTrend > 0) {
    score += Math.min(15, analysis.grossMarginTrend * 100);
  }

  // Operating margin improving: up to 12 pts
  if (analysis.operatingMarginTrend > 0) {
    score += Math.min(12, analysis.operatingMarginTrend * 100);
  }

  // Net margin improving: up to 8 pts
  if (analysis.netMarginTrend > 0) {
    score += Math.min(8, analysis.netMarginTrend * 100);
  }

  return Math.max(0, Math.min(35, score));
}

function scoreEarnings(analysis: RevenueAnalysis): number {
  // Up to 30 points for earnings growth
  let score = 0;

  if (analysis.latestEpsGrowth > 0) {
    // Scale: 10% EPS growth = 10 pts, 30%+ = 30 pts
    score += Math.min(30, analysis.latestEpsGrowth);
  }

  return Math.max(0, Math.min(30, score));
}

/**
 * Detect revenue/earnings signals from quarterly income statements.
 * Returns Signal[] with type 'revenue' and strength 0-100.
 */
export function detectRevenueSignals(
  statements: IncomeStatementData[],
): Signal[] {
  const analysis = analyzeRevenue(statements);
  if (!analysis) return [];

  const accelScore = scoreRevenueAcceleration(analysis);
  const marginScore = scoreMargins(analysis);
  const earningsScore = scoreEarnings(analysis);
  const totalStrength = Math.min(100, Math.round(accelScore + marginScore + earningsScore));

  if (totalStrength < 10) return [];

  // Build description
  const parts: string[] = [];
  if (analysis.isAccelerating) {
    parts.push(`revenue accelerating (${analysis.latestRevenueGrowth.toFixed(1)}% QoQ growth)`);
  } else if (analysis.latestRevenueGrowth > 0) {
    parts.push(`revenue growing ${analysis.latestRevenueGrowth.toFixed(1)}% QoQ`);
  }
  if (analysis.grossMarginTrend > 0 || analysis.operatingMarginTrend > 0) {
    parts.push('margins improving');
  }
  if (analysis.latestEpsGrowth > 10) {
    parts.push(`EPS up ${analysis.latestEpsGrowth.toFixed(1)}%`);
  }

  const description = parts.length > 0
    ? parts.join(', ')
    : 'Positive revenue and earnings trends detected';

  return [
    {
      type: 'revenue',
      strength: totalStrength,
      title: 'Revenue & Earnings Signal',
      description: description.charAt(0).toUpperCase() + description.slice(1),
      detectedAt: analysis.latestDate,
      metadata: {
        latestRevenueGrowth: analysis.latestRevenueGrowth,
        latestEpsGrowth: analysis.latestEpsGrowth,
        isAccelerating: analysis.isAccelerating,
        grossMarginTrend: analysis.grossMarginTrend,
        operatingMarginTrend: analysis.operatingMarginTrend,
        quartersAnalyzed: analysis.quartersAnalyzed,
        accelScore,
        marginScore,
        earningsScore,
      },
    },
  ];
}
