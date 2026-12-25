import {
  DEFAULT_PRIORITY_WEIGHTS,
  type Issue,
  type PriorityBand,
  type PriorityBreakdown,
  type PriorityFactorScore,
  type PriorityWeights,
} from '../types/issue';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function getPriorityBand(score: number): PriorityBand {
  const clamped = clamp(Math.round(score), 0, 100);
  if (clamped >= 80) return 'critical';
  if (clamped >= 60) return 'high';
  if (clamped >= 35) return 'medium';
  return 'low';
}

/**
 * Normalizes custom weights so they sum to exactly 100.
 * If all inputs are zero/invalid, reverts to default weights.
 */
export function normalizeWeights(weights: PriorityWeights): PriorityWeights {
  const sum =
    Math.max(0, weights.severity) +
    Math.max(0, weights.accessDisruption) +
    Math.max(0, weights.sensitiveSite) +
    Math.max(0, weights.confirmations) +
    Math.max(0, weights.timeUnresolved);

  if (sum <= 0) {
    return { ...DEFAULT_PRIORITY_WEIGHTS };
  }

  const raw = {
    severity: (Math.max(0, weights.severity) / sum) * 100,
    accessDisruption: (Math.max(0, weights.accessDisruption) / sum) * 100,
    sensitiveSite: (Math.max(0, weights.sensitiveSite) / sum) * 100,
    confirmations: (Math.max(0, weights.confirmations) / sum) * 100,
    timeUnresolved: (Math.max(0, weights.timeUnresolved) / sum) * 100,
  };

  // Round while preserving sum = 100 cleanly
  const keys = Object.keys(raw) as (keyof PriorityWeights)[];
  const rounded = {} as PriorityWeights;
  let total = 0;
  for (const k of keys) {
    rounded[k] = Math.round(raw[k]);
    total += rounded[k];
  }
  const diff = 100 - total;
  if (diff !== 0) {
    const maxKey = keys.reduce((a, b) => (rounded[a] >= rounded[b] ? a : b));
    rounded[maxKey] = Math.max(0, rounded[maxKey] + diff);
  }
  return rounded;
}

export function getDaysUnresolved(issue: Issue, now: Date = new Date()): number {
  const createdMs = new Date(issue.createdAt).getTime();
  const endMs =
    issue.status === 'resolved' && issue.resolvedAt
      ? new Date(issue.resolvedAt).getTime()
      : now.getTime();
  const diffDays = (endMs - createdMs) / (1000 * 60 * 60 * 24);
  return Math.max(0, Math.floor(diffDays));
}

/**
 * Deterministic, transparent 0–100 priority scoring engine.
 *
 * Default bounded factors (sum = 100):
 * 1. Reported severity (0–30): severity (1–5) * 6.
 * 2. Pedestrian/road access disruption (0–25): pedestrian blocked = +15, road blocked = +10 (both = 25).
 * 3. School or hospital entrance affected (0–15): binary flag (+15 if true).
 * 4. Community confirmations (0–15): min(15, round(confirmations * 1.5)) -> saturates at 10 confirmations.
 * 5. Time unresolved (0–15): min(15, daysUnresolved * 2) -> saturates at ~8 days unresolved.
 *
 * If custom weights are provided, each factor is scaled proportionally to its normalized weight.
 */
