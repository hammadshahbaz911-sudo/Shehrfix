import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_PRIORITY_WEIGHTS,
  type ImpactDetails,
  type Issue,
  type IssueStatus,
  type NewIssueInput,
  type PriorityWeights,
  type SavedPlan,
  type UserRole,
} from '../types/issue';
import { createSeedIssues } from '../data/seedIssues';
import { generateIssueId } from '../lib/format';
import {
  createRepository,
  getOrCreateSessionId,
  savePlanToLocal,
  saveSubmittedIds,
  saveWeightsToLocal,
} from '../lib/storage';
import { checkBackendHealth, type BackendHealth } from '../lib/aiClient';
import { calculatePriority } from '../lib/priority';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

interface AppContextValue {
  issues: Issue[];
  loading: boolean;
  storageMode: 'local-demo' | 'supabase';
  sessionId: string;
  role: UserRole;
  setRole: (role: UserRole) => void;
  submittedIds: string[];
  myReportIssues: Issue[];
  weights: PriorityWeights;
  setWeights: (weights: PriorityWeights) => void;
  savedPlan: SavedPlan | null;
  savePlan: (plan: SavedPlan) => void;
  backendHealth: BackendHealth;
  selectedIssueId: string | null;
  setSelectedIssueId: (id: string | null) => void;
  demoGuideOpen: boolean;
  setDemoGuideOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  createIssue: (input: NewIssueInput) => Promise<Issue>;
  confirmIssue: (issueId: string, note?: string, photoUrl?: string, photoIsIllustration?: boolean) => Promise<boolean>;
  updateIssueStatus: (
    issueId: string,
    status: IssueStatus,
    note?: string,
    resolution?: { photoUrl?: string; notes?: string; isIllustration?: boolean },
  ) => Promise<void>;
  toggleVerifyImpact: (issueId: string) => Promise<void>;
  updateIssueImpact: (
    issueId: string,
    updates: Partial<Omit<ImpactDetails, 'verifiedByAdmin'>> & { verifiedByAdmin?: boolean },
    note?: string,
  ) => Promise<void>;
  confirmResolution: (issueId: string) => Promise<void>;
  reopenIssue: (issueId: string, reason: string) => Promise<void>;
  resetDemoData: () => Promise<void>;
  getScore: (issue: Issue) => ReturnType<typeof calculatePriority>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const repository = useMemo(() => createRepository(), []);
  const sessionId = useMemo(() => getOrCreateSessionId(), []);

  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [role, setRoleState] = useState<UserRole>('citizen');
  const [submittedIds, setSubmittedIds] = useState<string[]>([]);
  const [weights, setWeightsState] = useState<PriorityWeights>({
    ...DEFAULT_PRIORITY_WEIGHTS,
  });
  const [savedPlan, setSavedPlan] = useState<SavedPlan | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [demoGuideOpen, setDemoGuideOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [backendHealth, setBackendHealth] = useState<BackendHealth>({
    ok: false,
    geminiConfigured: false,
    model: null,
  });

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const state = await repository.loadState();
      if (!active) return;
      setIssues(state.issues);
      setSubmittedIds(state.submittedIds);
      setSavedPlan(state.savedPlan);
      setWeightsState(state.weights);
      setLoading(false);
    })();

    const controller = new AbortController();
    checkBackendHealth(controller.signal).then((health) => {
      if (active) setBackendHealth(health);
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [repository]);

  const setRole = useCallback(
    (nextRole: UserRole) => {
      setRoleState(nextRole);
      pushToast({
        type: 'info',
        title:
          nextRole === 'admin'
            ? 'Switched to Coordinator Demo Role'
            : 'Switched to Citizen Demo Role',
        description:
          nextRole === 'admin'
            ? 'Demo role switch active — review, plan, and resolve controls unlocked.'
            : 'Viewing public Karachi civic experience.',
      });
    },
    [pushToast],
  );

  const persistIssues = useCallback(
    async (next: Issue[]) => {
      setIssues(next);
      await repository.saveIssues(next);
    },
    [repository],
  );

  const setWeights = useCallback(
    (next: PriorityWeights) => {
      setWeightsState(next);
      saveWeightsToLocal(next);
    },
    [],
  );

  const savePlan = useCallback(
    (plan: SavedPlan) => {
      setSavedPlan(plan);
      savePlanToLocal(plan);
      pushToast({
        type: 'success',
        title: 'Impact plan saved',
        description: `${plan.selectedIssueIds.length} task${plan.selectedIssueIds.length === 1 ? '' : 's'} saved for today's demo queue.`,
      });
    },
    [pushToast],
  );

  const createIssue = useCallback(
    async (input: NewIssueInput): Promise<Issue> => {
      const now = new Date().toISOString();
      const newIssue: Issue = {
        id: generateIssueId(issues.length),
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category,
        latitude: input.latitude,
        longitude: input.longitude,
        area: input.area.trim(),
        photoUrl: input.photoUrl,
        photoIsIllustration: input.photoIsIllustration,
        createdAt: now,
        updatedAt: now,
        status: 'reported',
        confirmationCount: 1,
        confirmedBySessions: [sessionId],
        createdBySession: sessionId,
        impact: {
          ...input.impact,
          verifiedByAdmin: false,
        },
        isDemo: false,
        statusHistory: [
          {
            status: 'reported',
            timestamp: now,
            actor: 'citizen',
            note: 'Submitted by citizen in current demo session.',
          },
        ],
        communityNotes: [],
      };

      const nextIssues = [newIssue, ...issues];
      await persistIssues(nextIssues);

      const nextSubmitted = Array.from(new Set([newIssue.id, ...submittedIds]));
      setSubmittedIds(nextSubmitted);
      saveSubmittedIds(nextSubmitted);

      setSelectedIssueId(newIssue.id);
      pushToast({
        type: 'success',
        title: 'Issue reported successfully',
        description: `${newIssue.id} added to the Karachi map and Impact Planner.`,
      });
      return newIssue;
    },
    [issues, persistIssues, pushToast, sessionId, submittedIds],
  );

  const confirmIssue = useCallback(
    async (
      issueId: string,
      note?: string,
      photoUrl?: string,
      photoIsIllustration?: boolean,
    ): Promise<boolean> => {
      const target = issues.find((i) => i.id === issueId);
      if (!target) return false;

      if (target.confirmedBySessions.includes(sessionId)) {
        // Allow adding supplemental note even if already confirmed, but don't double-count confirmation
        if (note?.trim() || photoUrl) {
          const now = new Date().toISOString();
          const updated = issues.map((item) =>
            item.id === issueId
              ? {
                  ...item,
                  updatedAt: now,
                  communityNotes: [
                    ...item.communityNotes,
                    {
                      id: `note-${Date.now()}`,
                      sessionId,
                      text: note?.trim() || 'Additional photo evidence attached.',
                      photoUrl,
                      photoIsIllustration,
                      createdAt: now,
                    },
                  ],
                }
              : item,
          );
          await persistIssues(updated);
          pushToast({
            type: 'info',
            title: 'Added details to issue',
            description: 'Your confirmation was already counted for this session.',
          });
          return true;
        }

        pushToast({
          type: 'info',
          title: 'Already confirmed',
          description: 'You already confirmed this issue from this demo session.',
        });
        return false;
      }

      const now = new Date().toISOString();
      const updated = issues.map((item) => {
        if (item.id !== issueId) return item;
        const extraNotes =
          note?.trim() || photoUrl
            ? [
                ...item.communityNotes,
                {
                  id: `note-${Date.now()}`,
                  sessionId,
                  text: note?.trim() || 'Confirmed with additional photo.',
                  photoUrl,
                  photoIsIllustration,
                  createdAt: now,
                },
              ]
            : item.communityNotes;

        return {
          ...item,
          confirmationCount: item.confirmationCount + 1,
          confirmedBySessions: [...item.confirmedBySessions, sessionId],
          updatedAt: now,
          communityNotes: extraNotes,
        };
      });

      await persistIssues(updated);

      const nextSubmitted = Array.from(new Set([issueId, ...submittedIds]));
      setSubmittedIds(nextSubmitted);
      saveSubmittedIds(nextSubmitted);

      pushToast({
        type: 'success',
        title: 'Confirmation recorded',
        description: `${target.id} now has ${target.confirmationCount + 1} confirmations. Priority updated live.`,
      });
      return true;
    },
    [issues, persistIssues, pushToast, sessionId, submittedIds],
  );

  const updateIssueStatus = useCallback(
    async (
      issueId: string,
      status: IssueStatus,
      note?: string,
      resolution?: { photoUrl?: string; notes?: string; isIllustration?: boolean },
    ) => {
      const now = new Date().toISOString();
      const updated = issues.map((item) => {
        if (item.id !== issueId) return item;
        const defaultNote =
          status === 'resolved'
            ? resolution?.notes?.trim() || 'Marked resolved by coordinator (demo action).'
            : `Status moved to ${status.replace('_', ' ')} by coordinator.`;

        return {
          ...item,
          status,
          updatedAt: now,
          resolvedAt: status === 'resolved' ? now : undefined,
          resolutionPhotoUrl:
            status === 'resolved'
              ? resolution?.photoUrl || item.resolutionPhotoUrl
              : item.resolutionPhotoUrl,
          resolutionPhotoIsIllustration:
            status === 'resolved' && resolution?.photoUrl
              ? Boolean(resolution.isIllustration)
              : item.resolutionPhotoIsIllustration,
          resolutionNotes:
            status === 'resolved'
              ? resolution?.notes?.trim() || item.resolutionNotes
              : item.resolutionNotes,
          citizenResolutionConfirmed:
            status === 'resolved' ? false : item.citizenResolutionConfirmed,
          statusHistory: [
            ...item.statusHistory,
            {
              status,
              timestamp: now,
              actor: 'admin' as const,
              note: note?.trim() || defaultNote,
            },
          ],
        };
      });

      await persistIssues(updated);
      pushToast({
        type: 'success',
        title: status === 'resolved' ? 'Issue marked resolved' : 'Status updated',
        description:
          status === 'resolved'
            ? `${issueId} removed from active Impact Planner queue.`
            : `${issueId} moved to ${status.replace('_', ' ')}.`,
      });
    },
    [issues, persistIssues, pushToast],
  );

  const toggleVerifyImpact = useCallback(
    async (issueId: string) => {
      const now = new Date().toISOString();
      const updated = issues.map((item) =>
        item.id === issueId
          ? {
              ...item,
              updatedAt: now,
              impact: {
                ...item.impact,
                verifiedByAdmin: !item.impact.verifiedByAdmin,
              },
            }
          : item,
      );
      await persistIssues(updated);
      pushToast({
        type: 'info',
        title: 'Verification flag updated',
        description: 'Impact details verification status persisted.',
      });
    },
    [issues, persistIssues, pushToast],
  );

  const updateIssueImpact = useCallback(
    async (
      issueId: string,
      updates: Partial<Omit<ImpactDetails, 'verifiedByAdmin'>> & { verifiedByAdmin?: boolean },
      note?: string,
    ) => {
      const now = new Date().toISOString();
      const updated = issues.map((item) => {
        if (item.id !== issueId) return item;
        const nextImpact: ImpactDetails = {
          ...item.impact,
          ...updates,
          verifiedByAdmin: updates.verifiedByAdmin ?? true,
        };
        return {
          ...item,
          updatedAt: now,
          impact: nextImpact,
          statusHistory: [
            ...item.statusHistory,
            {
              status: item.status,
              timestamp: now,
              actor: 'admin' as const,
              note:
                note?.trim() ||
                `Coordinator reviewed and adjusted impact (Severity ${nextImpact.severity}/5).`,
            },
          ],
        };
      });
      await persistIssues(updated);
      pushToast({
        type: 'success',
        title: 'Verified impact updated',
        description: 'Priority score and Impact Planner recalculated live.',
      });
    },
    [issues, persistIssues, pushToast],
  );

  const confirmResolution = useCallback(
    async (issueId: string) => {
      const now = new Date().toISOString();
      const updated = issues.map((item) =>
        item.id === issueId
          ? {
              ...item,
              updatedAt: now,
              citizenResolutionConfirmed: true,
              statusHistory: [
                ...item.statusHistory,
                {
                  status: 'resolved' as const,
                  timestamp: now,
                  actor: 'citizen' as const,
                  note: 'Citizen confirmed the issue looks resolved.',
                },
              ],
            }
          : item,
      );
      await persistIssues(updated);
      pushToast({
        type: 'success',
        title: 'Resolution confirmed',
        description: 'Thank you for verifying this fix.',
      });
    },
    [issues, persistIssues, pushToast],
  );

  const reopenIssue = useCallback(
    async (issueId: string, reason: string) => {
      const now = new Date().toISOString();
      const updated = issues.map((item) =>
        item.id === issueId
          ? {
              ...item,
              status: 'reported' as const,
              updatedAt: now,
              resolvedAt: undefined,
              citizenResolutionConfirmed: false,
              statusHistory: [
                ...item.statusHistory,
                {
                  status: 'reported' as const,
                  timestamp: now,
                  actor: 'citizen' as const,
                  note: `Reopened by citizen: ${reason.trim() || 'Issue remains unresolved.'}`,
                  reopened: true,
                },
              ],
            }
          : item,
      );
      await persistIssues(updated);
      pushToast({
        type: 'info',
        title: 'Issue reopened',
        description: `${issueId} is back in the active queue and Impact Planner.`,
      });
    },
    [issues, persistIssues, pushToast],
  );

  const resetDemoData = useCallback(async () => {
    const seeded = createSeedIssues();
    await repository.resetDemo(seeded);
    setIssues(seeded);
    setSubmittedIds([]);
    setSavedPlan(null);
    setWeightsState({ ...DEFAULT_PRIORITY_WEIGHTS });
    setSelectedIssueId(null);
    pushToast({
      type: 'success',
      title: 'Demo data reset',
      description: 'Restored 14 deterministic fictional Karachi issues.',
    });
  }, [pushToast, repository]);

  const myReportIssues = useMemo(() => {
    const idSet = new Set(submittedIds);
    return issues.filter(
      (i) =>
        idSet.has(i.id) ||
        i.createdBySession === sessionId ||
        i.confirmedBySessions.includes(sessionId),
    );
  }, [issues, sessionId, submittedIds]);

  const getScore = useCallback(
    (issue: Issue) => calculatePriority(issue, weights),
    [weights],
  );

  const value: AppContextValue = {
    issues,
    loading,
    storageMode: repository.mode,
    sessionId,
    role,
    setRole,
    submittedIds,
    myReportIssues,
    weights,
    setWeights,
    savedPlan,
    savePlan,
    backendHealth,
    selectedIssueId,
    setSelectedIssueId,
    demoGuideOpen,
    setDemoGuideOpen,
    toasts,
    pushToast,
    dismissToast,
    createIssue,
    confirmIssue,
    updateIssueStatus,
    toggleVerifyImpact,
    updateIssueImpact,
    confirmResolution,
    reopenIssue,
    resetDemoData,
    getScore,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider.');
  }
  return ctx;
}
