import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_PRIORITY_WEIGHTS,
  type Issue,
  type PriorityWeights,
  type SavedPlan,
} from '../types/issue';
import { createSeedIssues } from '../data/seedIssues';

const STORAGE_KEY_ISSUES = 'shehrfix_demo_issues_v1';
const STORAGE_KEY_SESSION = 'shehrfix_demo_session_v1';
const STORAGE_KEY_SUBMITTED = 'shehrfix_demo_submitted_v1';
const STORAGE_KEY_PLAN = 'shehrfix_saved_plan_v1';
const STORAGE_KEY_WEIGHTS = 'shehrfix_priority_weights_v1';

export interface PersistedState {
  issues: Issue[];
  submittedIds: string[];
  savedPlan: SavedPlan | null;
  weights: PriorityWeights;
}

export interface IssueRepository {
  readonly mode: 'local-demo' | 'supabase';
  loadState(): Promise<PersistedState>;
  saveIssues(issues: Issue[]): Promise<void>;
  upsertIssue(issue: Issue): Promise<void>;
  resetDemo(seedIssues: Issue[]): Promise<void>;
}

export function getOrCreateSessionId(): string {
  try {
    let existing = localStorage.getItem(STORAGE_KEY_SESSION);
    if (!existing) {
      existing = `session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(STORAGE_KEY_SESSION, existing);
    }
    return existing;
  } catch {
    return 'session-memory-fallback';
  }
}

export function loadSubmittedIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SUBMITTED);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveSubmittedIds(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SUBMITTED, JSON.stringify(ids));
  } catch {
    // ignore quota issues
  }
}

export function loadSavedPlan(): SavedPlan | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PLAN);
    return raw ? (JSON.parse(raw) as SavedPlan) : null;
  } catch {
    return null;
  }
}

export function savePlanToLocal(plan: SavedPlan): void {
  try {
    localStorage.setItem(STORAGE_KEY_PLAN, JSON.stringify(plan));
  } catch {
    // ignore
  }
}

export function loadWeights(): PriorityWeights {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_WEIGHTS);
    return raw ? (JSON.parse(raw) as PriorityWeights) : { ...DEFAULT_PRIORITY_WEIGHTS };
  } catch {
    return { ...DEFAULT_PRIORITY_WEIGHTS };
  }
}

export function saveWeightsToLocal(weights: PriorityWeights): void {
  try {
    localStorage.setItem(STORAGE_KEY_WEIGHTS, JSON.stringify(weights));
  } catch {
    // ignore
  }
}

/**
 * Local browser-persistent demo adapter.
 * Zero external credentials required; deterministic seeding on first load or reset.
 */
export class LocalStorageAdapter implements IssueRepository {
  readonly mode = 'local-demo' as const;

  async loadState(): Promise<PersistedState> {
    let issues: Issue[] | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ISSUES);
      if (raw) {
        const parsed = JSON.parse(raw) as Issue[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          issues = parsed;
        }
      }
    } catch {
      issues = null;
    }

    if (!issues) {
      issues = createSeedIssues();
      await this.saveIssues(issues);
    }

    return {
      issues,
      submittedIds: loadSubmittedIds(),
      savedPlan: loadSavedPlan(),
      weights: loadWeights(),
    };
  }

  async saveIssues(issues: Issue[]): Promise<void> {
    try {
      localStorage.setItem(STORAGE_KEY_ISSUES, JSON.stringify(issues));
    } catch (err) {
      console.warn('LocalStorage write failed (storage may be full):', err);
    }
  }

  async upsertIssue(issue: Issue): Promise<void> {
    const current = await this.loadState();
    const idx = current.issues.findIndex((i) => i.id === issue.id);
    const updated =
      idx >= 0
        ? current.issues.map((i) => (i.id === issue.id ? issue : i))
        : [issue, ...current.issues];
    await this.saveIssues(updated);
  }

  async resetDemo(seedIssues: Issue[]): Promise<void> {
    try {
      localStorage.removeItem(STORAGE_KEY_SUBMITTED);
      localStorage.removeItem(STORAGE_KEY_PLAN);
      localStorage.removeItem(STORAGE_KEY_WEIGHTS);
    } catch {
      // ignore
    }
    await this.saveIssues(seedIssues);
  }
}

/**
 * Optional Supabase adapter activated only when both VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY are configured. Never uses privileged/service keys.
 */
export class SupabaseAdapter implements IssueRepository {
  readonly mode = 'supabase' as const;
  private client: SupabaseClient;
  private fallback = new LocalStorageAdapter();

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey);
  }

  async loadState(): Promise<PersistedState> {
    const { data, error } = await this.client
      .from('issues')
      .select('payload')
      .order('updated_at', { ascending: false });

    if (error || !data || data.length === 0) {
      console.warn('Supabase issues table empty or unavailable; using local fallback.', error);
      return this.fallback.loadState();
    }

    const issues = data.map((row: { payload: Issue }) => row.payload);
    return {
      issues,
      submittedIds: loadSubmittedIds(),
      savedPlan: loadSavedPlan(),
      weights: loadWeights(),
    };
  }

  async saveIssues(issues: Issue[]): Promise<void> {
    await this.fallback.saveIssues(issues);
    const rows = issues.map((issue) => ({
      id: issue.id,
      status: issue.status,
      category: issue.category,
      updated_at: issue.updatedAt,
      payload: issue,
    }));
    const { error } = await this.client.from('issues').upsert(rows, { onConflict: 'id' });
    if (error) {
      console.warn('Supabase bulk sync failed; data saved locally.', error);
    }
  }

  async upsertIssue(issue: Issue): Promise<void> {
    await this.fallback.upsertIssue(issue);
    const { error } = await this.client.from('issues').upsert(
      {
        id: issue.id,
        status: issue.status,
        category: issue.category,
        updated_at: issue.updatedAt,
        payload: issue,
      },
      { onConflict: 'id' },
    );
    if (error) {
      console.warn('Supabase upsert failed; data saved locally.', error);
    }
  }

  async resetDemo(seedIssues: Issue[]): Promise<void> {
    await this.fallback.resetDemo(seedIssues);
    try {
      await this.client.from('issues').delete().neq('id', '');
      await this.saveIssues(seedIssues);
    } catch (err) {
      console.warn('Supabase reset skipped:', err);
    }
  }
}

export function createRepository(): IssueRepository {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  if (url && anonKey && url.trim() !== '' && anonKey.trim() !== '') {
    return new SupabaseAdapter(url.trim(), anonKey.trim());
  }
  return new LocalStorageAdapter();
}
