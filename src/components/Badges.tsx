import {
  CATEGORY_META,
  PRIORITY_BAND_META,
  STATUS_META,
  type IssueCategory,
  type IssueStatus,
  type PriorityBand,
} from '../types/issue';
import { Trash2, Construction, Footprints, Waves } from 'lucide-react';

export function CategoryIcon({
  category,
  className = 'h-3.5 w-3.5',
}: {
  category: IssueCategory;
  className?: string;
}) {
  switch (category) {
    case 'garbage':
      return <Trash2 className={className} />;
    case 'pothole':
      return <Construction className={className} />;
    case 'blocked_footpath':
      return <Footprints className={className} />;
    case 'drainage_overflow':
      return <Waves className={className} />;
  }
}

export function CategoryBadge({
  category,
  compact = false,
}: {
  category: IssueCategory;
  compact?: boolean;
}) {
  const meta = CATEGORY_META[category];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
    >
      <CategoryIcon category={category} className="h-3 w-3 shrink-0" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

export function StatusBadge({ status }: { status: IssueStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.bgClass} ${meta.textClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({
  score,
  band,
}: {
  score: number;
  band: PriorityBand;
}) {
  const meta = PRIORITY_BAND_META[band];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${meta.bgClass} ${meta.textClass} ${meta.borderClass}`}
      title={`Priority score ${score}/100 (${meta.label})`}
    >
      <span>{score}</span>
      <span className="font-medium opacity-80">· {meta.label}</span>
    </span>
  );
}

export function DemoImageBadge({
  label = 'Illustrative demo image',
}: {
  label?: string;
}) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-slate-100 backdrop-blur-xs">
      {label}
    </span>
  );
}
