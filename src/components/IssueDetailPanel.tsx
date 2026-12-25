import { useEffect, useState } from 'react';
import {
  X,
  MapPin,
  Users,
  Clock,
  ThumbsUp,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  School,
  AlertCircle,
  MessageSquarePlus,
  PencilLine,
} from 'lucide-react';
import {
  AFFECTED_RANGE_LABELS,
  STATUS_META,
  type Issue,
  type IssueStatus,
  type ReportedSeverity,
} from '../types/issue';
import { useApp } from '../context/AppContext';
import { formatRelativeTime, formatShortDateTime } from '../lib/format';
import { CategoryBadge, DemoImageBadge, StatusBadge } from './Badges';
import { ScoreBreakdown } from './ScoreBreakdown';
import { ImageUploader } from './ImageUploader';
import { BeforeAfterSlider } from './BeforeAfterSlider';

const RESOLUTION_SAMPLES = [
  { id: 'res-garbage', label: 'Clean corner', url: '/demo-images/garbage-resolved.jpg' },
  { id: 'res-road', label: 'Patched road', url: '/demo-images/pothole-repaired.jpg' },
  { id: 'res-footpath', label: 'Clear footpath', url: '/demo-images/footpath-clear.jpg' },
];

export function IssueDetailPanel({
  issue,
  onClose,
}: {
  issue: Issue;
  onClose: () => void;
}) {
  const {
    role,
    sessionId,
    getScore,
    confirmIssue,
    updateIssueStatus,
    toggleVerifyImpact,
    updateIssueImpact,
    confirmResolution,
    reopenIssue,
  } = useApp();

  const score = getScore(issue);
  const alreadyConfirmed = issue.confirmedBySessions.includes(sessionId);

  const [showRomanUrdu, setShowRomanUrdu] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [showResolveForm, setShowResolveForm] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState(issue.resolutionNotes ?? '');
  const [resolutionPhoto, setResolutionPhoto] = useState(issue.resolutionPhotoUrl ?? '');
  const [resolutionIsIllustration, setResolutionIsIllustration] = useState(
    issue.resolutionPhotoIsIllustration ?? true,
  );
  const [showReopenForm, setShowReopenForm] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);

  // Coordinator impact editing state
  const [editingImpact, setEditingImpact] = useState(false);
  const [draftSeverity, setDraftSeverity] = useState<ReportedSeverity>(issue.impact.severity);
  const [draftPed, setDraftPed] = useState(issue.impact.pedestrianAccessBlocked);
  const [draftRoad, setDraftRoad] = useState(issue.impact.roadAccessBlocked);
  const [draftSensitive, setDraftSensitive] = useState(issue.impact.schoolOrHospitalAffected);
  const [impactNote, setImpactNote] = useState('');

  useEffect(() => {
    setEditingImpact(false);
    setDraftSeverity(issue.impact.severity);
    setDraftPed(issue.impact.pedestrianAccessBlocked);
    setDraftRoad(issue.impact.roadAccessBlocked);
    setDraftSensitive(issue.impact.schoolOrHospitalAffected);
    setImpactNote('');
  }, [issue.id, issue.impact.severity, issue.impact.pedestrianAccessBlocked, issue.impact.roadAccessBlocked, issue.impact.schoolOrHospitalAffected]);

  async function handleSaveImpact(e: React.FormEvent) {
    e.preventDefault();
    await updateIssueImpact(
      issue.id,
      {
        severity: draftSeverity,
        pedestrianAccessBlocked: draftPed,
        roadAccessBlocked: draftRoad,
        schoolOrHospitalAffected: draftSensitive,
        verifiedByAdmin: true,
      },
      impactNote.trim() || undefined,
    );
    setEditingImpact(false);
    setImpactNote('');
  }

  const statusOrder: IssueStatus[] = [
    'reported',
    'under_review',
    'in_progress',
    'resolved',
  ];

  async function handleConfirm() {
    await confirmIssue(issue.id, noteInput.trim() || undefined);
    setNoteInput('');
  }

  async function handleMarkResolved(e: React.FormEvent) {
    e.preventDefault();
    if (resolutionNotes.trim().length < 8) {
      setStatusError('Add brief resolution notes (at least 8 characters).');
      return;
    }
    setStatusError(null);
    await updateIssueStatus(issue.id, 'resolved', resolutionNotes.trim(), {
      notes: resolutionNotes.trim(),
      photoUrl: resolutionPhoto || undefined,
      isIllustration: resolutionIsIllustration,
    });
    setShowResolveForm(false);
  }

  async function handleReopen(e: React.FormEvent) {
    e.preventDefault();
    await reopenIssue(issue.id, reopenReason.trim());
    setReopenReason('');
    setShowReopenForm(false);
  }

  return (
    <aside
      className="animate-panel-in flex h-full w-full flex-col overflow-hidden bg-white"
      aria-label={`Details for ${issue.title}`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11px] font-semibold text-slate-400">
              {issue.id}
            </span>
            {issue.isDemo && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                Fictional demo
              </span>
            )}
          </div>
          <h2 className="mt-1 text-base font-bold leading-snug text-slate-900">
            {issue.title}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={issue.category} compact />
            <StatusBadge status={issue.status} />
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-teal-600"
          aria-label="Close issue details"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* Photo / Interactive Before-After Comparison */}
        {issue.status === 'resolved' && issue.resolutionPhotoUrl ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Before / After Evidence
            </p>
            <BeforeAfterSlider
              beforeUrl={issue.photoUrl}
              afterUrl={issue.resolutionPhotoUrl}
              beforeAlt={`Before resolution: ${issue.title}`}
              afterAlt={`After resolution: ${issue.title}`}
              isIllustration={Boolean(
                issue.photoIsIllustration || issue.resolutionPhotoIsIllustration,
              )}
            />
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img
              src={issue.photoUrl}
              alt={issue.title}
              className="h-44 w-full object-cover"
            />
            {issue.photoIsIllustration && (
              <div className="absolute top-2.5 left-2.5">
                <DemoImageBadge />
              </div>
            )}
          </div>
        )}

        {/* Resolution Summary Banner */}
        {issue.status === 'resolved' && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-emerald-900">
                  Marked Resolved{' '}
                  {issue.resolvedAt ? `· ${formatRelativeTime(issue.resolvedAt)}` : ''}
                </p>
                {issue.resolutionNotes && (
                  <p className="mt-1 text-xs text-emerald-800">{issue.resolutionNotes}</p>
                )}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {!issue.citizenResolutionConfirmed ? (
                    <button
                      type="button"
                      onClick={() => void confirmResolution(issue.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Fix
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Resolution confirmed
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowReopenForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Still Unresolved? Reopen
                  </button>
                </div>
                {showReopenForm && (
                  <form onSubmit={handleReopen} className="mt-3 space-y-2">
                    <textarea
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      rows={2}
                      placeholder="Describe why the issue remains unresolved..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Reopen Issue
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReopenForm(false)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Description & Location metadata */}
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-slate-700">{issue.description}</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span className="truncate font-medium">{issue.area}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
              <Users className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span className="font-medium">
                {issue.confirmationCount} confirmation
                {issue.confirmationCount === 1 ? '' : 's'}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
              <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span>{formatRelativeTime(issue.createdAt)}</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="truncate">{AFFECTED_RANGE_LABELS[issue.impact.affectedPeopleRange]}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {issue.impact.schoolOrHospitalAffected && (
              <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-1 text-[11px] font-medium text-red-800 ring-1 ring-red-200">
                <School className="h-3 w-3" />
                School / hospital entrance
              </span>
            )}
            {issue.impact.pedestrianAccessBlocked && (
              <span className="rounded-md bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-800 ring-1 ring-indigo-200">
                Pedestrian path blocked
              </span>
            )}
            {issue.impact.roadAccessBlocked && (
              <span className="rounded-md bg-orange-50 px-2 py-1 text-[11px] font-medium text-orange-800 ring-1 ring-orange-200">
                Road lane disrupted
              </span>
            )}
          </div>
        </div>

        {/* Citizen Confirmation Action (for active issues) */}
        {issue.status !== 'resolved' && (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                Seen this problem too?
              </p>
              {alreadyConfirmed && (
                <span className="text-[11px] font-medium text-teal-700">
                  Confirmed by you
                </span>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Optional note (e.g. worse after rain)..."
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleConfirm()}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  alreadyConfirmed && !noteInput.trim()
                    ? 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    : 'bg-teal-600 text-white hover:bg-teal-700'
                }`}
              >
                {alreadyConfirmed && noteInput.trim() ? (
                  <>
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Add Note
                  </>
                ) : (
                  <>
                    <ThumbsUp className="h-3.5 w-3.5" />
                    {alreadyConfirmed ? 'Confirmed' : 'Confirm Issue'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Priority Score Breakdown */}
        <div className="space-y-1.5">
          <ScoreBreakdown breakdown={score} showRomanUrdu={showRomanUrdu} />
          <button
            type="button"
            onClick={() => setShowRomanUrdu((v) => !v)}
            className="text-[11px] font-medium text-teal-700 hover:text-teal-800 hover:underline"
          >
            {showRomanUrdu ? 'Hide Roman Urdu summary' : 'Show Roman Urdu summary'}
          </button>
        </div>

        {/* Admin Coordinator Controls */}
        {role === 'admin' && (
          <div className="rounded-xl border border-navy-900/15 bg-navy-900/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold tracking-wide text-navy-900 uppercase">
                Coordinator Demo Controls
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingImpact((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  <PencilLine className="h-3 w-3" />
                  {editingImpact ? 'Close Edit' : 'Adjust Impact'}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleVerifyImpact(issue.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    issue.impact.verifiedByAdmin
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {issue.impact.verifiedByAdmin ? 'Verified' : 'Verify'}
                </button>
              </div>
            </div>

            {editingImpact && (
              <form
                onSubmit={handleSaveImpact}
                className="mt-3 space-y-2.5 rounded-lg border border-slate-200 bg-white p-3 text-xs"
              >
                <p className="font-semibold text-slate-900">
                  Correct & Verify Impact Factors
                </p>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-600">Verified severity</span>
                    <span className="font-bold text-slate-900">{draftSeverity}/5</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={draftSeverity}
                    onChange={(e) =>
                      setDraftSeverity(Number(e.target.value) as ReportedSeverity)
                    }
                    className="mt-1 w-full accent-teal-600"
                  />
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draftPed}
                      onChange={(e) => setDraftPed(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    Pedestrian access blocked (+15 pts)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draftRoad}
                      onChange={(e) => setDraftRoad(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    Road lane disrupted (+10 pts)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draftSensitive}
                      onChange={(e) => setDraftSensitive(e.target.checked)}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    School / hospital entrance affected (+15 pts)
                  </label>
                </div>
                <input
                  type="text"
                  value={impactNote}
                  onChange={(e) => setImpactNote(e.target.value)}
                  placeholder="Optional audit note (e.g. confirmed via site call)..."
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] focus:border-teal-600 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
                  >
                    Save & Verify Impact
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingImpact(false)}
                    className="rounded-lg px-2 py-1.5 text-[11px] text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {statusOrder.map((st) => {
                const isActive = issue.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      if (st === 'resolved') {
                        setShowResolveForm(true);
                      } else {
                        setShowResolveForm(false);
                        void updateIssueStatus(issue.id, st);
                      }
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-navy-900 text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {STATUS_META[st].label}
                  </button>
                );
              })}
            </div>

            {showResolveForm && (
              <form onSubmit={handleMarkResolved} className="mt-3.5 space-y-3 border-t border-slate-200 pt-3.5">
                <p className="text-xs font-semibold text-slate-900">
                  Attach Resolution Proof (Demo)
                </p>
                <ImageUploader
                  compact
                  value={resolutionPhoto}
                  isIllustration={resolutionIsIllustration}
                  onChange={(url, isIll) => {
                    setResolutionPhoto(url);
                    setResolutionIsIllustration(isIll);
                  }}
                  onClear={() => setResolutionPhoto('')}
                  label="Upload after-resolution photo"
                  sampleOptions={RESOLUTION_SAMPLES}
                />
                <div>
                  <label
                    htmlFor="res-notes"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Resolution notes
                  </label>
                  <textarea
                    id="res-notes"
                    rows={2}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="e.g. Debris cleared and pedestrian ramp swept safe."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                  {statusError && (
                    <p className="mt-1 text-xs text-red-600">{statusError}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirm & Resolve Issue
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResolveForm(false)}
                    className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Community Notes */}
        {issue.communityNotes.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Additional Community Notes ({issue.communityNotes.length})
            </h3>
            <div className="mt-2 space-y-2">
              {issue.communityNotes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                >
                  <p className="text-slate-800">{note.text}</p>
                  {note.photoUrl && (
                    <img
                      src={note.photoUrl}
                      alt="Supplemental evidence"
                      className="mt-2 h-24 w-full rounded-md object-cover"
                    />
                  )}
                  <p className="mt-1 text-[10px] text-slate-400">
                    {formatShortDateTime(note.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Status Timeline */}
        <div>
          <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Status History
          </h3>
          <ol className="mt-2.5 space-y-3 border-l-2 border-slate-200 pl-3.5">
            {[...issue.statusHistory].reverse().map((entry, index) => (
              <li key={`${entry.timestamp}-${index}`} className="relative">
                <span
                  className={`absolute -left-[20px] top-1 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                    entry.reopened
                      ? 'bg-amber-500'
                      : STATUS_META[entry.status].dotClass
                  }`}
                />
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900">
                    {entry.reopened ? 'Reopened' : STATUS_META[entry.status].label}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {formatShortDateTime(entry.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{entry.note}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </aside>
  );
}
