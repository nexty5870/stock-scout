/**
 * Institutional Accumulation Signal Detector
 *
 * Analyzes FMP institutional holder data to detect accumulation patterns.
 * New positions and increased holdings are weighted higher.
 */

import { FMPClient } from '../../lib/fmp-client.js';
import type { InstitutionalHolder } from './types.js';

export interface Signal {
  type: string;
  strength: number;
  description: string;
  date: string;
}

const fmpClient = new FMPClient();

/**
 * Group holders by name, returning a map of holder -> entries sorted by date descending.
 */
function groupByHolder(holders: InstitutionalHolder[]): Map<string, InstitutionalHolder[]> {
  const map = new Map<string, InstitutionalHolder[]>();
  for (const h of holders) {
    const entries = map.get(h.holder) || [];
    entries.push(h);
    map.set(h.holder, entries);
  }
  // Sort each group by date descending
  for (const entries of map.values()) {
    entries.sort((a, b) => new Date(b.dateReported).getTime() - new Date(a.dateReported).getTime());
  }
  return map;
}

export async function detectInstitutionalAccumulation(
  symbol: string,
): Promise<Signal | null> {
  const raw = (await fmpClient.getInstitutionalHolders(symbol)) as InstitutionalHolder[];

  if (!raw || raw.length === 0) return null;

  const grouped = groupByHolder(raw);

  let newPositions = 0;
  let increasedPositions = 0;
  let accumulatingInstitutions = 0;
  let latestDate = '';

  for (const [, entries] of grouped) {
    if (entries.length === 1) {
      // Only one quarter of data — this is a new position
      newPositions++;
      accumulatingInstitutions++;
    } else {
      const current = entries[0];
      const previous = entries[1];
      if (previous.shares > 0) {
        const changePercent = ((current.shares - previous.shares) / previous.shares) * 100;
        if (changePercent > 10) {
          increasedPositions++;
          accumulatingInstitutions++;
        }
      } else if (current.shares > 0) {
        // Previous was 0, now has shares — effectively new
        newPositions++;
        accumulatingInstitutions++;
      }
    }

    const entryDate = entries[0].dateReported;
    if (!latestDate || entryDate > latestDate) {
      latestDate = entryDate;
    }
  }

  if (newPositions === 0 && increasedPositions === 0) return null;

  let strength = 20; // base for any institutional activity
  if (newPositions > 0) strength += 30;
  if (increasedPositions > 0) strength += 25;
  if (accumulatingInstitutions >= 3) strength += 25;
  strength = Math.min(strength, 100);

  const parts: string[] = [];
  if (newPositions > 0) parts.push(`${newPositions} new institutional position(s)`);
  if (increasedPositions > 0) parts.push(`${increasedPositions} holder(s) increased >10%`);
  if (accumulatingInstitutions >= 3) parts.push(`${accumulatingInstitutions} institutions accumulating`);

  return {
    type: 'institutional',
    strength,
    description: parts.join('; '),
    date: latestDate,
  };
}
