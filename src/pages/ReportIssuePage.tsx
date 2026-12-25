import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  MapPin,
  LocateFixed,
  AlertTriangle,
  ThumbsUp,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  ShieldAlert,
  Info,
  RotateCcw,
} from 'lucide-react';
import {
  AFFECTED_RANGE_LABELS,
  CATEGORY_META,
  DEFAULT_DUPLICATE_RADIUS_METERS,
  KARACHI_AREAS,
  PRIORITY_BAND_META,
  SEVERITY_LABELS,
  type AffectedPeopleRange,
  type AiAnalysisResponse,
  type Issue,
  type IssueCategory,
  type ReportedSeverity,
} from '../types/issue';
import { DEMO_IMAGE_SAMPLES } from '../data/seedIssues';
import { useApp } from '../context/AppContext';
import { findDuplicateMatches, findNearbyResolvedMatches } from '../lib/duplicates';
import { calculatePriority } from '../lib/priority';
import { formatDistance } from '../lib/geo';
import { analyzeIssueWithAi } from '../lib/aiClient';
import { newIssueSchema } from '../lib/validation';
import { ImageUploader } from '../components/ImageUploader';
import { KarachiMap } from '../components/KarachiMap';
import { CategoryBadge, StatusBadge } from '../components/Badges';

