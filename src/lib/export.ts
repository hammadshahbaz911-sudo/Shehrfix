import {
  CATEGORY_META,
  PRIORITY_BAND_META,
  STATUS_META,
  type Issue,
  type PlannedIssueItem,
  type PriorityBreakdown,
} from '../types/issue';

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildIssuesCsv(
  rows: Array<{ issue: Issue; priority: PriorityBreakdown; selectedInPlan?: boolean }>,
): string {
  const headers = [
    'ID',
    'Title',
    'Category',
    'Status',
    'Priority Score',
    'Priority Band',
    'Confirmations',
    'Area',
    'School/Hospital',
    'Pedestrian Blocked',
    'Road Blocked',
    'Impact Verified',
    'Latitude',
    'Longitude',
    'In Plan',
    'Reason',
  ];

  const lines = [headers.join(',')];

  for (const row of rows) {
    const { issue, priority, selectedInPlan } = row;
    lines.push(
      [
        issue.id,
        issue.title,
        CATEGORY_META[issue.category].shortLabel,
        STATUS_META[issue.status].label,
        priority.totalScore,
        PRIORITY_BAND_META[priority.band].label,
        issue.confirmationCount,
        issue.area,
        issue.impact.schoolOrHospitalAffected ? 'Yes' : 'No',
        issue.impact.pedestrianAccessBlocked ? 'Yes' : 'No',
        issue.impact.roadAccessBlocked ? 'Yes' : 'No',
        issue.impact.verifiedByAdmin ? 'Yes' : 'No',
        issue.latitude.toFixed(5),
        issue.longitude.toFixed(5),
        selectedInPlan === undefined ? '' : selectedInPlan ? 'Yes' : 'No',
        priority.summaryReason,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}

export function downloadCsv(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates a crisp WhatsApp/field-team-ready plain-text dispatch brief
 * for the currently selected Impact Planner tasks.
 */
export function buildDispatchBrief(
  selectedItems: PlannedIssueItem[],
  capacity: number,
  coveragePercent: number,
): string {
  const dateStr = new Date().toLocaleDateString('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const header = [
    `ShehrFix Daily Action Plan (Demo) — ${dateStr}`,
    `Capacity: ${selectedItems.length}/${capacity} tasks · Disruption Proxy Coverage: ${coveragePercent}%`,
    'Note: Fictional prototype data. Field verification recommended before dispatch.',
    '',
  ];

  if (selectedItems.length === 0) {
    return [...header, 'No tasks selected.'].join('\n');
  }

  const body = selectedItems.map((item, idx) => {
    const i = item.issue;
    return [
      `${idx + 1}. [${item.priority.totalScore}/100 · ${PRIORITY_BAND_META[item.priority.band].label.toUpperCase()}] ${i.title}`,
      `   ID: ${i.id} | Area: ${i.area} | Category: ${CATEGORY_META[i.category].shortLabel}`,
      `   Why: ${item.reason}`,
      `   Map: https://www.openstreetmap.org/?mlat=${i.latitude}&mlon=${i.longitude}#map=17/${i.latitude}/${i.longitude}`,
    ].join('\n');
  });

  return [...header, ...body].join('\n\n');
}
