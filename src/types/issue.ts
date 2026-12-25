export type IssueCategory =
  | 'garbage'
  | 'pothole'
  | 'blocked_footpath'
  | 'drainage_overflow';

export type IssueStatus =
  | 'reported'
  | 'under_review'
  | 'in_progress'
  | 'resolved';

export type PriorityBand = 'critical' | 'high' | 'medium' | 'low';

export type AffectedPeopleRange =
  | '1_20'
  | '21_75'
  | '76_200'
  | '200_plus';

export type ReportedSeverity = 1 | 2 | 3 | 4 | 5;

export type UserRole = 'citizen' | 'admin';

export interface ImpactDetails {
  severity: ReportedSeverity;
  pedestrianAccessBlocked: boolean;
  roadAccessBlocked: boolean;
  schoolOrHospitalAffected: boolean;
  affectedPeopleRange: AffectedPeopleRange;
  verifiedByAdmin: boolean;
}

export interface StatusHistoryEntry {
  status: IssueStatus;
  timestamp: string;
  actor: 'citizen' | 'admin' | 'system';
  note: string;
  reopened?: boolean;
}

export interface CitizenNote {
  id: string;
  sessionId: string;
  text: string;
  photoUrl?: string;
  photoIsIllustration?: boolean;
  createdAt: string;
}

export interface PriorityFactorScore {
  key:
    | 'severity'
    | 'accessDisruption'
    | 'sensitiveSite'
    | 'confirmations'
    | 'timeUnresolved';
  label: string;
  score: number;
  maxScore: number;
  rawScore: number;
  defaultMax: number;
  reason: string;
  formula: string;
}

export interface PriorityBreakdown {
  totalScore: number;
  band: PriorityBand;
  factors: PriorityFactorScore[];
  summaryReason: string;
  romanUrduReason: string;
  isUnverifiedImpact: boolean;
}

export interface PriorityWeights {
  severity: number;
  accessDisruption: number;
  sensitiveSite: number;
  confirmations: number;
  timeUnresolved: number;
}

export const DEFAULT_PRIORITY_WEIGHTS: PriorityWeights = {
  severity: 30,
  accessDisruption: 25,
  sensitiveSite: 15,
  confirmations: 15,
  timeUnresolved: 15,
};

export interface Issue {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  latitude: number;
  longitude: number;
  area: string;
  photoUrl: string;
  photoIsIllustration: boolean;
  createdAt: string;
  updatedAt: string;
  status: IssueStatus;
  confirmationCount: number;
  confirmedBySessions: string[];
  createdBySession?: string;
  impact: ImpactDetails;
  resolutionPhotoUrl?: string;
  resolutionPhotoIsIllustration?: boolean;
  resolutionNotes?: string;
  resolvedAt?: string;
  citizenResolutionConfirmed?: boolean;
  isDemo: boolean;
  statusHistory: StatusHistoryEntry[];
  communityNotes: CitizenNote[];
}

export interface NewIssueInput {
  title: string;
  description: string;
  category: IssueCategory;
  latitude: number;
  longitude: number;
  area: string;
  photoUrl: string;
  photoIsIllustration: boolean;
  impact: Omit<ImpactDetails, 'verifiedByAdmin'>;
}

export interface DuplicateMatch {
  issue: Issue;
  distanceMeters: number;
  compatibility: 'exact' | 'related';
  confidenceScore: number; // 0..100 transparent composite confidence
  sharedKeywords: string[];
  matchReason: string;
}

export interface NearbyResolvedMatch {
  issue: Issue;
  distanceMeters: number;
  compatibility: 'exact' | 'related';
}

export interface PlannedIssueItem {
  issue: Issue;
  priority: PriorityBreakdown;
  selected: boolean;
  manuallyOverridden: boolean;
  rank: number;
  disruptionProxy: number;
  reason: string;
}

export interface SavedPlan {
  capacity: number;
  selectedIssueIds: string[];
  savedAt: string;
  totalProxyPoints: number;
  weights: PriorityWeights;
}

export interface AiAnalysisResponse {
  mode: 'live';
  model: string;
  suggestedCategory: IssueCategory;
  suggestedTitle: string;
  description: string;
  visibleEvidence: string[];
  needsConfirmation: true;
  disclaimer: string;
}

