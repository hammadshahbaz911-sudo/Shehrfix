import { Info, ShieldCheck, ShieldAlert } from 'lucide-react';
import { PRIORITY_BAND_META, type PriorityBreakdown } from '../types/issue';

export function ScoreBreakdown({
  breakdown,
  compact = false,
  showRomanUrdu = false,
}: {
  breakdown: PriorityBreakdown;
  compact?: boolean;
  showRomanUrdu?: boolean;
}) {
  const bandMeta = PRIORITY_BAND_META[breakdown.band];

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Priority Score Breakdown
          </p>
          <p className="mt-0.5 text-xs text-slate-600">{breakdown.summaryReason}</p>
          {showRomanUrdu && (
            <p className="mt-1 text-xs italic text-teal-800">
              Roman Urdu: {breakdown.romanUrduReason}
            </p>
          )}
        </div>
        <div
          className={`flex shrink-0 flex-col items-center rounded-xl border px-3 py-1.5 ${bandMeta.bgClass} ${bandMeta.borderClass}`}
        >
          <span className={`text-xl font-bold leading-none tabular-nums ${bandMeta.textClass}`}>
            {breakdown.totalScore}
          </span>
          <span className={`mt-0.5 text-[10px] font-semibold uppercase ${bandMeta.textClass}`}>
            {bandMeta.label}
          </span>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium">
        {breakdown.isUnverifiedImpact ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-amber-800 ring-1 ring-amber-200">
            <ShieldAlert className="h-3 w-3" />
            Citizen-reported impact (unverified)
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800 ring-1 ring-emerald-200">
            <ShieldCheck className="h-3 w-3" />
            Reviewed by coordinator
          </span>
        )}
      </div>

      <div className={`mt-3 space-y-2.5 ${compact ? 'text-xs' : 'text-[13px]'}`}>
        {breakdown.factors.map((factor) => {
          const pct = factor.maxScore > 0 ? Math.min(100, (factor.score / factor.maxScore) * 100) : 0;
          return (
            <div key={factor.key}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-700">{factor.label}</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {factor.score.toFixed(factor.score % 1 === 0 ? 0 : 1)}{' '}
                  <span className="font-normal text-slate-400">/ {factor.maxScore}</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              {!compact && (
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                  <Info className="h-3 w-3 shrink-0 text-slate-400" />
                  <span>
                    {factor.reason} · <span className="text-slate-400">{factor.formula}</span>
                  </span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
