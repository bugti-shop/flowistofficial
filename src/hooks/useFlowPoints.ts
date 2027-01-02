import { useCallback, useEffect, useState } from 'react';
import { computeMoments, type ProgressMoments } from '@/lib/progressMoments';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { loadTodoItems } from '@/utils/todoItemsStorage';
import { loadHabits } from '@/utils/habitStorage';
import { loadNotesMetadataFromDB } from '@/utils/noteStorage';
import { loadPomodoroSessions } from '@/utils/pomodoroStorage';
import { FLOW_REWARD_PEAK_KEY, FLOW_REWARD_PICKS_KEY, flowPicksLeft, mergeFlowRewardPeak, normalizeFlowPicks, pickFlowReward } from '@/lib/flowRewards';
import type { AccentThemeId } from '@/utils/accentThemes';
import {
  computeFlow, dayKey, deriveFlowLedger, detectFlowFirsts, flowLedgersEqual, mergeFlowFirsts, mergeFlowLedger, normalizeFlowSettings, sealVacation,
  DEFAULT_FLOW_SETTINGS, FLOW_RULES, type FlowFirsts, type FlowLedger, type FlowSettings, type FlowSummary,
} from '@/lib/flowPoints';

export const FLOW_SETTINGS_KEY = 'flowPointsSettings';
export const FLOW_LEDGER_KEY = 'flowPointsLedger';
export const FLOW_FIRSTS_KEY = 'flowPointsFirsts';

interface FlowState { moments: ProgressMoments; settings: FlowSettings; summary: FlowSummary; firsts: FlowFirsts; rewardPeak: number; rewardPicks: AccentThemeId[]; ready: boolean }

let state: FlowState = { moments: computeMoments({}, DEFAULT_FLOW_SETTINGS, [], [], new Date()), settings: DEFAULT_FLOW_SETTINGS, summary: computeFlow({}, DEFAULT_FLOW_SETTINGS, new Date()), firsts: {}, rewardPeak: 0, rewardPicks: [], ready: false };
const listeners = new Set<(next: FlowState) => void>();
let running: Promise<void> | null = null;
let queued = false;
let listening = false;
/** Which goals were already met, so a celebration fires once, only when a goal is reached in this session. */
let seen: { day: string; daily: boolean; weekly: boolean; firsts: number } | null = null;

const publish = (next: FlowState) => { state = next; listeners.forEach(listener => listener(next)); };

const celebrate = (summary: FlowSummary, settings: FlowSettings, today: string, firstCount: number) => {
  const previous = seen;
  seen = { day: today, daily: summary.daily.met, weekly: summary.weekly.met, firsts: firstCount };
  if (!previous || previous.day !== today || !settings.enabled || !settings.celebrations) return;
  // Ordinary toasts are switched off app-wide, so the celebration is its own small banner (FlowGoalCelebration).
  const announce = (goal: 'daily' | 'weekly' | 'feature', points: number) => window.dispatchEvent(new CustomEvent('flowGoalReached', { detail: { goal, points } }));
  if (summary.weekly.met && !previous.weekly) announce('weekly', FLOW_RULES.weeklyGoal);
  else if (summary.daily.met && !previous.daily) announce('daily', FLOW_RULES.dailyGoal);
  else if (firstCount > previous.firsts) announce('feature', (firstCount - previous.firsts) * FLOW_RULES.firstUse);
};