export function calculatePriority(
  issue: Issue,
  weights: PriorityWeights = DEFAULT_PRIORITY_WEIGHTS,
  now: Date = new Date(),
): PriorityBreakdown {
  const w = normalizeWeights(weights);

  // 1. Severity (default max 30)
  const clampedSeverity = clamp(Math.round(issue.impact.severity), 1, 5);
  const rawSeverity = clampedSeverity * 6; // 6..30
  const severityRatio = rawSeverity / 30;
  const severityScore = Number((severityRatio * w.severity).toFixed(1));

  // 2. Access disruption (default max 25)
  const pedPoints = issue.impact.pedestrianAccessBlocked ? 15 : 0;
  const roadPoints = issue.impact.roadAccessBlocked ? 10 : 0;
  const rawAccess = clamp(pedPoints + roadPoints, 0, 25);
  const accessRatio = rawAccess / 25;
  const accessScore = Number((accessRatio * w.accessDisruption).toFixed(1));

  const accessLabel =
    issue.impact.pedestrianAccessBlocked && issue.impact.roadAccessBlocked
      ? 'Blocks both pedestrian and vehicle access'
      : issue.impact.pedestrianAccessBlocked
        ? 'Blocks pedestrian access'
        : issue.impact.roadAccessBlocked
          ? 'Disrupts road vehicle lane'
          : 'No direct access blockage reported';

  // 3. School / Hospital entrance affected (default max 15)
  const rawSensitive = issue.impact.schoolOrHospitalAffected ? 15 : 0;
  const sensitiveRatio = rawSensitive / 15;
  const sensitiveScore = Number((sensitiveRatio * w.sensitiveSite).toFixed(1));

  // 4. Community confirmations (default max 15, saturates at 10 confirmations)
  const confirmations = Math.max(0, Math.floor(issue.confirmationCount));
  const rawConfirmations = clamp(Math.round(confirmations * 1.5), 0, 15);
  const confirmRatio = rawConfirmations / 15;
  const confirmScore = Number((confirmRatio * w.confirmations).toFixed(1));

  // 5. Time unresolved (default max 15, +2 pts/day, saturates at 7.5+ days)
  const daysUnresolved = getDaysUnresolved(issue, now);
  const rawAge = clamp(daysUnresolved * 2, 0, 15);
  const ageRatio = rawAge / 15;
  const ageScore = Number((ageRatio * w.timeUnresolved).toFixed(1));

  const factors: PriorityFactorScore[] = [
    {
      key: 'severity',
      label: 'Reported severity',
      score: severityScore,
      maxScore: w.severity,
      rawScore: rawSeverity,
      defaultMax: 30,
      reason: `Level ${clampedSeverity}/5${issue.impact.verifiedByAdmin ? ' (admin verified)' : ' (citizen reported, unverified)'}`,
      formula: 'severity (1–5) × 6, capped at 30',
    },
    {
      key: 'accessDisruption',
      label: 'Access disruption',
      score: accessScore,
      maxScore: w.accessDisruption,
      rawScore: rawAccess,
      defaultMax: 25,
      reason: accessLabel,
      formula: '+15 pedestrian blocked, +10 road blocked, capped at 25',
    },
    {
      key: 'sensitiveSite',
      label: 'School / hospital access',
      score: sensitiveScore,
      maxScore: w.sensitiveSite,
      rawScore: rawSensitive,
      defaultMax: 15,
      reason: issue.impact.schoolOrHospitalAffected
        ? 'Affects school or hospital entrance'
        : 'No school/hospital entrance flagged',
      formula: '+15 if school or hospital entrance affected',
    },
    {
      key: 'confirmations',
      label: 'Community confirmations',
      score: confirmScore,
      maxScore: w.confirmations,
      rawScore: rawConfirmations,
      defaultMax: 15,
      reason: `${confirmations} confirmation${confirmations === 1 ? '' : 's'} logged`,
      formula: 'min(15, round(confirmations × 1.5))',
    },
    {
      key: 'timeUnresolved',
      label: 'Time unresolved',
      score: ageScore,
      maxScore: w.timeUnresolved,
      rawScore: rawAge,
      defaultMax: 15,
      reason:
        daysUnresolved === 0
          ? 'Reported today'
          : `Unresolved for ${daysUnresolved} day${daysUnresolved === 1 ? '' : 's'}`,
      formula: 'min(15, days unresolved × 2)',
    },
  ];

  const sumScore = factors.reduce((acc, f) => acc + f.score, 0);
  const totalScore = clamp(Math.round(sumScore), 0, 100);
  const band = getPriorityBand(totalScore);

  // Build concise, factual human-readable reason string
  const clauses: string[] = [];
  if (issue.impact.schoolOrHospitalAffected) {
    clauses.push('Affects school/hospital entrance');
  }
  if (issue.impact.pedestrianAccessBlocked && issue.impact.roadAccessBlocked) {
    clauses.push('blocks footpath & road');
  } else if (issue.impact.pedestrianAccessBlocked) {
    clauses.push('blocks pedestrian access');
  } else if (issue.impact.roadAccessBlocked) {
    clauses.push('disrupts road lane');
  }
  if (confirmations >= 2) {
    clauses.push(`${confirmations} confirmations`);
  }
  if (daysUnresolved >= 1) {
    clauses.push(`unresolved ${daysUnresolved}d`);
  } else {
    clauses.push('reported today');
  }
  if (clauses.length === 1) {
    clauses.unshift(`Severity ${clampedSeverity}/5`);
  }

  const summaryReason =
    clauses.join(', ').replace(/^./, (c) => c.toUpperCase()) + '.';

  // Optional short Roman Urdu summary for accessibility/local clarity
  const ruClauses: string[] = [];
  if (issue.impact.schoolOrHospitalAffected) {
    ruClauses.push('school/hospital ka raasta mutasir hai');
  }
  if (issue.impact.pedestrianAccessBlocked && issue.impact.roadAccessBlocked) {
    ruClauses.push('footpath aur road dono band hain');
  } else if (issue.impact.pedestrianAccessBlocked) {
    ruClauses.push('paidar chalne walon ka raasta band hai');
  } else if (issue.impact.roadAccessBlocked) {
    ruClauses.push('road lane mutasir hai');
  }
  if (confirmations >= 2) {
    ruClauses.push(`${confirmations} logon ne tasdeeq ki`);
  }
  if (daysUnresolved >= 1) {
    ruClauses.push(`${daysUnresolved} din se hal nahi hua`);
  } else {
    ruClauses.push('aaj report hua');
  }
  const romanUrduReason =
    ruClauses.join(', ').replace(/^./, (c) => c.toUpperCase()) + '.';

  return {
    totalScore,
    band,
    factors,
    summaryReason,
    romanUrduReason,
    isUnverifiedImpact: !issue.impact.verifiedByAdmin,
  };
}
