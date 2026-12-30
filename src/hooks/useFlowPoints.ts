import { useCallback, useEffect, useState } from 'react';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { loadTodoItems } from '@/utils/todoItemsStorage';
import {
  computeFlow, dayKey, deriveFlowLedger, flowLedgersEqual, mergeFlowLedger, normalizeFlowSettings, sealVacation,
  DEFAULT_FLOW_SETTINGS, FLOW_RULES, type FlowLedger, type FlowSettings, type FlowSummary,
} from '@/lib/flowPoints';

export const FLOW_SETTINGS_KEY = 'flowPointsSettings';
export const FLOW_LEDGER_KEY = 'flowPointsLedger';

interface FlowState { settings: FlowSettings; summary: FlowSummary; ready: boolean }

let state: FlowState = { settings: DEFAULT_FLOW_SETTINGS, summary: computeFlow({}, DEFAULT_FLOW_SETTINGS, new Date()), ready: false };
const listeners = new Set<(next: FlowState) => void>();
let running: Promise<void> | null = null;
let queued = false;
let listening = false;
/** Which goals were already met, so a celebration fires once, only when a goal is reached in this session. */
let seen: { day: string; daily: boolean; weekly: boolean } | null = null;

const publish = (next: FlowState) => { state = next; listeners.forEach(listener => listener(next)); };

const celebrate = (summary: FlowSummary, settings: FlowSettings, today: string) => {
  const previous = seen;
  seen = { day: today, daily: summary.daily.met, weekly: summary.weekly.met };
  if (!previous || previous.day !== today || !settings.enabled || !settings.celebrations) return;
  // Ordinary toasts are switched off app-wide, so the celebration is its own small banner (FlowGoalCelebration).
  const announce = (goal: 'daily' | 'weekly', points: number) => window.dispatchEvent(new CustomEvent('flowGoalReached', { detail: { goal, points } }));
  if (summary.weekly.met && !previous.weekly) announce('weekly', FLOW_RULES.weeklyGoal);
  else if (summary.daily.met && !previous.daily) announce('daily', FLOW_RULES.dailyGoal);
};

const run = async () => {
  const now = new Date();
  const today = dayKey(now);
  const [rawSettings, stored, tasks] = await Promise.all([
    getSetting<unknown>(FLOW_SETTINGS_KEY, null),
    getSetting<FlowLedger | null>(FLOW_LEDGER_KEY, null),
    loadTodoItems(),
  ]);
  const settings = normalizeFlowSettings(rawSettings);
  const merged = mergeFlowLedger(stored, deriveFlowLedger(tasks, settings, now), today);
  if (!stored || !flowLedgersEqual(stored, merged)) await setSetting(FLOW_LEDGER_KEY, merged);
  const summary = computeFlow(merged, settings, now);
  celebrate(summary, settings, today);
  publish({ settings, summary, ready: true });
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

const startListening = () => {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  const refresh = () => { void refreshFlowPoints(); };
  for (const name of ['tasksUpdated', 'tasksRestored', 'settingsUpdated']) window.addEventListener(name, refresh);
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
  return { ...current, update };
};
