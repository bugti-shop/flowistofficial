import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskPlanningRows } from '@/components/task/TaskPlanningRows';
import type { TodoItem } from '@/types/note';

const access = vi.hoisted(() => ({ allowed: false, paywall: vi.fn(), permissions: vi.fn(), overlay: vi.fn() }));
vi.mock('@/contexts/SubscriptionContext', () => ({ useSubscription: () => ({
  requireFeature: (key: string) => { if (!access.allowed) access.paywall(key); return access.allowed; },
  requireProFeature: (key: string) => { if (!access.allowed) access.paywall(key); return access.allowed; },
}) }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android', isNativePlatform: () => true }, registerPlugin: () => ({}) }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: { requestPermissions: access.permissions } }));
vi.mock('@/utils/accountabilityNative', () => ({ requestTaskHomeWidget: vi.fn(), nativeTaskPins: { requestBubblePermission: access.overlay, resumeTaskBubbles: vi.fn() } }));

const task: TodoItem = { id: 'unplanned', text: 'Read', completed: false, priority: 'high' };
describe('paid task accountability actions', () => {
  beforeEach(() => { vi.clearAllMocks(); access.allowed = false; });
  afterEach(cleanup);
  it.each([
    ['Time Pressure Bar', 'deadline_escalation'],
    ['Tough Love', 'deadline_escalation'],
    ['Pin to Notification', 'pin_feature'],
    ['Floating Task Bubble', 'floating_task_bubble'],
    ['Early Deadline Alert', 'deadline_escalation'],
  ])('%s opens the paywall before changing a free task or asking phone permissions', (label, key) => {
    const save = vi.fn();
    render(<TaskPlanningRows task={task} onUpdate={save} />);
    fireEvent.click(screen.getByRole('switch', { name: label }));
    expect(access.paywall).toHaveBeenCalledWith(key);
    expect(save).not.toHaveBeenCalled();
    expect(access.permissions).not.toHaveBeenCalled();
    expect(access.overlay).not.toHaveBeenCalled();
  });
  it('a Pro user can opt into pressure without an existing deadline or repeat', () => {
    access.allowed = true;
    const save = vi.fn();
    render(<TaskPlanningRows task={task} onUpdate={save} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Time Pressure Bar' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ pressureBar: true }));
    expect(save.mock.calls[0]?.[0].deadline).toBeUndefined();
    expect(access.paywall).not.toHaveBeenCalled();
  });
  it('the pressure deadline action persists the date explicitly chosen by the user', () => {
    access.allowed = true;
    const save = vi.fn();
    render(<TaskPlanningRows task={{ ...task, pressureBar: true }} onUpdate={save} />);
    fireEvent.change(screen.getByLabelText('Pressure deadline'), { target: { value: '2026-11-27T20:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set deadline' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ deadline: new Date('2026-11-27T20:00'), pressureBar: true }));
  });
});