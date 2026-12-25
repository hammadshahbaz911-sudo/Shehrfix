import {
  CATEGORY_META,
  DEFAULT_DUPLICATE_RADIUS_METERS,
  type DuplicateMatch,
  type Issue,
  type IssueCategory,
  type NearbyResolvedMatch,
} from '../types/issue';
import { formatDistance, haversineDistanceMeters } from './geo';
import { computeCivicTextOverlap } from './textSimilarity';

export interface DuplicateSearchInput {
  latitude: number;
  longitude: number;
  category: IssueCategory;
  radiusMeters?: number;
  textQuery?: string;
}

/**
 * Finds active (non-resolved) issues within the configured Haversine radius
 * that share the exact or compatible category, ranked by transparent composite
 * confidence (proximity 50 pts + category match 25 pts + bilingual text overlap 25 pts).
 *
 * Resolved issues are intentionally excluded from active duplicate merges so
 * genuine recurrences can be tracked separately via `findNearbyResolvedMatches`.
 */
export function findDuplicateMatches(
  issues: Issue[],
  input: DuplicateSearchInput,
): DuplicateMatch[] {
  const radius =
    typeof input.radiusMeters === 'number' && input.radiusMeters > 0
      ? input.radiusMeters
      : DEFAULT_DUPLICATE_RADIUS_METERS;

  const compatibleCategories = CATEGORY_META[input.category].compatibleWith;
  const queryText = (input.textQuery ?? '').trim();

  const matches: DuplicateMatch[] = [];

  for (const issue of issues) {
    if (issue.status === 'resolved') continue;
    if (!compatibleCategories.includes(issue.category)) continue;

    const distanceMeters = haversineDistanceMeters(
      input.latitude,
      input.longitude,
      issue.latitude,
      issue.longitude,
    );

    if (distanceMeters <= radius) {
      const compatibility = issue.category === input.category ? 'exact' : 'related';

      // Proximity factor: 50 pts at 0m, decaying smoothly to 10 pts at radius edge
      const proximityRatio = 1 - Math.min(1, distanceMeters / radius);
      const proximityPoints = 10 + proximityRatio * 40;

      // Category factor: 25 pts exact, 14 pts related
      const categoryPoints = compatibility === 'exact' ? 25 : 14;

      // Text similarity factor (optional English/Roman Urdu keyword overlap): up to 25 pts
      const issueText = `${issue.title} ${issue.description} ${issue.area}`;
      const overlap = queryText
        ? computeCivicTextOverlap(queryText, issueText)
        : { score: 0, sharedTerms: [] };
      const textPoints = queryText ? overlap.score * 25 : 0;

      // If no text query provided yet, scale max from 75 -> 100 proportionally
      const rawTotal = queryText
        ? proximityPoints + categoryPoints + textPoints
        : ((proximityPoints + categoryPoints) / 75) * 100;

      const confidenceScore = Math.max(15, Math.min(99, Math.round(rawTotal)));

      const reasonParts = [
        `${formatDistance(distanceMeters)} away`,
        compatibility === 'exact' ? 'same category' : 'related category',
      ];
      if (overlap.sharedTerms.length > 0) {
        reasonParts.push(`shared: ${overlap.sharedTerms.slice(0, 3).join(', ')}`);
      }

      matches.push({
        issue,
        distanceMeters,
        compatibility,
        confidenceScore,
        sharedKeywords: overlap.sharedTerms,
        matchReason: reasonParts.join(' · '),
      });
    }
  }

  return matches.sort((a, b) => {
    if (b.confidenceScore !== a.confidenceScore) {
      return b.confidenceScore - a.confidenceScore;
    }
    return a.distanceMeters - b.distanceMeters;
  });
}

/**
 * Surfaces recently resolved matching issues inside the radius so citizens can
 * reopen a recurring problem (e.g. garbage pile returning, clogged drain again)
 * instead of losing its history.
 */
export function findNearbyResolvedMatches(
  issues: Issue[],
  input: Pick<DuplicateSearchInput, 'latitude' | 'longitude' | 'category' | 'radiusMeters'>,
): NearbyResolvedMatch[] {
  const radius =
    typeof input.radiusMeters === 'number' && input.radiusMeters > 0
      ? input.radiusMeters
      : DEFAULT_DUPLICATE_RADIUS_METERS;
  const compatibleCategories = CATEGORY_META[input.category].compatibleWith;

  const matches: NearbyResolvedMatch[] = [];
  for (const issue of issues) {
    if (issue.status !== 'resolved') continue;
    if (!compatibleCategories.includes(issue.category)) continue;

    const distanceMeters = haversineDistanceMeters(
      input.latitude,
      input.longitude,
      issue.latitude,
      issue.longitude,
    );

    if (distanceMeters <= radius) {
      matches.push({
        issue,
        distanceMeters,
        compatibility: issue.category === input.category ? 'exact' : 'related',
      });
    }
  }

  return matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
}