export interface CategoryMeta {
  id: IssueCategory;
  label: string;
  shortLabel: string;
  description: string;
  markerColor: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  compatibleWith: IssueCategory[];
}

export const CATEGORY_META: Record<IssueCategory, CategoryMeta> = {
  garbage: {
    id: 'garbage',
    label: 'Garbage / Illegal Dumping',
    shortLabel: 'Garbage',
    description: 'Accumulated waste, overflowing bins, or illegal street dumping.',
    markerColor: '#d97706', // amber-600
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    compatibleWith: ['garbage', 'blocked_footpath'],
  },
  pothole: {
    id: 'pothole',
    label: 'Potholes / Damaged Road',
    shortLabel: 'Road Damage',
    description: 'Potholes, broken asphalt, or sunken road surfaces.',
    markerColor: '#e11d48', // rose-600
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-800',
    borderClass: 'border-rose-200',
    compatibleWith: ['pothole'],
  },
  blocked_footpath: {
    id: 'blocked_footpath',
    label: 'Blocked Footpath / Obstacles',
    shortLabel: 'Footpath',
    description: 'Debris, encroachments, or obstacles forcing pedestrians onto roads.',
    markerColor: '#4f46e5', // indigo-600
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-800',
    borderClass: 'border-indigo-200',
    compatibleWith: ['blocked_footpath', 'garbage'],
  },
  drainage_overflow: {
    id: 'drainage_overflow',
    label: 'Drainage / Sewage Overflow',
    shortLabel: 'Drainage',
    description: 'Blocked curb drains, stagnant wastewater, or overflowing manholes.',
    markerColor: '#0284c7', // sky-600
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    compatibleWith: ['drainage_overflow'],
  },
};

export const STATUS_META: Record<
  IssueStatus,
  { label: string; bgClass: string; textClass: string; dotClass: string; order: number }
> = {
  reported: {
    label: 'Reported',
    bgClass: 'bg-slate-100',
    textClass: 'text-slate-700',
    dotClass: 'bg-slate-500',
    order: 0,
  },
  under_review: {
    label: 'Under Review',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    dotClass: 'bg-sky-500',
    order: 1,
  },
  in_progress: {
    label: 'In Progress',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    dotClass: 'bg-amber-500',
    order: 2,
  },
  resolved: {
    label: 'Resolved',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    dotClass: 'bg-emerald-500',
    order: 3,
  },
};

export const PRIORITY_BAND_META: Record<
  PriorityBand,
  { label: string; bgClass: string; textClass: string; borderClass: string; hex: string }
> = {
  critical: {
    label: 'Critical',
    bgClass: 'bg-red-50',
    textClass: 'text-red-800',
    borderClass: 'border-red-200',
    hex: '#dc2626',
  },
  high: {
    label: 'High',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200',
    hex: '#ea580c',
  },
  medium: {
    label: 'Medium',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    hex: '#d97706',
  },
  low: {
    label: 'Low',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    hex: '#059669',
  },
};

export const AFFECTED_RANGE_LABELS: Record<AffectedPeopleRange, string> = {
  '1_20': '1–20 people/day (est.)',
  '21_75': '21–75 people/day (est.)',
  '76_200': '76–200 people/day (est.)',
  '200_plus': '200+ people/day (est.)',
};

export const SEVERITY_LABELS: Record<ReportedSeverity, string> = {
  1: 'Minor inconvenience',
  2: 'Localized nuisance',
  3: 'Moderate hazard',
  4: 'Major daily disruption',
  5: 'Severe safety or health risk',
};

export const KARACHI_AREAS = [
  { name: 'Naya Nazimabad', lat: 24.9485, lng: 67.0185 },
  { name: 'North Nazimabad', lat: 24.9396, lng: 67.0432 },
  { name: 'Gulshan-e-Iqbal', lat: 24.918, lng: 67.0971 },
  { name: 'Saddar', lat: 24.8592, lng: 67.0246 },
  { name: 'Liaquatabad', lat: 24.9068, lng: 67.0468 },
  { name: 'Clifton / Boat Basin', lat: 24.8266, lng: 67.0018 },
  { name: 'PECHS', lat: 24.8719, lng: 67.0642 },
  { name: 'Bahadurabad', lat: 24.8824, lng: 67.0687 },
] as const;

export const KARACHI_CENTER: [number, number] = [24.9056, 67.053];

export const DEFAULT_DUPLICATE_RADIUS_METERS = 75;
