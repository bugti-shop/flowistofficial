import { describe, expect, it } from 'vitest';
import { getTaskDeadline, taskDeadlineCountdown, DEADLINE_DAY_MS } from '@/utils/taskDeadlineCountdown';

describe('Task deadline countdown', () => {
  const now = new Date('2026-10-26T01:00:00Z');
  it('counts down from 10 days to 1 day using the same deadline', () => {
    const deadline = new Date(now.getTime() + 10 * DEADLINE_DAY_MS);
    expect(taskDeadlineCountdown(deadline, now).amount).toBe(10);
    expect(taskDeadlineCountdown(deadline, new Date(now.getTime() + 9 * DEADLINE_DAY_MS))).toMatchObject({ amount: 1, resolvedView: 'days' });
  });
  it('switches automatically to a ticking hours timer below one day', () => {
    const deadline = new Date(now.getTime() + DEADLINE_DAY_MS - 1000);
    expect(taskDeadlineCountdown(deadline, now)).toMatchObject({ resolvedView: 'hours', clock: '23:59:59' });
    expect(taskDeadlineCountdown(deadline, new Date(now.getTime() + 1000)).clock).toBe('23:59:58');
  });
  it('hours view shows all remaining hours rather than wrapping after 24', () => {
    expect(taskDeadlineCountdown(new Date(now.getTime() + 10 * DEADLINE_DAY_MS), now, 'hours').clock).toBe('240:00:00');
  });
  it('supports calendar months', () => {
    expect(taskDeadlineCountdown(new Date('2026-11-26T01:00:00Z'), now, 'months').amount).toBe(1);
  });
  it('supports calendar years', () => {
    expect(taskDeadlineCountdown(new Date('2027-10-26T01:00:00Z'), now, 'years').amount).toBe(1);
  });
  it('handles deadline reached and overdue without rolling to another occurrence', () => {
    expect(taskDeadlineCountdown(now, now)).toMatchObject({ reached: true, clock: '00:00:00' });
    expect(taskDeadlineCountdown(now, new Date(now.getTime() + 3600000))).toMatchObject({ overdue: true, clock: '01:00:00' });
  });
  it('requires a valid deadline, not a scheduled date or reminder', () => {
    expect(getTaskDeadline(undefined)).toBeNull();
    expect(getTaskDeadline('bad date')).toBeNull();
    expect(getTaskDeadline(now.toISOString())?.getTime()).toBe(now.getTime());
  });
});