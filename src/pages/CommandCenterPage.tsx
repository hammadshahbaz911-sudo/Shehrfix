import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shield,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Activity,
  Users,
  Sparkles,
  Download,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  CATEGORY_META,
  STATUS_META,
  PRIORITY_BAND_META,
  type IssueCategory,
  type IssueStatus,
  type PriorityBand,
} from '../types/issue';
import { useApp } from '../context/AppContext';
import { KarachiMap } from '../components/KarachiMap';
import { IssueDetailPanel } from '../components/IssueDetailPanel';
import { CategoryBadge, PriorityBadge, StatusBadge } from '../components/Badges';
import { formatRelativeTime } from '../lib/format';
import { buildIssuesCsv, downloadCsv } from '../lib/export';

export function CommandCenterPage() {
  const {
    issues,
    role,
    setRole,
    selectedIssueId,
    setSelectedIssueId,
    getScore,
    pushToast,
  } = useApp();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<IssueStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityBand | 'all'>('all');

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && selectedIssueId) {
        setSelectedIssueId(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIssueId, setSelectedIssueId]);

  const stats = useMemo(() => {
    const active = issues.filter((i) => i.status !== 'resolved');
    const highPriority = active.filter((i) => {
      const band = getScore(i).band;
      return band === 'critical' || band === 'high';
    });
    const inProgress = issues.filter((i) => i.status === 'in_progress');
    const resolved = issues.filter((i) => i.status === 'resolved');
    return {
      active: active.length,
      highPriority: highPriority.length,
      inProgress: inProgress.length,
      resolved: resolved.length,
    };
  }, [issues, getScore]);

  const queue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issues
      .filter((issue) => {
        if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && issue.status !== statusFilter) return false;
        if (priorityFilter !== 'all' && getScore(issue).band !== priorityFilter) {
          return false;
        }
        if (q) {
          const hay = `${issue.id} ${issue.title} ${issue.area}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Put resolved items at bottom, otherwise sort by priority score desc
        if (a.status === 'resolved' && b.status !== 'resolved') return 1;
        if (a.status !== 'resolved' && b.status === 'resolved') return -1;
        return getScore(b).totalScore - getScore(a).totalScore;
      });
  }, [issues, categoryFilter, statusFilter, priorityFilter, search, getScore]);

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  );

  return (
    <div className="flex h-full min-h-[540px] overflow-hidden">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Transparent Demo Role Banner */}
          {role !== 'admin' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  You are previewing Command Center in <strong>Citizen demo role</strong>. Switch to Coordinator demo role to unlock status updates & resolution proof controls.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className="shrink-0 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800"
              >
                Switch to Coordinator Role
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-teal-600" />
                <span>
                  <strong className="text-slate-900">Demo Coordinator Role active</strong> — not production authentication. All status updates sync live to citizen views.
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open Impact Planner
              </button>
            </div>
          )}

          {/* Compact KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Total Active</span>
                <Activity className="h-4 w-4 text-navy-700" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {stats.active}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Excluding resolved</p>
            </div>

            <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-orange-800">
                <span className="text-xs font-medium">High / Critical</span>
                <AlertTriangle className="h-4 w-4 text-orange-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-orange-950 tabular-nums">
                {stats.highPriority}
              </p>
              <p className="mt-0.5 text-[11px] text-orange-700">Score 60+ out of 100</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">In Progress</span>
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {stats.inProgress}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">Active work items</p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-emerald-800">
                <span className="text-xs font-medium">Resolved</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-950 tabular-nums">
                {stats.resolved}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-700">Removed from plan</p>
            </div>
          </div>

          {/* Interactive Map Strip */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
              <h2 className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                Live Operations Map
              </h2>
              <span className="text-[11px] text-slate-500">
                Click a marker to review & update status
              </span>
            </div>
            <div className="h-[260px]">
              <KarachiMap
                issues={queue}
                selectedIssueId={selectedIssueId}
                onSelectIssue={(id) => setSelectedIssueId(id)}
                getScoreNumber={(issue) => getScore(issue).totalScore}
              />
            </div>
          </div>

          {/* Prioritized Issue Queue */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Prioritized Issue Queue ({queue.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Sorted by deterministic 0–100 priority score · click any row for drawer
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ID, title, area... (/)"
                    className="h-8 w-44 rounded-lg border border-slate-200 bg-slate-50 pr-2.5 pl-8 text-xs focus:border-teal-600 focus:bg-white focus:outline-none sm:w-52"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const csv = buildIssuesCsv(
                      queue.map((issue) => ({ issue, priority: getScore(issue) })),
                    );
                    downloadCsv(`shehrfix-queue-${new Date().toISOString().slice(0, 10)}.csv`, csv);
                    pushToast({
                      type: 'success',
                      title: 'CSV exported',
                      description: `Downloaded ${queue.length} queued issues.`,
                    });
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  title="Export filtered issue queue as CSV"
                >
                  <Download className="h-3.5 w-3.5 text-teal-600" />
                  CSV
                </button>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'all')}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
                >
                  <option value="all">Category: All</option>
                  {Object.values(CATEGORY_META).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortLabel}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as IssueStatus | 'all')}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
                >
                  <option value="all">Status: All</option>
                  {Object.entries(STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as PriorityBand | 'all')}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
                >
                  <option value="all">Priority: All</option>
                  {Object.entries(PRIORITY_BAND_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    <th className="px-4 py-2.5">Issue</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-center">Confirms</th>
                    <th className="px-3 py-2.5">Priority</th>
                    <th className="px-4 py-2.5">Reason Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {queue.map((issue) => {
                    const score = getScore(issue);
                    const isSelected = issue.id === selectedIssueId;
                    return (
                      <tr
                        key={issue.id}
                        onClick={() => setSelectedIssueId(issue.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-teal-50/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={issue.photoUrl}
                              alt=""
                              className="h-10 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                            />
                            <div className="min-w-0 max-w-[240px]">
                              <p className="truncate font-semibold text-slate-900">
                                {issue.title}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {issue.area} · {formatRelativeTime(issue.createdAt)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <CategoryBadge category={issue.category} compact />
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={issue.status} />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                            <Users className="h-3 w-3 text-slate-400" />
                            {issue.confirmationCount}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <PriorityBadge score={score.totalScore} band={score.band} />
                        </td>
                        <td className="max-w-[230px] px-4 py-3 text-[11px] text-slate-600">
                          <p className="line-clamp-2">{score.summaryReason}</p>
                        </td>
                      </tr>
                    );
                  })}
                  {queue.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-10 text-center text-xs text-slate-500"
                      >
                        No issues match the current filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      {/* Side Drawer */}
      {selectedIssue && (
        <>
          <div
            className="fixed inset-0 z-[450] bg-slate-950/35 lg:hidden"
            onClick={() => setSelectedIssueId(null)}
            aria-hidden="true"
          />
          <div className="fixed inset-y-0 right-0 z-[500] w-full max-w-[420px] border-l border-slate-200 bg-white shadow-2xl lg:static lg:z-auto lg:w-[400px] lg:shrink-0 lg:shadow-none">
            <IssueDetailPanel
              issue={selectedIssue}
              onClose={() => setSelectedIssueId(null)}
            />
          </div>
        </>
      )}
    </div>
  );
}
