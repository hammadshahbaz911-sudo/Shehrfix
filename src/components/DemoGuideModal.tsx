import { X, ArrowRight, PlayCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';

const DEMO_STEPS = [
  {
    title: 'Explore the Karachi City Map',
    detail: '14 fictional seeded issues across North Nazimabad, Gulshan, Saddar, Liaquatabad & Naya Nazimabad.',
    path: '/',
    cta: 'Open Map',
  },
  {
    title: 'Report an issue & attach a sample photo',
    detail: 'Pick an illustrative sample or upload your own. Gemini analyzes live if configured; otherwise manual fallback is clearly labeled.',
    path: '/report',
    cta: 'Go to Report',
  },
  {
    title: 'Trigger duplicate detection (75m Haversine)',
    detail: 'Choose "Gulshan-e-Iqbal, Block 7" near the garbage pile, confirm the suggested duplicate, and watch confirmations increase live.',
    path: '/report',
    cta: 'Try Duplicate Match',
  },
  {
    title: 'Switch to Coordinator Role & inspect queue',
    detail: 'Use the Demo Role Switch in the top bar to open Command Center and inspect updated scores and confirmations.',
    path: '/admin',
    cta: 'Command Center',
    role: 'admin' as const,
  },
  {
    title: 'Run the Impact Planner (centerpiece)',
    detail: 'Slide daily task capacity from 3 to 2 tasks and watch ranked recommendations, reasons, and map highlights recalculate immediately.',
    path: '/planner',
    cta: 'Impact Planner',
    role: 'admin' as const,
  },
  {
    title: 'Resolve an issue with proof & verify citizen update',
    detail: 'Open any top issue, mark it resolved with after-photo proof, confirm it leaves the active plan, then check My Reports.',
    path: '/my-reports',
    cta: 'My Reports',
  },
];

export function DemoGuideModal() {
  const { demoGuideOpen, setDemoGuideOpen, setRole } = useApp();
  const navigate = useNavigate();

  if (!demoGuideOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-guide-title"
    >
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="sticky top-0 flex items-start justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <PlayCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 id="demo-guide-title" className="text-base font-bold text-slate-900">
                90-Second Judge Demo Guide
              </h2>
              <p className="text-xs text-slate-500">
                CodeStorm – Hack Day Karachi · Fictional demo data
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDemoGuideOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close demo guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ol className="divide-y divide-slate-100 px-6 py-2">
          {DEMO_STEPS.map((step, idx) => (
            <li key={step.title} className="flex items-start gap-3.5 py-3.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white tabular-nums">
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{step.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (step.role) setRole(step.role);
                  setDemoGuideOpen(false);
                  navigate(step.path);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
              >
                {step.cta}
                <ArrowRight className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ol>

        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 text-[11px] text-slate-500">
          ShehrFix is a hackathon prototype — not an official government service. All seeded reports, metrics, and illustrations are fictional demo data persisted locally in your browser.
        </div>
      </div>
    </div>
  );
}
