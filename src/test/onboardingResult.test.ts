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