export function ReportIssuePage() {
  const {
    issues,
    weights,
    backendHealth,
    sessionId,
    createIssue,
    confirmIssue,
    reopenIssue,
    pushToast,
  } = useApp();
  const navigate = useNavigate();

  // Form state
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoIsIllustration, setPhotoIsIllustration] = useState(true);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('garbage');
  const [title, setTitle] = useState('');
  const [area, setArea] = useState('Gulshan-e-Iqbal, Block 7');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 24.91875,
    lng: 67.09695,
  });
  const [mapCenter, setMapCenter] = useState<[number, number]>([24.91875, 67.09695]);

  // Impact details
  const [severity, setSeverity] = useState<ReportedSeverity>(4);
  const [pedestrianAccessBlocked, setPedestrianAccessBlocked] = useState(true);
  const [roadAccessBlocked, setRoadAccessBlocked] = useState(false);
  const [schoolOrHospitalAffected, setSchoolOrHospitalAffected] = useState(false);
  const [affectedPeopleRange, setAffectedPeopleRange] =
    useState<AffectedPeopleRange>('21_75');

  // AI analysis state
  const [aiConsent, setAiConsent] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiAnalysisResponse | null>(null);
  const [aiFallbackMessage, setAiFallbackMessage] = useState<string | null>(null);
  const [aiError, setAiError] = useState<{ message: string; retryable: boolean } | null>(
    null,
  );

  // Duplicate detection settings & override
  const [duplicateRadius, setDuplicateRadius] = useState(DEFAULT_DUPLICATE_RADIUS_METERS);
  const [ignoreDuplicates, setIgnoreDuplicates] = useState(false);
  const [duplicateNote, setDuplicateNote] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  // Live composite duplicate matching (distance + category + bilingual text overlap)
  const duplicateMatches = useMemo(
    () =>
      findDuplicateMatches(issues, {
        latitude: coords.lat,
        longitude: coords.lng,
        category,
        radiusMeters: duplicateRadius,
        textQuery: `${title} ${description}`,
      }),
    [issues, coords.lat, coords.lng, category, duplicateRadius, title, description],
  );

  // Separate recurrence check against previously resolved issues nearby
  const resolvedNearby = useMemo(
    () =>
      findNearbyResolvedMatches(issues, {
        latitude: coords.lat,
        longitude: coords.lng,
        category,
        radiusMeters: duplicateRadius,
      }),
    [issues, coords.lat, coords.lng, category, duplicateRadius],
  );

  // Live transparent priority score preview as the user fills impact details
  const previewScore = useMemo(() => {
    const nowIso = new Date().toISOString();
    const draft: Issue = {
      id: 'DRAFT',
      title: title || 'Draft',
      description: description || 'Draft',
      category,
      latitude: coords.lat,
      longitude: coords.lng,
      area,
      photoUrl,
      photoIsIllustration,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'reported',
      confirmationCount: 1,
      confirmedBySessions: [],
      impact: {
        severity,
        pedestrianAccessBlocked,
        roadAccessBlocked,
        schoolOrHospitalAffected,
        affectedPeopleRange,
        verifiedByAdmin: false,
      },
      isDemo: false,
      statusHistory: [],
      communityNotes: [],
    };
    return calculatePriority(draft, weights);
  }, [
    title,
    description,
    category,
    coords.lat,
    coords.lng,
    area,
    photoUrl,
    photoIsIllustration,
    severity,
    pedestrianAccessBlocked,
    roadAccessBlocked,
    schoolOrHospitalAffected,
    affectedPeopleRange,
    weights,
  ]);

  async function convertUrlToDataUrl(url: string): Promise<string> {
    if (url.startsWith('data:')) return url;
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Could not load sample image.'));
      reader.readAsDataURL(blob);
    });
  }

  async function handleRunAi() {
    if (!photoUrl) {
      pushToast({
        type: 'error',
        title: 'Add a photo first',
        description: 'Upload a photo or select a sample illustration before running AI triage.',
      });
      return;
    }
    if (!aiConsent) {
      pushToast({
        type: 'info',
        title: 'Confirm consent first',
        description: 'Check the box acknowledging that the image is sent to the server for Gemini analysis.',
      });
      return;
    }

    setAiLoading(true);
    setAiError(null);
    setAiFallbackMessage(null);

    try {
      const dataUrl = await convertUrlToDataUrl(photoUrl);
      const outcome = await analyzeIssueWithAi({
        imageDataUrl: dataUrl,
        userDescription: description,
      });

      if (outcome.status === 'ok') {
        setAiResult(outcome.data);
        setCategory(outcome.data.suggestedCategory);
        setTitle(outcome.data.suggestedTitle);
        if (!description.trim()) {
          setDescription(outcome.data.description);
        }
        pushToast({
          type: 'success',
          title: 'Gemini suggestion ready',
          description: 'Please review and confirm or edit before submitting.',
        });
      } else if (outcome.status === 'unconfigured') {
        setAiResult(null);
        setAiFallbackMessage(outcome.message);
      } else {
        setAiResult(null);
        setAiError({ message: outcome.message, retryable: outcome.retryable });
      }
    } catch {
      setAiError({
        message: 'Could not read image for AI analysis. Continue manually below.',
        retryable: false,
      });
    } finally {
      setAiLoading(false);
    }
  }

  function handleUseGeolocation() {
    if (!navigator.geolocation) {
      pushToast({
        type: 'error',
        title: 'Geolocation unavailable',
        description: 'Click directly on the Karachi map to drop a pin.',
      });
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        setMapCenter([next.lat, next.lng]);
        setIgnoreDuplicates(false);
        setGeoLoading(false);
        pushToast({
          type: 'success',
          title: 'Location updated',
          description: 'Remember to confirm the neighborhood label.',
        });
      },
      () => {
        setGeoLoading(false);
        pushToast({
          type: 'info',
          title: 'Location permission declined',
          description: 'Pick an area preset or click anywhere on the map.',
        });
      },
      { timeout: 8000 },
    );
  }

  async function handleConfirmExisting(issueId: string) {
    const ok = await confirmIssue(
      issueId,
      duplicateNote.trim() || description.trim() || undefined,
      photoUrl || undefined,
      photoIsIllustration,
    );
    if (ok) {
      navigate('/my-reports');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setValidationErrors({});

    const parsed = newIssueSchema.safeParse({
      title,
      description,
      category,
      latitude: coords.lat,
      longitude: coords.lng,
      area,
      photoUrl,
      photoIsIllustration,
      impact: {
        severity,
        pedestrianAccessBlocked,
        roadAccessBlocked,
        schoolOrHospitalAffected,
        affectedPeopleRange,
      },
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setValidationErrors(errs);
      pushToast({
        type: 'error',
        title: 'Please check required fields',
        description: Object.values(errs)[0],
      });
      return;
    }

    if (duplicateMatches.length > 0 && !ignoreDuplicates) {
      pushToast({
        type: 'info',
        title: 'Nearby duplicate found',
        description: 'Confirm the existing issue or click "Create as a separate issue" first.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await createIssue(parsed.data);
      navigate('/');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6">
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Photo, AI, Details, Impact */}
        <div className="space-y-5 lg:col-span-7">
          {/* Step 1: Photo */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">1. Photo Evidence</h2>
              <span className="text-[11px] font-medium text-slate-500">Required</span>
            </div>

            <ImageUploader
              value={photoUrl}
              isIllustration={photoIsIllustration}
              onChange={(url, isIll) => {
                setPhotoUrl(url);
                setPhotoIsIllustration(isIll);
                setAiResult(null);
                setValidationErrors((prev) => ({ ...prev, photoUrl: '' }));
                // Helpful demo convenience: if user picks a labeled sample, gently prefill category only if title is blank
                if (isIll && !title.trim()) {
                  const matched = DEMO_IMAGE_SAMPLES.find((s) => s.url === url);
                  if (matched) setCategory(matched.category);
                }
              }}
              onClear={() => {
                setPhotoUrl('');
                setAiResult(null);
              }}
              sampleOptions={DEMO_IMAGE_SAMPLES}
            />
            {validationErrors.photoUrl && (
              <p className="mt-2 text-xs font-medium text-red-600">
                {validationErrors.photoUrl}
              </p>
            )}
          </section>

          {/* Step 2: Description & Optional Gemini Assistance */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">
                2. Describe & Classify (English or Roman Urdu)
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  backendHealth.geminiConfigured
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {backendHealth.geminiConfigured
                  ? 'Gemini Ready'
                  : 'Manual Fallback Mode'}
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="issue-desc"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Description
                </label>
                <textarea
                  id="issue-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setValidationErrors((prev) => ({ ...prev, description: '' }));
                  }}
                  placeholder='e.g. "School gate ke bahar malba para hua hai" or "Overflowing waste bags blocking half the sidewalk near the clinic."'
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
                {validationErrors.description && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors.description}
                  </p>
                )}
              </div>

              {/* Gemini Assist Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-900">
                      Optional: Suggest category & short factual title with Gemini
                    </p>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      {backendHealth.geminiConfigured
                        ? 'Your image and description will be sent to the ShehrFix server to call Google Gemini. You must confirm or edit any suggestion.'
                        : 'No GEMINI_API_KEY is configured on the server. Clicking analyze will honestly report manual mode — core reporting works fully offline without AI.'}
                    </p>
                    <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-[11px] text-slate-700">
                      <input
                        type="checkbox"
                        checked={aiConsent}
                        onChange={(e) => setAiConsent(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                      />
                      I understand my photo is sent to the backend for optional AI triage.
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleRunAi()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
                  >
                    {aiLoading ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                    )}
                    {aiLoading ? 'Analyzing…' : 'Suggest with AI'}
                  </button>
                </div>

                {aiResult && (
                  <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-emerald-900">
                        Live Gemini Suggestion ({aiResult.model})
                      </span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                        Review required
                      </span>
                    </div>
                    <p className="mt-1 text-emerald-800">{aiResult.disclaimer}</p>
                    <ul className="mt-1.5 list-disc pl-4 text-emerald-900">
                      {aiResult.visibleEvidence.map((ev) => (
                        <li key={ev}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiFallbackMessage && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>Manual mode:</strong> {aiFallbackMessage}
                    </span>
                  </div>
                )}

                {aiError && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                    <span>{aiError.message}</span>
                    {aiError.retryable && (
                      <button
                        type="button"
                        onClick={() => void handleRunAi()}
                        className="shrink-0 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Manual Category Selection */}
              <div>
                <p className="mb-1.5 text-xs font-medium text-slate-700">
                  Issue Category <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(CATEGORY_META).map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategory(cat.id);
                          setIgnoreDuplicates(false);
                        }}
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-500/30'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: cat.markerColor }}
                          />
                          <span className="text-xs font-semibold text-slate-900">
                            {cat.shortLabel}
                          </span>
                        </div>
                        <span className="mt-1 line-clamp-1 text-[11px] text-slate-500">
                          {cat.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title */}
              <div>
                <label
                  htmlFor="issue-title"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Short Issue Title <span className="text-red-500">*</span>
                </label>
                <input
                  id="issue-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setValidationErrors((prev) => ({ ...prev, title: '' }));
                  }}
                  placeholder="e.g. Garbage pile blocking sidewalk beside corner clinic"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
                {validationErrors.title && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {validationErrors.title}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Step 3: Impact Details */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-1 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">3. Impact Details</h2>
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200">
                <ShieldAlert className="h-3 w-3" />
                Unverified until reviewed
              </span>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Used transparently by the Impact Planner scoring formula. Do not guess exact population figures from photos.
            </p>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="severity-range" className="font-medium text-slate-700">
                    Reported Severity
                  </label>
                  <span className="font-semibold text-teal-800">
                    {severity}/5 · {SEVERITY_LABELS[severity]}
                  </span>
                </div>
                <input
                  id="severity-range"
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={severity}
                  onChange={(e) =>
                    setSeverity(Number(e.target.value) as ReportedSeverity)
                  }
                  className="mt-2 h-2 w-full cursor-pointer accent-teal-600"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                  <span>1 Minor</span>
                  <span>3 Moderate</span>
                  <span>5 Severe</span>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-3 text-xs hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={pedestrianAccessBlocked}
                    onChange={(e) => setPedestrianAccessBlocked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>
                    <strong className="block text-slate-900">Footpath blocked</strong>
                    <span className="text-[11px] text-slate-500">+15 impact pts</span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-3 text-xs hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={roadAccessBlocked}
                    onChange={(e) => setRoadAccessBlocked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>
                    <strong className="block text-slate-900">Road lane blocked</strong>
                    <span className="text-[11px] text-slate-500">+10 impact pts</span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 p-3 text-xs hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={schoolOrHospitalAffected}
                    onChange={(e) => setSchoolOrHospitalAffected(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
                  />
                  <span>
                    <strong className="block text-slate-900">School / hospital</strong>
                    <span className="text-[11px] text-slate-500">+15 impact pts</span>
                  </span>
                </label>
              </div>

              <div>
                <label
                  htmlFor="affected-range"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Estimated people affected daily (citizen estimate range)
                </label>
                <select
                  id="affected-range"
                  value={affectedPeopleRange}
                  onChange={(e) =>
                    setAffectedPeopleRange(e.target.value as AffectedPeopleRange)
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                >
                  {Object.entries(AFFECTED_RANGE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Live Score Preview */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-700">
                    Estimated Initial Priority Score
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {previewScore.summaryReason}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${PRIORITY_BAND_META[previewScore.band].bgClass} ${PRIORITY_BAND_META[previewScore.band].textClass} ${PRIORITY_BAND_META[previewScore.band].borderClass}`}
                >
                  {previewScore.totalScore}/100 · {PRIORITY_BAND_META[previewScore.band].label}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Right column: Sticky Map Picker, Duplicate Detection & Submit */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">4. Pin Location</h2>
              <button
                type="button"
                onClick={handleUseGeolocation}
                disabled={geoLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
              >
                <LocateFixed className="h-3.5 w-3.5 text-teal-600" />
                {geoLoading ? 'Locating…' : 'Use GPS'}
              </button>
            </div>

            <p className="mb-2 text-xs text-slate-500">
              Click anywhere on the map to set exact coordinates. Nearby matches inside{' '}
              <strong>{duplicateRadius} m</strong> are checked automatically.
            </p>

            {/* Quick Area Jumpers for smooth judge demos */}
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {KARACHI_AREAS.slice(0, 5).map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setCoords({ lat: preset.lat, lng: preset.lng });
                    setMapCenter([preset.lat, preset.lng]);
                    setArea(preset.name);
                    setIgnoreDuplicates(false);
                  }}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700 hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
                >
                  {preset.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCoords({ lat: 24.91875, lng: 67.09695 });
                  setMapCenter([24.91875, 67.09695]);
                  setArea('Gulshan-e-Iqbal, Block 7');
                  setCategory('garbage');
                  setIgnoreDuplicates(false);
                }}
                className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100"
              >
                Test Duplicate Spot
              </button>
            </div>

            <div className="h-60 overflow-hidden rounded-xl border border-slate-200">
              <KarachiMap
                issues={issues.filter((i) => i.status !== 'resolved')}
                pickLocationMode
                pickedCoords={coords}
                duplicateRadiusMeters={duplicateRadius}
                center={mapCenter}
                zoom={15}
                onPickLocation={(c) => {
                  setCoords(c);
                  setIgnoreDuplicates(false);
                }}
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="col-span-2">
                <label
                  htmlFor="area-label"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Area / Landmark Label <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-teal-600" />
                  <input
                    id="area-label"
                    type="text"
                    value={area}
                    onChange={(e) => {
                      setArea(e.target.value);
                      setValidationErrors((prev) => ({ ...prev, area: '' }));
                    }}
                    placeholder="e.g. North Nazimabad, Block H"
                    className="h-9 w-full rounded-lg border border-slate-200 pr-3 pl-8 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                {validationErrors.area && (
                  <p className="mt-1 text-xs text-red-600">{validationErrors.area}</p>
                )}
              </div>
              <div className="text-[11px] text-slate-500">
                Lat: <span className="font-mono text-slate-700">{coords.lat.toFixed(5)}</span>
              </div>
              <div className="text-right text-[11px] text-slate-500">
                Lng: <span className="font-mono text-slate-700">{coords.lng.toFixed(5)}</span>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
              <label htmlFor="dup-radius" className="font-medium text-slate-600">
                Duplicate radius: <strong className="text-slate-900">{duplicateRadius} m</strong>
              </label>
              <input
                id="dup-radius"
                type="range"
                min={25}
                max={200}
                step={25}
                value={duplicateRadius}
                onChange={(e) => {
                  setDuplicateRadius(Number(e.target.value));
                  setIgnoreDuplicates(false);
                }}
                className="w-32 accent-teal-600"
              />
            </div>
          </section>

          {/* Duplicate Detection Alert Card */}
          {duplicateMatches.length > 0 && !ignoreDuplicates && (
            <section
              className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 shadow-sm"
              aria-live="polite"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div>
                  <h3 className="text-sm font-bold text-amber-950">
                    {duplicateMatches.length} possible duplicate
                    {duplicateMatches.length === 1 ? '' : 's'} nearby
                  </h3>
                  <p className="mt-0.5 text-xs text-amber-900/90">
                    Active matching issue{duplicateMatches.length === 1 ? '' : 's'} found within{' '}
                    {duplicateRadius} m (Haversine distance). Confirming boosts priority instead of splitting complaints.
                  </p>
                </div>
              </div>

              <div className="mt-3 space-y-2.5">
                {duplicateMatches.slice(0, 3).map((match) => {
                  const already = match.issue.confirmedBySessions.includes(sessionId);
                  return (
                    <div
                      key={match.issue.id}
                      className="rounded-xl border border-amber-200 bg-white p-3"
                    >
                      <div className="flex gap-2.5">
                        <img
                          src={match.issue.photoUrl}
                          alt={match.issue.title}
                          className="h-14 w-16 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                            <span className="font-bold text-amber-800">
                              {match.confidenceScore}% match · {formatDistance(match.distanceMeters)}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                              {match.compatibility === 'exact'
                                ? 'Same category'
                                : 'Related category'}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-slate-900">
                            {match.issue.title}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-slate-500">
                            {match.matchReason}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <CategoryBadge category={match.issue.category} compact />
                            <StatusBadge status={match.issue.status} />
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleConfirmExisting(match.issue.id)}
                        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {already
                          ? 'Add note/photo to this existing issue'
                          : 'Yes, same issue — confirm & add confirmation'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 space-y-2 border-t border-amber-200/80 pt-3">
                <input
                  type="text"
                  value={duplicateNote}
                  onChange={(e) => setDuplicateNote(e.target.value)}
                  placeholder="Optional note to attach when confirming..."
                  className="w-full rounded-lg border border-amber-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIgnoreDuplicates(true)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  This is a genuinely different issue — create separate report
                </button>
              </div>
            </section>
          )}

          {resolvedNearby.length > 0 && (
            <section className="rounded-2xl border border-sky-200 bg-sky-50/75 p-4">
              <div className="flex items-start gap-2.5">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-bold text-sky-950">
                    Previously resolved issue nearby (possible recurrence)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-sky-800">
                    {resolvedNearby[0].issue.title} ({formatDistance(resolvedNearby[0].distanceMeters)} away). You can reopen it to keep its history intact instead of filing a brand-new pin.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      await reopenIssue(
                        resolvedNearby[0].issue.id,
                        description.trim() || 'Issue recurred at the same spot.',
                      );
                      navigate('/my-reports');
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-800"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reopen {resolvedNearby[0].issue.id}
                  </button>
                </div>
              </div>
            </section>
          )}

          {duplicateMatches.length === 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              No matching active issues within {duplicateRadius} m. Ready to create a new report.
            </div>
          )}

          {/* Submit */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <button
              type="submit"
              disabled={submitting || (duplicateMatches.length > 0 && !ignoreDuplicates)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {submitting ? 'Submitting report…' : 'Confirm & Submit Issue'}
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Reports are never published automatically. Data saves locally in demo mode.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}
