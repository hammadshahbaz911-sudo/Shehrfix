import { useMemo, useState } from 'react';
import {
  Sparkles,
  Minus,
  Plus,
  BookmarkCheck,
  RotateCcw,
  SlidersHorizontal,
  Info,
  School,
  Users,
  Check,
  ShieldAlert,
  Download,
  Copy,
} from 'lucide-react';
import {
  DEFAULT_PRIORITY_WEIGHTS,
  type PriorityWeights,
} from '../types/issue';
import { useApp } from '../context/AppContext';
import { buildImpactPlan } from '../lib/planner';
import { normalizeWeights } from '../lib/priority';
import { buildDispatchBrief, buildIssuesCsv, downloadCsv } from '../lib/export';
import { KarachiMap } from '../components/KarachiMap';
import { IssueDetailPanel } from '../components/IssueDetailPanel';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../components/Badges';
import { ScoreBreakdown } from '../components/ScoreBreakdown';

const WEIGHT_LABELS: Array<{ key: keyof PriorityWeights; label: string }> = [
  { key: 'severity', label: 'Reported severity' },
  { key: 'accessDisruption', label: 'Access disruption' },
  { key: 'sensitiveSite', label: 'School / hospital' },
  { key: 'confirmations', label: 'Confirmations' },
  { key: 'timeUnresolved', label: 'Time unresolved' },
];

