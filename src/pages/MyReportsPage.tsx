import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  PlusCircle,
  MapPin,
  CheckCircle2,
  RotateCcw,
  Users,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STATUS_META } from '../types/issue';
import {
  CategoryBadge,
  DemoImageBadge,
  PriorityBadge,
  StatusBadge,
} from '../components/Badges';
import { IssueDetailPanel } from '../components/IssueDetailPanel';
import { formatRelativeTime, formatShortDateTime } from '../lib/format';

export function MyReportsPage() {
  const {
    myReportIssues,
    sessionId,
    getScore,
    confirmResolution,
    reopenIssue,
  } = useApp();
  const navigate = useNavigate();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reopeningId, setReopeningId] = useState<string | null>(null);
  const [reopenNote, setReopenNote] = useState('');

  const selectedIssue = useMemo(
    () => myReportIssues.find((i) => i.id === selectedId) ?? null,
    [myReportIssues, selectedId],
  );

  return (
    <div className="flex h-full min-h-[500px] overflow-hidden">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Your Session Activity</h2>
              <p className="text-xs text-slate-500">
                Issues you reported or confirmed in this browser session ({myReportIssues.length})
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/report')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              New Report
            </button>
          </div>

          {myReportIssues.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-slate-900">
                No reports in this demo session yet
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Submit a new issue or confirm an existing issue on the Karachi City Map to track its live status timeline and resolution proof here.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/report')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Report an Issue
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Explore City Map
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {myReportIssues.map((issue) => {
                const score = getScore(issue);
                const isCreator = issue.createdBySession === sessionId;
                return (
                  <article
                    key={issue.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs transition-shadow hover:shadow-sm"
                  >
                    <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
                      <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-28 sm:w-40">
                        <img
                          src={issue.photoUrl}
                          alt={issue.title}
                          className="h-full w-full object-cover"
                        />
                        {issue.photoIsIllustration && (
                          <div className="absolute bottom-1.5 left-1.5">
                            <DemoImageBadge label="Demo" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                              {issue.id}
                            </span>
                            <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                              {isCreator ? 'Submitted by you' : 'Confirmed by you'}
                            </span>
                            <CategoryBadge category={issue.category} compact />
                            <StatusBadge status={issue.status} />
                          </div>
                          <PriorityBadge score={score.totalScore} band={score.band} />
                        </div>

                        <h3 className="mt-2 text-sm font-bold text-slate-900">
                          {issue.title}
                        </h3>

                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-teal-600" />
                            {issue.area}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" />
                            {issue.confirmationCount} confirmations
                          </span>
                          <span>Updated {formatRelativeTime(issue.updatedAt)}</span>
                        </div>

                        {/* Compact Timeline Strip */}
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {(['reported', 'under_review', 'in_progress', 'resolved'] as const).map(
                            (step, idx) => {
                              const currentOrder = STATUS_META[issue.status].order;
                              const done = idx <= currentOrder;
                              return (
                                <div key={step} className="flex items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                                      done
                                        ? 'bg-navy-900 text-white'
                                        : 'bg-slate-100 text-slate-400'
                                    }`}
                                  >
                                    {STATUS_META[step].label}
                                  </span>
                                  {idx < 3 && (
                                    <ChevronRight className="h-3 w-3 text-slate-300" />
                                  )}
                                </div>
                              );
                            },
                          )}
                        </div>

                        {/* Resolution Proof Preview */}
                        {issue.status === 'resolved' && (
                          <div className="mt-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-emerald-900">
                                  Resolution proof available
                                </p>
                                <p className="mt-0.5 text-xs text-emerald-800">
                                  {issue.resolutionNotes ||
                                    'Coordinator marked this issue resolved.'}
                                </p>
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  {!issue.citizenResolutionConfirmed ? (
                                    <button
                                      type="button"
                                      onClick={() => void confirmResolution(issue.id)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Confirm Fix
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Fix confirmed
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReopeningId((prev) =>
                                        prev === issue.id ? null : issue.id,
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Reopen
                                  </button>
                                </div>
                              </div>
                              {issue.resolutionPhotoUrl && (
                                <img
                                  src={issue.resolutionPhotoUrl}
                                  alt="After resolution proof"
                                  className="h-16 w-24 shrink-0 rounded-lg border border-emerald-200 object-cover"
                                />
                              )}
                            </div>

                            {reopeningId === issue.id && (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  await reopenIssue(issue.id, reopenNote.trim());
                                  setReopenNote('');
                                  setReopeningId(null);
                                }}
                                className="mt-3 flex gap-2"
                              >
                                <input
                                  type="text"
                                  value={reopenNote}
                                  onChange={(e) => setReopenNote(e.target.value)}
                                  placeholder="Why is this still unresolved?"
                                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                                <button
                                  type="submit"
                                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                                >
                                  Submit
                                </button>
                              </form>
                            )}
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                          <span>
                            Latest:{' '}
                            {formatShortDateTime(
                              issue.statusHistory[issue.statusHistory.length - 1]
                                ?.timestamp ?? issue.updatedAt,
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedId(issue.id)}
                            className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                          >
                            View full details & timeline →
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {selectedIssue && (
        <>
          <div
            className="fixed inset-0 z-[450] bg-slate-950/35 lg:hidden"
            onClick={() => setSelectedId(null)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 right-0 z-[500] w-full max-w-[420px] border-l border-slate-200 bg-white shadow-2xl lg:static lg:z-auto lg:w-[390px] lg:shrink-0 lg:shadow-none">
            <IssueDetailPanel
              issue={selectedIssue}
              onClose={() => setSelectedId(null)}
            />
          </div>
        </>
      )}
    </div>
  );
}
