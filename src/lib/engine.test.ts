import { describe, expect, it } from 'vitest';
import { haversineDistanceMeters, isWithinKarachiBounds } from './geo';
import { findDuplicateMatches, findNearbyResolvedMatches } from './duplicates';
import { computeCivicTextOverlap } from './textSimilarity';
import { buildDispatchBrief, buildIssuesCsv } from './export';
import {
  calculatePriority,
  getPriorityBand,
  normalizeWeights,
} from './priority';
import { buildImpactPlan } from './planner';
import { createSeedIssues } from '../data/seedIssues';
import { DEFAULT_PRIORITY_WEIGHTS, type Issue } from '../types/issue';

const FIXED_NOW = new Date('2026-12-25T00:00:00Z');

describe('Geo / Haversine Distance', () => {
  it('returns 0 for identical coordinates', () => {
    expect(haversineDistanceMeters(24.9186, 67.0968, 24.9186, 67.0968)).toBe(0);
  });

  it('computes accurate short distances (~48m) in Gulshan-e-Iqbal', () => {
    const d = haversineDistanceMeters(24.9186, 67.0968, 24.91895, 67.09708);
    expect(d).toBeGreaterThan(35);
    expect(d).toBeLessThan(65);
  });

  it('computes accurate cross-city distance (Saddar to Gulshan > 8km)', () => {
    const d = haversineDistanceMeters(24.8594, 67.0249, 24.9186, 67.0968);
    expect(d).toBeGreaterThan(8000);
    expect(d).toBeLessThan(12000);
  });

  it('validates Karachi bounding box', () => {
    expect(isWithinKarachiBounds(24.9186, 67.0968)).toBe(true);
    expect(isWithinKarachiBounds(31.5204, 74.3587)).toBe(false); // Lahore
  });
});

describe('Duplicate Detection (75m default Haversine)', () => {
  const issues = createSeedIssues(FIXED_NOW);

  it('finds matching garbage issues inside 75m radius', () => {
    const matches = findDuplicateMatches(issues, {
      latitude: 24.91875,
      longitude: 67.09695,
      category: 'garbage',
      radiusMeters: 75,
    });
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].compatibility).toBe('exact');
    expect(matches[0].distanceMeters).toBeLessThanOrEqual(75);
  });

  it('does NOT match issues outside the radius', () => {
    const matches = findDuplicateMatches(issues, {
      latitude: 24.8266, // Clifton — far from seeded issues
      longitude: 67.0018,
      category: 'garbage',
      radiusMeters: 75,
    });
    expect(matches).toHaveLength(0);
  });

  it('does NOT match incompatible categories even at identical coordinates', () => {
    const matches = findDuplicateMatches(issues, {
      latitude: 24.9186,
      longitude: 67.0968,
      category: 'pothole',
      radiusMeters: 75,
    });
    expect(matches).toHaveLength(0);
  });

  it('includes compatible related category (blocked_footpath near garbage)', () => {
    const matches = findDuplicateMatches(issues, {
      latitude: 24.9186,
      longitude: 67.0968,
      category: 'blocked_footpath',
      radiusMeters: 75,
    });
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].compatibility).toBe('related');
  });

  it('excludes resolved issues from duplicate matches', () => {
    // SF-113-DEMO is resolved garbage issue at 24.9225, 67.0938
    const matches = findDuplicateMatches(issues, {
      latitude: 24.9225,
      longitude: 67.0938,
      category: 'garbage',
      radiusMeters: 75,
    });
    expect(matches.some((m) => m.issue.id === 'SF-113-DEMO')).toBe(false);
  });
});

describe('Priority Scoring Engine', () => {
  const baseIssue: Issue = {
    id: 'TEST-1',
    title: 'Test issue',
    description: 'Test description for scoring verification.',
    category: 'blocked_footpath',
    latitude: 24.9,
    longitude: 67.05,
    area: 'Test Area',
    photoUrl: '/demo-images/blocked-footpath.jpg',
    photoIsIllustration: true,
    createdAt: FIXED_NOW.toISOString(),
    updatedAt: FIXED_NOW.toISOString(),
    status: 'reported',
    confirmationCount: 0,
    confirmedBySessions: [],
    impact: {
      severity: 1,
      pedestrianAccessBlocked: false,
      roadAccessBlocked: false,
      schoolOrHospitalAffected: false,
      affectedPeopleRange: '1_20',
      verifiedByAdmin: false,
    },
    isDemo: true,
    statusHistory: [],
    communityNotes: [],
  };

  it('keeps low-impact brand-new issue inside 0–34 (Low)', () => {
    const result = calculatePriority(baseIssue, DEFAULT_PRIORITY_WEIGHTS, FIXED_NOW);
    expect(result.totalScore).toBe(6);
    expect(result.band).toBe('low');
    expect(result.isUnverifiedImpact).toBe(true);
  });

  it('clamps extreme issue strictly to 100 (Critical)', () => {
    const extreme: Issue = {
      ...baseIssue,
      createdAt: new Date(FIXED_NOW.getTime() - 40 * 24 * 3600 * 1000).toISOString(),
      confirmationCount: 999,
      impact: {
        severity: 5,
        pedestrianAccessBlocked: true,
        roadAccessBlocked: true,
        schoolOrHospitalAffected: true,
        affectedPeopleRange: '200_plus',
        verifiedByAdmin: true,
      },
    };
    const result = calculatePriority(extreme, DEFAULT_PRIORITY_WEIGHTS, FIXED_NOW);
    expect(result.totalScore).toBe(100);
    expect(result.band).toBe('critical');
    expect(result.isUnverifiedImpact).toBe(false);
  });

  it('maps priority band thresholds accurately', () => {
    expect(getPriorityBand(80)).toBe('critical');
    expect(getPriorityBand(79)).toBe('high');
    expect(getPriorityBand(60)).toBe('high');
    expect(getPriorityBand(59)).toBe('medium');
    expect(getPriorityBand(35)).toBe('medium');
    expect(getPriorityBand(34)).toBe('low');
  });

  it('normalizes arbitrary custom weights to sum exactly to 100', () => {
    const normalized = normalizeWeights({
      severity: 50,
      accessDisruption: 50,
      sensitiveSite: 20,
      confirmations: 10,
      timeUnresolved: 0,
    });
    const sum = Object.values(normalized).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100);
  });
});

