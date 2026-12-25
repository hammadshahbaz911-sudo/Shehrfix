import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Map as MapIcon,
  List,
  PlusCircle,
  Users,
  MapPin,
  SlidersHorizontal,
  X,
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
import {
  CategoryBadge,
  DemoImageBadge,
  PriorityBadge,
  StatusBadge,
} from '../components/Badges';
import { formatRelativeTime } from '../lib/format';

export function CityMapPage() {
  const { issues, loading, selectedIssueId, setSelectedIssueId, getScore } = useApp();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<IssueStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityBand | 'all'>('all');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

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
      } else if (e.key.toLowerCase() === 'r' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        navigate('/report');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIssueId, setSelectedIssueId, navigate]);

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issues
      .filter((issue) => {
        if (categoryFilter !== 'all' && issue.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && issue.status !== statusFilter) return false;
        if (priorityFilter !== 'all' && getScore(issue).band !== priorityFilter) {
          return false;
        }
        if (q) {
          const hay = `${issue.title} ${issue.area} ${issue.id} ${issue.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => getScore(b).totalScore - getScore(a).totalScore);
  }, [issues, categoryFilter, statusFilter, priorityFilter, search, getScore]);

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  );

  const activeCount = useMemo(
    () => issues.filter((i) => i.status !== 'resolved').length,
    [issues],
  );
  const criticalOrHighCount = useMemo(
    () =>
      issues.filter((i) => {
        if (i.status === 'resolved') return false;
        const band = getScore(i).band;
        return band === 'critical' || band === 'high';
      }).length,
    [issues, getScore],
  );
  const resolvedCount = useMemo(
    () => issues.filter((i) => i.status === 'resolved').length,
    [issues],
  );

  const hasActiveFilters =
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    search.trim() !== '';

  function clearFilters() {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
  }

  return (
    <div className="flex h-full min-h-[540px] flex-col">
      {/* Compact Toolbar */}
      <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Search + Mobile Filter Toggle */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-md">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Karachi issues or areas... (press /)"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none sm:text-sm"
                aria-label="Search issues and areas"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFiltersMobile((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium lg:hidden ${
                hasActiveFilters
                  ? 'border-teal-500 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
              aria-label="Toggle filters"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>
          </div>

          {/* Desktop Filter Selects */}
          <div className="hidden items-center gap-2 lg:flex">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'all')}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              {Object.values(CATEGORY_META).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortLabel}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as IssueStatus | 'all')}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              {Object.entries(STATUS_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityBand | 'all')}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
              aria-label="Filter by priority"
            >
              <option value="all">All Priorities</option>
              {Object.entries(PRIORITY_BAND_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>

          {/* Right: Summary chips + Map/List Toggle */}
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1.5 text-[11px] xl:flex">
              <span className="rounded-lg bg-slate-100 px-2 py-1 font-medium text-slate-700 tabular-nums">
                {activeCount} active
              </span>
              <span className="rounded-lg bg-orange-50 px-2 py-1 font-medium text-orange-800 tabular-nums">
                {criticalOrHighCount} high/critical
              </span>
              <span className="rounded-lg bg-emerald-50 px-2 py-1 font-medium text-emerald-800 tabular-nums">
                {resolvedCount} resolved
              </span>
            </div>

            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5"
              role="group"
              aria-label="Switch between map and list views"
            >
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'map'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Mobile Filters */}
        {showFiltersMobile && (
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-3 lg:hidden">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as IssueCategory | 'all')}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
            >
              <option value="all">All Categories</option>
              {Object.values(CATEGORY_META).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortLabel}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as IssueStatus | 'all')}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
            >
              <option value="all">All Statuses</option>
              {Object.entries(STATUS_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityBand | 'all')}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 col-span-2 sm:col-span-1"
            >
              <option value="all">All Priorities</option>
              {Object.entries(PRIORITY_BAND_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Map / List + Side Detail Drawer */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {loading ? (
          <div className="flex flex-1 items-center justify-center bg-slate-100">
            <div className="text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600" />
              <p className="mt-3 text-xs font-medium text-slate-600">
                Loading Karachi civic issues…
              </p>
            </div>
          </div>
        ) : viewMode === 'map' ? (
          <div className="relative flex-1">
            <KarachiMap
              issues={filteredIssues}
              selectedIssueId={selectedIssueId}
              onSelectIssue={(id) => setSelectedIssueId(id)}
              onRequestListView={() => setViewMode('list')}
              getScoreNumber={(issue) => getScore(issue).totalScore}
            />

            {/* Floating Issue Counter & Prompt */}
            <div className="pointer-events-none absolute top-3 left-3 z-[400] flex flex-wrap items-center gap-2">
              <div className="pointer-events-auto rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-xs">
                Showing <span className="font-bold text-slate-900 tabular-nums">{filteredIssues.length}</span>{' '}
                fictional demo issue{filteredIssues.length === 1 ? '' : 's'} · click a pin for details
              </div>
              {filteredIssues.length === 0 && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="pointer-events-auto rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-navy-800"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>
        ) : (
          /* List View Fallback / Alternate View */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {filteredIssues.length === 0 ? (
              <div className="mx-auto max-w-md rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  No issues match your filters
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Try widening your search or clearing category/priority filters.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-4 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredIssues.map((issue) => {
                  const score = getScore(issue);
                  const isSelected = issue.id === selectedIssueId;
                  return (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => setSelectedIssueId(issue.id)}
                      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition-all hover:shadow-md focus-visible:outline-2 focus-visible:outline-teal-600 ${
                        isSelected
                          ? 'border-teal-600 ring-2 ring-teal-500/20'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="relative h-36 w-full overflow-hidden bg-slate-100">
                        <img
                          src={issue.photoUrl}
                          alt={issue.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        {issue.photoIsIllustration && (
                          <div className="absolute top-2 left-2">
                            <DemoImageBadge label="Demo illustration" />
                          </div>
                        )}
                        <div className="absolute right-2 bottom-2">
                          <PriorityBadge score={score.totalScore} band={score.band} />
                        </div>
                      </div>
                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryBadge category={issue.category} compact />
                          <StatusBadge status={issue.status} />
                        </div>
                        <h3 className="mt-2 line-clamp-2 text-sm font-bold text-slate-900">
                          {issue.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {issue.description}
                        </p>
                        <div className="mt-auto flex items-center justify-between pt-3 text-[11px] text-slate-500">
                          <span className="inline-flex min-w-0 items-center gap-1 truncate">
                            <MapPin className="h-3 w-3 shrink-0 text-teal-600" />
                            <span className="truncate">{issue.area}</span>
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-700">
                            <Users className="h-3 w-3" />
                            {issue.confirmationCount} · {formatRelativeTime(issue.createdAt)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Side Panel (Desktop) / Overlay Drawer (Mobile) */}
        {selectedIssue ? (
          <>
            <div
              className="fixed inset-0 z-[450] bg-slate-950/35 lg:hidden"
              onClick={() => setSelectedIssueId(null)}
              aria-hidden="true"
            />
            <div className="fixed inset-y-0 right-0 z-[500] w-full max-w-[420px] border-l border-slate-200 bg-white shadow-2xl lg:static lg:z-auto lg:w-[390px] lg:shrink-0 lg:shadow-none">
              <IssueDetailPanel
                issue={selectedIssue}
                onClose={() => setSelectedIssueId(null)}
              />
            </div>
          </>
        ) : (
          /* Subtle desktop overview rail when no pin is selected */
          viewMode === 'map' && (
            <aside className="hidden w-[320px] shrink-0 flex-col border-l border-slate-200 bg-white lg:flex">
              <div className="border-b border-slate-200 px-4 py-3.5">
                <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Top Active Issues
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Ranked by deterministic impact score (0–100)
                </p>
              </div>
              <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
                {filteredIssues.slice(0, 8).map((issue) => {
                  const score = getScore(issue);
                  return (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => setSelectedIssueId(issue.id)}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:bg-teal-50/50 focus-visible:outline-none"
                    >
                      <img
                        src={issue.photoUrl}
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-medium text-slate-500">
                            {issue.area}
                          </span>
                          <PriorityBadge score={score.totalScore} band={score.band} />
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-slate-900">
                          {issue.title}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-500">
                          <span>{CATEGORY_META[issue.category].shortLabel}</span>
                          <span>·</span>
                          <span>{issue.confirmationCount} confirmations</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="border-t border-slate-200 bg-slate-50 p-3.5">
                <button
                  type="button"
                  onClick={() => navigate('/report')}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
                >
                  <PlusCircle className="h-4 w-4" />
                  Report a Karachi Issue
                </button>
              </div>
            </aside>
          )
        )}
      </div>
    </div>
  );
}