export function ImpactPlannerPage() {
  const {
    issues,
    weights,
    setWeights,
    savedPlan,
    savePlan,
    selectedIssueId,
    setSelectedIssueId,
    getScore,
    pushToast,
  } = useApp();

  const [capacity, setCapacity] = useState<number>(savedPlan?.capacity ?? 3);
  const [manualSelectedIds, setManualSelectedIds] = useState<string[] | null>(
    savedPlan ? savedPlan.selectedIssueIds : null,
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showWeights, setShowWeights] = useState(false);
  const [showRomanUrdu, setShowRomanUrdu] = useState(false);

  const normalizedWeights = useMemo(() => normalizeWeights(weights), [weights]);

  const plan = useMemo(
    () =>
      buildImpactPlan(issues, {
        capacity,
        weights: normalizedWeights,
        manualSelectedIds,
      }),
    [issues, capacity, normalizedWeights, manualSelectedIds],
  );

  const selectedIds = useMemo(
    () => plan.selectedItems.map((i) => i.issue.id),
    [plan.selectedItems],
  );

  const selectedDetailIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  );

  const activeIssuesForMap = useMemo(
    () => issues.filter((i) => i.status !== 'resolved'),
    [issues],
  );

  function handleCapacityChange(next: number) {
    const clamped = Math.max(1, Math.min(10, next));
    setCapacity(clamped);
    // Reset manual override so changing capacity immediately demonstrates live re-ranking!
    setManualSelectedIds(null);
  }

  function handleToggleIssue(issueId: string) {
    const currentSet = new Set(
      manualSelectedIds ?? plan.items.filter((i) => i.selected).map((i) => i.issue.id),
    );
    if (currentSet.has(issueId)) {
      currentSet.delete(issueId);
    } else {
      currentSet.add(issueId);
    }
    setManualSelectedIds(Array.from(currentSet));
  }

  function handleSave() {
    savePlan({
      capacity,
      selectedIssueIds: selectedIds,
      savedAt: new Date().toISOString(),
      totalProxyPoints: plan.totalDisruptionProxy,
      weights: normalizedWeights,
    });
  }

  function handleWeightSlider(key: keyof PriorityWeights, rawVal: number) {
    setWeights({ ...weights, [key]: rawVal });
  }

  return (
    <div className="flex h-full min-h-[560px] flex-col overflow-hidden lg:flex-row">
      {/* Left Split: Controls + Ranked Recommendations */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto border-r border-slate-200 bg-[#f4f6f9] p-4 sm:p-5 lg:max-w-[560px] xl:max-w-[600px]">
        <div className="space-y-4">
          {/* Capacity Control Hero Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  <Sparkles className="h-3 w-3" />
                  Centerpiece Decision Engine
                </div>
                <h2 className="mt-2 text-base font-bold text-slate-900">
                  Daily Task Capacity
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  How many cleanup or repair tasks can your team complete today?
                </p>
              </div>

              {/* Stepper */}
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => handleCapacityChange(capacity - 1)}
                  disabled={capacity <= 1}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Decrease capacity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[44px] text-center text-lg font-bold text-navy-900 tabular-nums">
                  {capacity}
                </span>
                <button
                  type="button"
                  onClick={() => handleCapacityChange(capacity + 1)}
                  disabled={capacity >= 10}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-2xs hover:bg-slate-100 disabled:opacity-40"
                  aria-label="Increase capacity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4">
              <input
                type="range"
                min={1}
                max={10}
                value={capacity}
                onChange={(e) => handleCapacityChange(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-teal-600"
                aria-label="Available daily task capacity"
              />
              <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
                <span>1 task</span>
                <span>3 (default)</span>
                <span>10 tasks</span>
              </div>
            </div>

            {/* Honest Proxy Summary Metrics */}
            <div className="mt-4 grid grid-cols-3 gap-2.5 border-t border-slate-100 pt-4">
              <div className="rounded-xl bg-navy-900 p-3 text-white">
                <p className="text-[10px] font-medium text-slate-300 uppercase">
                  Disruption Proxy
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {plan.coveragePercent}%
                </p>
                <p className="text-[10px] text-teal-300 tabular-nums">
                  {plan.totalDisruptionProxy} / {plan.maxPossibleDisruptionProxy} pts
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-medium text-slate-500 uppercase">
                  Selected Tasks
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {selectedIds.length}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    / {capacity} slot{capacity === 1 ? '' : 's'}
                  </span>
                </p>
                <p className="text-[10px] text-slate-500">
                  {plan.activeCount} active total
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-medium text-slate-500 uppercase">
                  Sensitive Sites
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {plan.sensitiveSitesCovered}
                </p>
                <p className="text-[10px] text-slate-500">
                  {plan.confirmationsAddressed} confirmations
                </p>
              </div>
            </div>

            {selectedIds.length > capacity && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                <Info className="h-3.5 w-3.5 shrink-0" />
                Manual selection exceeds {capacity} daily capacity slot
                {capacity === 1 ? '' : 's'}. Deselect an item or raise capacity.
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Save Plan
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const brief = buildDispatchBrief(
                      plan.selectedItems,
                      capacity,
                      plan.coveragePercent,
                    );
                    try {
                      await navigator.clipboard.writeText(brief);
                      pushToast({
                        type: 'success',
                        title: 'Dispatch brief copied',
                        description: 'Ready to paste into WhatsApp or team notes.',
                      });
                    } catch {
                      pushToast({
                        type: 'error',
                        title: 'Clipboard unavailable',
                        description: 'Use Export CSV instead to share this plan.',
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Copy field-team dispatch brief"
                >
                  <Copy className="h-3.5 w-3.5 text-teal-600" />
                  Brief
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const csv = buildIssuesCsv(
                      plan.items.map((item) => ({
                        issue: item.issue,
                        priority: item.priority,
                        selectedInPlan: item.selected,
                      })),
                    );
                    downloadCsv(`shehrfix-impact-plan-${new Date().toISOString().slice(0, 10)}.csv`, csv);
                    pushToast({
                      type: 'success',
                      title: 'Plan exported to CSV',
                      description: `${plan.selectedItems.length} selected / ${plan.items.length} active issues.`,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Export active ranked plan as CSV"
                >
                  <Download className="h-3.5 w-3.5 text-teal-600" />
                  CSV
                </button>
                {manualSelectedIds && (
                  <button
                    type="button"
                    onClick={() => setManualSelectedIds(null)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Auto-rank
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRomanUrdu((v) => !v)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                    showRomanUrdu
                      ? 'bg-teal-100 text-teal-900'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {showRomanUrdu ? 'Roman Urdu: ON' : 'Roman Urdu'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowWeights((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Weights
                </button>
              </div>
            </div>

            {savedPlan && (
              <p className="mt-2.5 text-[11px] text-emerald-700">
                Saved plan: {savedPlan.selectedIssueIds.length} tasks (capacity {savedPlan.capacity}) ·{' '}
                {new Date(savedPlan.savedAt).toLocaleTimeString('en-PK', {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </p>
            )}

            {/* Collapsible Editable Normalized Priority Weights (P2 bonus) */}
            {showWeights && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">
                    Editable Weights (Auto-normalized to 100%)
                  </p>
                  <button
                    type="button"
                    onClick={() => setWeights({ ...DEFAULT_PRIORITY_WEIGHTS })}
                    className="text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Reset defaults
                  </button>
                </div>
                <div className="mt-3 space-y-2.5">
                  {WEIGHT_LABELS.map(({ key, label }) => (
                    <div key={key} className="grid grid-cols-[120px_1fr_36px] items-center gap-2 text-xs">
                      <span className="truncate font-medium text-slate-700">{label}</span>
                      <input
                        type="range"
                        min={0}
                        max={60}
                        step={5}
                        value={weights[key]}
                        onChange={(e) => handleWeightSlider(key, Number(e.target.value))}
                        className="accent-teal-600"
                      />
                      <span className="text-right font-semibold text-slate-900 tabular-nums">
                        {normalizedWeights[key]}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Transparency & Caveat Note */}
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
            <span>
              <strong>MVP assumption:</strong> 1 task = 1 capacity slot. “Disruption Proxy” sums deterministic 0–100 priority scores (not a fabricated count of people helped). Production planning would incorporate crew travel time, material costs, equipment, and field verification. Resolved issues are excluded automatically.
            </span>
          </div>

          {/* Ranked Recommendations List */}
          <div className="space-y-2.5">
            <h3 className="px-0.5 text-xs font-bold tracking-wide text-slate-500 uppercase">
              Active Queue Ranked by Priority ({plan.items.length})
            </h3>

            {plan.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                All issues are currently resolved! Reopen an issue or report a new one to plan tasks.
              </div>
            ) : (
              plan.items.map((item) => {
                const isExpanded = expandedId === item.issue.id;
                return (
                  <article
                    key={item.issue.id}
                    className={`rounded-2xl border bg-white transition-all ${
                      item.selected
                        ? 'border-teal-500 shadow-sm ring-1 ring-teal-500/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3 p-3.5">
                      {/* Select / Deselect Task Checkbox */}
                      <button
                        type="button"
                        onClick={() => handleToggleIssue(item.issue.id)}
                        className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          item.selected
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 bg-white text-transparent hover:border-slate-400'
                        }`}
                        aria-label={`${item.selected ? 'Remove' : 'Add'} ${item.issue.title} ${item.selected ? 'from' : 'to'} plan`}
                        aria-pressed={item.selected}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex h-5 items-center rounded-md px-1.5 text-[10px] font-bold tabular-nums ${
                                item.selected
                                  ? 'bg-teal-600 text-white'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              #{item.rank}
                            </span>
                            {item.selected && (
                              <span className="text-[10px] font-bold tracking-wide text-teal-700 uppercase">
                                In Plan
                              </span>
                            )}
                            {item.manuallyOverridden && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                Manual override
                              </span>
                            )}
                            <CategoryBadge category={item.issue.category} compact />
                            <StatusBadge status={item.issue.status} />
                          </div>
                          <PriorityBadge
                            score={item.priority.totalScore}
                            band={item.priority.band}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedIssueId(item.issue.id)}
                          className="mt-1.5 block text-left text-sm font-bold text-slate-900 hover:text-teal-700"
                        >
                          {item.issue.title}
                        </button>

                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {showRomanUrdu
                            ? item.priority.romanUrduReason
                            : item.reason}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span>{item.issue.area}</span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {item.issue.confirmationCount}
                            </span>
                            {item.issue.impact.schoolOrHospitalAffected && (
                              <span className="inline-flex items-center gap-1 font-medium text-red-700">
                                <School className="h-3 w-3" />
                                School/Hospital
                              </span>
                            )}
                            {item.priority.isUnverifiedImpact && (
                              <span className="inline-flex items-center gap-1 text-amber-700">
                                <ShieldAlert className="h-3 w-3" />
                                Unverified
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId((prev) =>
                                prev === item.issue.id ? null : item.issue.id,
                              )
                            }
                            className="font-semibold text-teal-700 hover:underline"
                          >
                            {isExpanded ? 'Hide breakdown' : 'Score breakdown'}
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="mt-3">
                            <ScoreBreakdown
                              breakdown={item.priority}
                              compact
                              showRomanUrdu={showRomanUrdu}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Split: Map Highlighting Selected Plan Tasks + Optional Detail Drawer */}
      <div className="relative flex min-h-[340px] flex-1 overflow-hidden">
        <KarachiMap
          issues={activeIssuesForMap}
          highlightedIds={selectedIds}
          selectedIssueId={selectedIssueId}
          onSelectIssue={(id) => setSelectedIssueId(id)}
          getScoreNumber={(issue) => getScore(issue).totalScore}
        />

        <div className="pointer-events-none absolute top-3 left-3 z-[400] rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs shadow-sm backdrop-blur-xs">
          <span className="font-bold text-teal-700 tabular-nums">
            {selectedIds.length} highlighted
          </span>{' '}
          <span className="text-slate-600">
            task{selectedIds.length === 1 ? '' : 's'} with live priority scores
          </span>
        </div>

        {selectedDetailIssue && (
          <>
            <div
              className="fixed inset-0 z-[450] bg-slate-950/35 lg:hidden"
              onClick={() => setSelectedIssueId(null)}
              aria-hidden="true"
            />
            <div className="fixed inset-y-0 right-0 z-[500] w-full max-w-[400px] border-l border-slate-200 bg-white shadow-2xl">
              <IssueDetailPanel
                issue={selectedDetailIssue}
                onClose={() => setSelectedIssueId(null)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
