import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Map,
  PlusCircle,
  FileText,
  LayoutDashboard,
  Sparkles,
  PlayCircle,
  RotateCcw,
  Shield,
  User,
  Database,
} from 'lucide-react';
import { Logo } from './Logo';
import { useApp } from '../context/AppContext';
import { ConfirmDialog } from './ConfirmDialog';
import { DemoGuideModal } from './DemoGuideModal';
import { ToastContainer } from './ToastContainer';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: typeof Map;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'City Map', shortLabel: 'Map', icon: Map },
  { to: '/report', label: 'Report Issue', shortLabel: 'Report', icon: PlusCircle },
  { to: '/my-reports', label: 'My Reports', shortLabel: 'Reports', icon: FileText },
  {
    to: '/admin',
    label: 'Command Center',
    shortLabel: 'Admin',
    icon: LayoutDashboard,
  },
  {
    to: '/planner',
    label: 'Impact Planner',
    shortLabel: 'Planner',
    icon: Sparkles,
    badge: 'Core',
  },
];

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Karachi Civic Map',
    subtitle: 'From scattered complaints to smarter city action',
  },
  '/report': {
    title: 'Report an Issue',
    subtitle: 'Photo triage, nearby duplicate matching & impact details',
  },
  '/my-reports': {
    title: 'My Reports',
    subtitle: 'Submitted & confirmed issues in this demo session',
  },
  '/admin': {
    title: 'Command Center',
    subtitle: 'Prioritized review queue & status management (demo role)',
  },
  '/planner': {
    title: 'Impact Planner',
    subtitle: 'Deterministic resource planning under limited daily capacity',
  },
};

export function Layout({ children }: { children: ReactNode }) {
  const {
    role,
    setRole,
    storageMode,
    backendHealth,
    myReportIssues,
    setDemoGuideOpen,
    resetDemoData,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const meta = ROUTE_TITLES[location.pathname] ?? ROUTE_TITLES['/'];

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#f4f6f9]">
      {/* Slim Desktop Midnight Navy Sidebar */}
      <aside className="hidden w-[228px] shrink-0 flex-col bg-navy-900 text-slate-200 lg:flex">
        <div className="flex h-16 items-center px-5">
          <Logo />
        </div>

        <nav className="mt-2 flex-1 space-y-1 px-3" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `group flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-teal-400 ${
                    isActive
                      ? 'bg-teal-600/20 text-white ring-1 ring-teal-500/35'
                      : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 text-teal-400" />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="rounded-md bg-teal-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300">
                    {item.badge}
                  </span>
                )}
                {item.to === '/my-reports' && myReportIssues.length > 0 && (
                  <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 tabular-nums">
                    {myReportIssues.length}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Prototype Status Card */}
        <div className="mx-3 mb-3 space-y-2.5 rounded-xl border border-white/10 bg-navy-950/60 p-3 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-slate-200">
            <Database className="h-3.5 w-3.5 text-teal-400" />
            <span>
              {storageMode === 'supabase' ? 'Supabase Connected' : 'Local Demo Mode'}
            </span>
          </div>
          <p className="leading-relaxed text-slate-400">
            {backendHealth.geminiConfigured
              ? `Gemini live (${backendHealth.model ?? 'configured'})`
              : 'Manual AI fallback active (no API key).'}
          </p>
          <div className="flex flex-col gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setDemoGuideOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/15"
            >
              <PlayCircle className="h-3.5 w-3.5 text-teal-300" />
              90-Sec Demo Guide
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-white/5 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Reset demo data
            </button>
          </div>
        </div>

        <div className="border-t border-white/10 px-4 py-3 text-[10px] leading-snug text-slate-500">
          Hackathon prototype · Fictional Karachi data · Not an official govt. service
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 lg:hidden">
              <Logo compact size="sm" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Mobile Demo Guide Trigger */}
            <button
              type="button"
              onClick={() => setDemoGuideOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open Demo Guide"
            >
              <PlayCircle className="h-4 w-4 text-teal-600" />
            </button>

            {/* Clearly Labeled Demo Role Switch */}
            <div
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5"
              role="group"
              aria-label="Demo role switch (not production authentication)"
              title="Demo role switch — simulates citizen vs coordinator views"
            >
              <button
                type="button"
                onClick={() => setRole('citizen')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  role === 'citizen'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Citizen</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  role === 'admin'
                    ? 'bg-navy-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Coordinator</span>
              </button>
            </div>

            {location.pathname !== '/report' && (
              <button
                type="button"
                onClick={() => navigate('/report')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:px-3.5"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Report Issue</span>
                <span className="sm:hidden">Report</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable/Fixed Page Container */}
        <main className="min-h-0 flex-1 overflow-auto pb-16 lg:pb-0">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="fixed right-0 bottom-0 left-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-1 lg:hidden"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-semibold transition-colors ${
                    isActive ? 'text-teal-700' : 'text-slate-500'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <DemoGuideModal />
      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset demo data?"
        description="This clears any reports, confirmations, status updates, and saved plans created in this browser session and restores the 14 deterministic fictional Karachi demo issues."
        confirmLabel="Reset Data"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          void resetDemoData();
        }}
      />
      <ToastContainer />
    </div>
  );
}