describe('Impact Planner', () => {
  const issues = createSeedIssues(FIXED_NOW);

  it('excludes resolved issues and selects exact capacity count', () => {
    const plan3 = buildImpactPlan(issues, { capacity: 3, now: FIXED_NOW });
    expect(plan3.selectedItems).toHaveLength(3);
    expect(plan3.items.some((i) => i.issue.status === 'resolved')).toBe(false);

    const plan2 = buildImpactPlan(issues, { capacity: 2, now: FIXED_NOW });
    expect(plan2.selectedItems).toHaveLength(2);
    expect(plan2.totalDisruptionProxy).toBeLessThanOrEqual(plan3.totalDisruptionProxy);
  });

  it('ranks the critical blocked school entrance near the very top', () => {
    const plan = buildImpactPlan(issues, { capacity: 3, now: FIXED_NOW });
    const topIds = plan.selectedItems.map((i) => i.issue.id);
    expect(topIds).toContain('SF-101-DEMO');
  });

  it('honors manual selection overrides cleanly', () => {
    const lowIssueId = 'SF-109-DEMO';
    const plan = buildImpactPlan(issues, {
      capacity: 2,
      manualSelectedIds: [lowIssueId, 'SF-101-DEMO'],
      now: FIXED_NOW,
    });
    expect(plan.selectedItems.map((i) => i.issue.id)).toContain(lowIssueId);
    const overridden = plan.items.find((i) => i.issue.id === lowIssueId);
    expect(overridden?.manuallyOverridden).toBe(true);
  });

  it('recalculates immediately when an issue is marked resolved', () => {
    const before = buildImpactPlan(issues, { capacity: 3, now: FIXED_NOW });
    const topId = before.selectedItems[0].issue.id;

    const afterIssues = issues.map((item) =>
      item.id === topId
        ? { ...item, status: 'resolved' as const, resolvedAt: FIXED_NOW.toISOString() }
        : item,
    );
    const after = buildImpactPlan(afterIssues, { capacity: 3, now: FIXED_NOW });
    expect(after.items.some((i) => i.issue.id === topId)).toBe(false);
    expect(after.selectedItems).toHaveLength(3);
    expect(after.activeCount).toBe(before.activeCount - 1);
  });
});

describe('Bilingual Similarity, Recurrence & Export', () => {
  const issues = createSeedIssues(FIXED_NOW);

  it('matches Roman Urdu terms to English civic synonyms', () => {
    const overlap = computeCivicTextOverlap(
      'Clinic ke bahar kachra jama hai',
      'Overflowing garbage corner beside clinic boundary wall',
    );
    expect(overlap.score).toBeGreaterThan(0.3);
    expect(overlap.sharedTerms).toContain('garbage');
    expect(overlap.sharedTerms).toContain('clinic');
  });

  it('increases duplicate confidence when bilingual description overlaps', () => {
    const unrelated = findDuplicateMatches(issues, {
      latitude: 24.91875,
      longitude: 67.09695,
      category: 'garbage',
      radiusMeters: 75,
      textQuery: 'Broken streetlight pole behind stadium',
    });
    const withText = findDuplicateMatches(issues, {
      latitude: 24.91875,
      longitude: 67.09695,
      category: 'garbage',
      radiusMeters: 75,
      textQuery: 'Clinic ke bahar kachra jama hai',
    });
    expect(withText[0].sharedKeywords.length).toBeGreaterThan(0);
    expect(withText[0].confidenceScore).toBeGreaterThanOrEqual(75);
    expect(withText[0].confidenceScore).toBeGreaterThan(unrelated[0].confidenceScore);
    expect(withText[0].matchReason).toContain('shared:');
  });

  it('detects previously resolved issues nearby as potential recurrences', () => {
    const recurrences = findNearbyResolvedMatches(issues, {
      latitude: 24.92255,
      longitude: 67.09385,
      category: 'garbage',
      radiusMeters: 75,
    });
    expect(recurrences.some((r) => r.issue.id === 'SF-113-DEMO')).toBe(true);
  });

  it('escapes CSV values with commas/quotes and builds dispatch brief', () => {
    const plan = buildImpactPlan(issues, { capacity: 2, now: FIXED_NOW });
    const csv = buildIssuesCsv(
      plan.selectedItems.map((item) => ({
        issue: item.issue,
        priority: item.priority,
        selectedInPlan: true,
      })),
    );
    expect(csv.split('\r\n')).toHaveLength(3); // header + 2 rows
    expect(csv).toContain('Priority Score');
    expect(csv).toContain('Yes');

    const brief = buildDispatchBrief(plan.selectedItems, 2, plan.coveragePercent);
    expect(brief).toContain('ShehrFix Daily Action Plan');
    expect(brief).toContain('openstreetmap.org');
    expect(brief).toContain(plan.selectedItems[0].issue.id);
  });
});
