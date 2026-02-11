// Institutional holders signal detector
// Analyzes FMP institutional holder data and produces signals with strength 0-100

import type { Signal } from '../types.js';

/** Shape of FMP institutional holder response items */
export interface InstitutionalHolder {
  holder: string;
  shares: number;
  dateReported: string;
  change: number; // change in shares since last report
  changePercentage?: number;
  value?: number; // total position value in USD
}

// Well-known institutions that carry extra signal weight
const NOTABLE_INSTITUTIONS = new Set([
  'berkshire hathaway',
  'blackrock',
  'vanguard',
  'fidelity',
  'state street',
  't. rowe price',
  'capital group',
  'wellington',
  'jp morgan',
  'jpmorgan',
  'goldman sachs',
  'morgan stanley',
  'ark invest',
  'renaissance technologies',
  'bridgewater',
  'citadel',
  'two sigma',
  'dragoneer',
  'tiger global',
  'coatue',
]);

function isNotableInstitution(name: string): boolean {
  const lower = name.toLowerCase();
  for (const notable of NOTABLE_INSTITUTIONS) {
    if (lower.includes(notable)) return true;
  }
  return false;
}

interface HolderAggregation {
  totalHolders: number;
  newPositions: number; // holders with change equal to their total shares (brand new)
  increasedPositions: number; // holders that increased
  decreasedPositions: number; // holders that decreased
  notableIncreasers: string[];
  totalChangeShares: number; // net share change across all holders
  latestDate: string;
}

function aggregateHolders(holders: InstitutionalHolder[]): HolderAggregation {
  const agg: HolderAggregation = {
    totalHolders: holders.length,
    newPositions: 0,
    increasedPositions: 0,
    decreasedPositions: 0,
    notableIncreasers: [],
    totalChangeShares: 0,
    latestDate: '',
  };

  for (const h of holders) {
    if (h.dateReported > agg.latestDate) agg.latestDate = h.dateReported;

    agg.totalChangeShares += h.change;

    if (h.change > 0) {
      agg.increasedPositions++;

      // New position: change equals total shares (they just started holding)
      if (h.change === h.shares && h.shares > 0) {
        agg.newPositions++;
      }

      if (isNotableInstitution(h.holder)) {
        agg.notableIncreasers.push(h.holder);
      }
    } else if (h.change < 0) {
      agg.decreasedPositions++;
    }
  }

  return agg;
}

/**
 * Analyze institutional holder data and return signals.
 * Returns empty array when no significant institutional activity is detected.
 */
export function detectInstitutionalSignals(holders: InstitutionalHolder[]): Signal[] {
  if (!holders || holders.length === 0) return [];

  // Filter to holders with meaningful data
  const valid = holders.filter((h) => h.holder && h.shares > 0);
  if (valid.length === 0) return [];

  const agg = aggregateHolders(valid);

  // No increases at all = no signal
  if (agg.increasedPositions === 0 && agg.newPositions === 0) return [];

  let strength = 0;

  // 1. New positions (up to 35 points)
  // 1 new = 10pts, 2 = 20pts, 3 = 28pts, 4+ = 35pts
  if (agg.newPositions >= 4) {
    strength += 35;
  } else if (agg.newPositions >= 3) {
    strength += 28;
  } else if (agg.newPositions >= 2) {
    strength += 20;
  } else if (agg.newPositions >= 1) {
    strength += 10;
  }

  // 2. Increased holdings ratio (up to 35 points)
  // What fraction of holders increased vs decreased?
  const activeHolders = agg.increasedPositions + agg.decreasedPositions;
  if (activeHolders > 0) {
    const increaseRatio = agg.increasedPositions / activeHolders;
    // ratio of 0.5 = neutral (0pts), 1.0 = all increasing (35pts)
    strength += Math.max(0, (increaseRatio - 0.5) * 2) * 35;
  }

  // 3. Notable institutions increasing (up to 30 points)
  // 1 notable = 12pts, 2 = 22pts, 3+ = 30pts
  const notableCount = agg.notableIncreasers.length;
  if (notableCount >= 3) {
    strength += 30;
  } else if (notableCount >= 2) {
    strength += 22;
  } else if (notableCount >= 1) {
    strength += 12;
  }

  // Clamp to 0-100
  strength = Math.round(Math.min(100, Math.max(0, strength)));

  // If strength is too low, no meaningful signal
  if (strength < 10) return [];

  // Build description
  const parts: string[] = [];
  if (agg.newPositions > 0) {
    parts.push(`${agg.newPositions} new institutional position(s)`);
  }
  parts.push(`${agg.increasedPositions} of ${agg.totalHolders} institutions increased holdings`);
  if (agg.notableIncreasers.length > 0) {
    parts.push(`notable: ${agg.notableIncreasers.join(', ')}`);
  }

  return [
    {
      type: 'institutional',
      strength,
      title: 'Institutional Accumulation',
      description: parts.join('. '),
      detectedAt: agg.latestDate || new Date().toISOString().split('T')[0],
      metadata: {
        totalHolders: agg.totalHolders,
        newPositions: agg.newPositions,
        increasedPositions: agg.increasedPositions,
        decreasedPositions: agg.decreasedPositions,
        notableIncreasers: agg.notableIncreasers,
        netChangeShares: agg.totalChangeShares,
      },
    },
  ];
}