const run = async () => {
  const now = new Date();
  const today = dayKey(now);
  const [rawSettings, stored, storedFirsts, tasks, habits, notes, storedPeak, storedPicks] = await Promise.all([
    getSetting<unknown>(FLOW_SETTINGS_KEY, null),
    getSetting<FlowLedger | null>(FLOW_LEDGER_KEY, null),
    getSetting<FlowFirsts | null>(FLOW_FIRSTS_KEY, null),
    loadTodoItems(),
    loadHabits().catch(() => []),
    loadNotesMetadataFromDB().catch(() => []),
    getSetting<unknown>(FLOW_REWARD_PEAK_KEY, null),
    getSetting<unknown>(FLOW_REWARD_PICKS_KEY, null),
  ]);
  const settings = normalizeFlowSettings(rawSettings);
  const activity = { habits, notes, focus: loadPomodoroSessions() };
  const firsts = mergeFlowFirsts(storedFirsts, detectFlowFirsts(tasks, activity), today);
  if (JSON.stringify(firsts) !== JSON.stringify(storedFirsts || {})) await setSetting(FLOW_FIRSTS_KEY, firsts);
  const merged = mergeFlowLedger(stored, deriveFlowLedger(tasks, settings, now, { ...activity, firsts }), today);
  if (!stored || !flowLedgersEqual(stored, merged)) await setSetting(FLOW_LEDGER_KEY, merged);
  const summary = computeFlow(merged, settings, now);
  const rewardPeak = mergeFlowRewardPeak(storedPeak, summary.peakPoints);
  if (storedPeak !== rewardPeak) await setSetting(FLOW_REWARD_PEAK_KEY, rewardPeak);
  celebrate(summary, settings, today, Object.keys(firsts).length);
  publish({ moments: computeMoments(merged, settings, tasks, notes, now), settings, summary, firsts, rewardPeak, rewardPicks: normalizeFlowPicks(storedPicks), ready: true });
};

/** Recomputes Flow Points from the stored tasks; calls made while one is running collapse into a single follow-up. */
export const refreshFlowPoints = (): Promise<void> => {
  if (running) { queued = true; return running; }
  running = run().catch(error => { console.warn('[FlowPoints] refresh failed:', error); }).finally(() => {
    running = null;
    if (queued) { queued = false; void refreshFlowPoints(); }
  });
  return running;
};

export const saveFlowSettings = async (patch: Partial<FlowSettings>): Promise<void> => {
  const now = new Date();
  const current = normalizeFlowSettings(await getSetting<unknown>(FLOW_SETTINGS_KEY, null));
  const next = normalizeFlowSettings({ ...current, ...patch });
  if (next.vacation && !current.vacation) next.vacationSince = dayKey(now);
  if (!next.vacation && current.vacation) {
    const ledger = await getSetting<FlowLedger | null>(FLOW_LEDGER_KEY, null);
    await setSetting(FLOW_LEDGER_KEY, sealVacation(ledger || {}, current, now));
  }
  await setSetting(FLOW_SETTINGS_KEY, next);
  await refreshFlowPoints();
};

/** Spends one unused level choice on the tapped color and keeps it for good; false when no choice is left. */
export const unlockFlowReward = async (accent: string): Promise<boolean> => {
  await refreshFlowPoints();
  const next = pickFlowReward(state.rewardPeak, await getSetting<unknown>(FLOW_REWARD_PICKS_KEY, null), accent);
  if (!next) return false;
  await setSetting(FLOW_REWARD_PICKS_KEY, next);
  publish({ ...state, rewardPicks: next });
  return true;
};

const startListening = () => {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  const refresh = () => { void refreshFlowPoints(); };
  for (const name of ['tasksUpdated', 'tasksRestored', 'settingsUpdated', 'habitsUpdated', 'notesUpdated', 'notesRestored', 'pomodoro:session']) window.addEventListener(name, refresh);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
};

export const useFlowPoints = () => {
  const [current, setCurrent] = useState(state);
  useEffect(() => {
    listeners.add(setCurrent);
    startListening();
    void refreshFlowPoints();
    return () => { listeners.delete(setCurrent); };
  }, []);
  const update = useCallback((patch: Partial<FlowSettings>) => saveFlowSettings(patch), []);
  return { ...current, rewardAccents: current.rewardPicks, picksLeft: flowPicksLeft(current.rewardPeak, current.rewardPicks), update };
};
