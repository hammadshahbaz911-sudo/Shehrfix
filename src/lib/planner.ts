import {
  DEFAULT_PRIORITY_WEIGHTS,
  type Issue,
  type PlannedIssueItem,
  type PriorityWeights,
} from '../types/issue';
import { calculatePriority } from './priority';

export interface PlannerOptions {
  capacity: number;
  weights?: PriorityWeights;
  manualSelectedIds?: string[] | null;
  now?: Date;
}

export interface PlannerResult {
  capacity: number;
  activeCount: number;
  items: PlannedIssueItem[];
  selectedItems: PlannedIssueItem[];
  totalDisruptionProxy: number;
  maxPossibleDisruptionProxy: number;
  coveragePercent: number;
  sensitiveSitesCovered: number;
  confirmationsAddressed: number;
}

/**
 * Generates an honest, transparent proxy metric ("reported disruption points")
 * directly derived from the deterministic 0–100 priority score so we never
 * invent fabricated "people helped" numbers.
 */
export function buildImpactPlan(
  issues: Issue[],
  options: PlannerOptions,
): PlannerResult {
  const capacity = Math.max(0, Math.min(10, Math.floor(options.capacity)));
  const weights = options.weights ?? DEFAULT_PRIORITY_WEIGHTS;
  const now = options.now ?? new Date();

  // Exclude resolved issues from active planning
  const activeIssues = issues.filter((issue) => issue.status !== 'resolved');

  const scored = activeIssues
    .map((issue) => {
      const priority = calculatePriority(issue, weights, now);
      return {
        issue,
        priority,
      };
    })
    .sort((a, b) => {
      if (b.priority.totalScore !== a.priority.totalScore) {
        return b.priority.totalScore - a.priority.totalScore;
      }
      if (b.issue.confirmationCount !== a.issue.confirmationCount) {
        return b.issue.confirmationCount - a.issue.confirmationCount;
      }
      // Older issue wins ties
      return (
        new Date(a.issue.createdAt).getTime() -
        new Date(b.issue.createdAt).getTime()
      );
    });

  const hasManual = Array.isArray(options.manualSelectedIds);
  const manualSet = new Set(options.manualSelectedIds ?? []);

  const items: PlannedIssueItem[] = scored.map((entry, idx) => {
    const rank = idx + 1;
    const autoSelected = rank <= capacity;
    const selected = hasManual ? manualSet.has(entry.issue.id) : autoSelected;

    return {
      issue: entry.issue,
      priority: entry.priority,
      selected,
      manuallyOverridden: hasManual ? selected !== autoSelected : false,
      rank,
      disruptionProxy: entry.priority.totalScore,
      reason: entry.priority.summaryReason,
    };
  });

  const selectedItems = items.filter((item) => item.selected);
  const totalDisruptionProxy = selectedItems.reduce(
    (sum, item) => sum + item.disruptionProxy,
    0,
  );
  const maxPossibleDisruptionProxy = items.reduce(
    (sum, item) => sum + item.disruptionProxy,
    0,
  );
  const coveragePercent =
    maxPossibleDisruptionProxy > 0
      ? Math.round((totalDisruptionProxy / maxPossibleDisruptionProxy) * 100)
      : 0;

  const sensitiveSitesCovered = selectedItems.filter(
    (item) => item.issue.impact.schoolOrHospitalAffected,
  ).length;
  const confirmationsAddressed = selectedItems.reduce(
    (sum, item) => sum + item.issue.confirmationCount,
    0,
  );

  return {
    capacity,
    activeCount: activeIssues.length,
    items,
    selectedItems,
    totalDisruptionProxy,
    maxPossibleDisruptionProxy,
    coveragePercent,
    sensitiveSitesCovered,
    confirmationsAddressed,
  };
}
