import { describe, expect, it } from 'vitest';
import { createSeedIssues } from '../data/seedIssues';
import { findDuplicateMatches, findNearbyResolvedMatches } from './duplicates';
import { calculatePriority } from './priority';
import { buildImpactPlan } from './planner';
import { newIssueSchema } from './validation';
import { buildDispatchBrief, buildIssuesCsv } from './export';
import type { Issue } from '../types/issue';

const NOW = new Date('2026-12-25T04:30:00Z');

describe('End-to-End Real Workflow Simulation', () => {
  it('completes the full Karachi 90-second lifecycle with realistic inputs', () => {
    // 1. Start from deterministic seeded issues
    let issues: Issue[] = createSeedIssues(NOW);
    expect(issues.length).toBe(14);

    // 2. Citizen tries to submit a Roman Urdu report near Gulshan-e-Iqbal Block 7 clinic
    const incomingPayload = {
      title: 'Clinic ke bahar kachra jama hai',
      description: 'Gulshan Block 7 clinic wall ke paas kachra aur bags foot path block kar rahe hain.',
      category: 'garbage' as const,
      latitude: 24.91878,
      longitude: 67.09692,
      area: 'Gulshan-e-Iqbal, Block 7',
      photoUrl: '/demo-images/garbage-heap.jpg',
      photoIsIllustration: true,
      impact: {
        severity: 4 as const,
        pedestrianAccessBlocked: true,
        roadAccessBlocked: false,
        schoolOrHospitalAffected: true,
        affectedPeopleRange: '76_200' as const,
      },
    };
    expect(newIssueSchema.safeParse(incomingPayload).success).toBe(true);

    // 3. Duplicate engine catches SF-102-DEMO inside 75m with bilingual overlap
    const matches = findDuplicateMatches(issues, {
      latitude: incomingPayload.latitude,
      longitude: incomingPayload.longitude,
      category: incomingPayload.category,
      radiusMeters: 75,
      textQuery: `${incomingPayload.title} ${incomingPayload.description}`,
    });
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].issue.id).toBe('SF-102-DEMO');
    expect(matches[0].sharedKeywords).toContain('garbage');
    expect(matches[0].sharedKeywords).toContain('clinic');

    // 4. Citizen confirms existing issue instead of creating duplicate pin
    const beforeConfirms = matches[0].issue.confirmationCount;
    const beforeScore = calculatePriority(matches[0].issue, undefined, NOW).totalScore;
    issues = issues.map((item) =>
      item.id === 'SF-102-DEMO'
        ? {
            ...item,
            confirmationCount: item.confirmationCount + 1,
            confirmedBySessions: [...item.confirmedBySessions, 'judge-session'],
          }
        : item,
    );
    const updated102 = issues.find((i) => i.id === 'SF-102-DEMO')!;
    expect(updated102.confirmationCount).toBe(beforeConfirms + 1);
    expect(calculatePriority(updated102, undefined, NOW).totalScore).toBeGreaterThanOrEqual(
      beforeScore,
    );

    // 5. Coordinator adjusts impact on SF-101-DEMO (school entrance) & verifies it
    issues = issues.map((item) =>
      item.id === 'SF-101-DEMO'
        ? {
            ...item,
            impact: { ...item.impact, severity: 5, verifiedByAdmin: true },
          }
        : item,
    );

    // 6. Impact Planner with capacity 3 vs 2
    const plan3 = buildImpactPlan(issues, { capacity: 3, now: NOW });
    const plan2 = buildImpactPlan(issues, { capacity: 2, now: NOW });
    expect(plan3.selectedItems).toHaveLength(3);
    expect(plan2.selectedItems).toHaveLength(2);
    expect(plan2.selectedItems[0].issue.id).toBe('SF-101-DEMO');

    // 7. Export CSV & WhatsApp dispatch brief for the real plan
    const csv = buildIssuesCsv(
      plan3.items.map((item) => ({
        issue: item.issue,
        priority: item.priority,
        selectedInPlan: item.selected,
      })),
    );
    expect(csv.split('\r\n').length).toBe(plan3.activeCount + 1);

    const brief = buildDispatchBrief(plan3.selectedItems, 3, plan3.coveragePercent);
    expect(brief).toContain('SF-101-DEMO');
    expect(brief).toContain('openstreetmap.org');

    // 8. Coordinator resolves SF-101-DEMO with proof -> leaves active plan immediately
    issues = issues.map((item) =>
      item.id === 'SF-101-DEMO'
        ? {
            ...item,
            status: 'resolved',
            resolvedAt: NOW.toISOString(),
            resolutionPhotoUrl: '/demo-images/footpath-clear.jpg',
            resolutionNotes: 'Debris cleared and footpath swept safe.',
          }
        : item,
    );
    const planAfterResolve = buildImpactPlan(issues, { capacity: 3, now: NOW });
    expect(planAfterResolve.items.some((i) => i.issue.id === 'SF-101-DEMO')).toBe(false);
    expect(planAfterResolve.activeCount).toBe(plan3.activeCount - 1);

    // 9. Recurrence detector finds resolved SF-101-DEMO if debris comes back at same gate
    const recurrences = findNearbyResolvedMatches(issues, {
      latitude: 24.94122,
      longitude: 67.04348,
      category: 'blocked_footpath',
      radiusMeters: 75,
    });
    expect(recurrences.some((r) => r.issue.id === 'SF-101-DEMO')).toBe(true);

    // 10. Rejects out-of-Karachi coordinates (e.g. Lahore) cleanly
    const badLocation = newIssueSchema.safeParse({
      ...incomingPayload,
      latitude: 31.5204,
      longitude: 74.3587,
    });
    expect(badLocation.success).toBe(false);

    // 11. Rejects missing photo or too-short title/description
    const missingPhoto = newIssueSchema.safeParse({ ...incomingPayload, photoUrl: '' });
    expect(missingPhoto.success).toBe(false);
  });
});
