import { describe, expect, it } from 'vitest';
import { buildOnboardingTasks } from '@/lib/onboardingResult';
import { FIRST_LAUNCH_KEY, NOTIFICATION_DECLINED_KEY, launchNotificationPromptAllowed } from '@/lib/firstLaunchRules';

const storage = (values: Record<string, string>) => ({ getItem: (key: string) => values[key] ?? null });

describe('Onboarding results', () => {
  it('saves typed tasks once with their priority and completion', () => {
    let id = 0;
    const tasks = buildOnboardingTasks([
      { title: ' Buy milk ', priority: 'high', completed: false },
      { title: 'buy milk', priority: 'low', completed: false },
      { title: 'Call mum', priority: 'odd', completed: true },
      { title: '  ', priority: 'low', completed: false },
    ], new Date('2026-12-29T10:00:00Z'), () => `t${++id}`);
    expect(tasks.map((t) => [t.text, t.priority, t.completed])).toEqual([['Buy milk', 'high', false], ['Call mum', 'none', true]]);
  });
  it('never asks for notifications at start-up before onboarding ends', () => {
    expect(launchNotificationPromptAllowed(storage({}))).toBe(false);
    expect(launchNotificationPromptAllowed(storage({ [FIRST_LAUNCH_KEY]: JSON.stringify({ step: 'focus' }) }))).toBe(false);
  });
  it('asks at start-up after onboarding, unless it was refused there', () => {
    const done = { [FIRST_LAUNCH_KEY]: JSON.stringify({ step: 'done' }) };
    expect(launchNotificationPromptAllowed(storage(done))).toBe(true);
    expect(launchNotificationPromptAllowed(storage({ flowist_user_engaged: 'true' }))).toBe(true);
    expect(launchNotificationPromptAllowed(storage({ ...done, [NOTIFICATION_DECLINED_KEY]: 'true' }))).toBe(false);
  });
});

import { buildOnboardingSheetTask } from '@/lib/onboardingResult';
import { buildOnboardingEvent } from '@/lib/onboardingTracking';

describe('Onboarding task sheet and step record', () => {
  const now = new Date('2026-12-29T10:00:00Z');
  it('keeps everything chosen in the real task sheet', () => {
    const due = new Date('2026-12-30T16:00:00Z');
    const task = buildOnboardingSheetTask({ text: 'Call dentist', priority: 'high', dueDate: due, folderId: 'f1', sectionId: 's1' } as any, now, 'id1');
    expect(task).toMatchObject({ id: 'id1', text: 'Call dentist', priority: 'high', completed: false, folderId: 'f1', sectionId: 's1', dueDate: due, reminderTime: due, createdAt: now });
  });
  it('gives a task without a date today and keeps grocery tasks folderless', () => {
    const task = buildOnboardingSheetTask({ text: '2 milk', groceryCategory: 'Dairy', folderId: 'f1', sectionId: 'aisle' } as any, now, 'id2');
    expect(task.dueDate).toEqual(now);
    expect(task.folderId).toBeUndefined();
    expect(task.sectionId).toBe('aisle');
    expect(task.reminderTime).toBeUndefined();
  });
  it('records a step without anything a person typed', () => {
    const row = buildOnboardingEvent({ event: 'task_added', screen: 'screenQuickTasks', ms: 1234.6, detail: { count: 2, has_reminder: true, title: { text: 'secret' }, note: 'x'.repeat(100) } as any },
      { id: 'e1', sessionId: 's1', seq: 3, now, language: 'ko', platform: 'android' });
    expect(row).toMatchObject({ id: 'e1', session_id: 's1', seq: 3, event: 'task_added', screen: 'screenQuickTasks', ms_on_screen: 1235, language: 'ko', platform: 'android' });
    expect(row!.detail).toEqual({ count: 2, has_reminder: true, note: 'x'.repeat(40) });
    expect(buildOnboardingEvent({ event: '  ' }, { id: 'e2', sessionId: 's1', seq: 4, now })).toBeNull();
  });
});

import { isPreviewHost, onboardingUntracked } from '@/lib/onboardingTracking';

describe('Onboarding visits that are never counted', () => {
  const store = () => { const values: Record<string, string> = {}; return { getItem: (k: string) => values[k] ?? null, setItem: (k: string, v: string) => { values[k] = v; } }; };
  it('counts the published site and the installed app, not preview addresses', () => {
    expect(isPreviewHost('flowistofficial.lovable.app')).toBe(false);
    expect(isPreviewHost('localhost')).toBe(false);
    expect(isPreviewHost('id-preview--9d84365e-eaff-4cd7-bfe0-c1f5678de482.lovable.app')).toBe(true);
    expect(isPreviewHost('preview--flowistofficial.lovable.app')).toBe(true);
    expect(isPreviewHost('9d84365e-eaff-4cd7-bfe0-c1f5678de482.lovableproject.com')).toBe(true);
  });
  it('stops counting a browser for good once it opens the ?notrack=1 link', () => {
    const storage = store();
    const site = { hostname: 'flowistofficial.lovable.app', search: '' };
    expect(onboardingUntracked(site, storage)).toBe(false);
    expect(onboardingUntracked({ ...site, search: '?notrack=1' }, storage)).toBe(true);
    expect(onboardingUntracked(site, storage)).toBe(true);
  });
});
