import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HabitQuantityDialog } from '@/components/habits/HabitQuantityDialog';
import type { Habit } from '@/types/habit';
const habit: Habit = { id: 'water', name: 'Drink water', emoji: '💧', color: '', frequency: 'daily', goalType: 'amount', goalAmount: 8, goalUnit: 'Glass', completions: [{ date: '2026-10-23', completed: false, amount: 2 }], currentStreak: 0, bestStreak: 0, isArchived: false, createdAt: '', updatedAt: '' };
afterEach(cleanup);
describe('habit confirmed quantities', () => {
  it('does not record on opening or cancellation', () => {
    const confirm = vi.fn();
    render(<HabitQuantityDialog habit={habit} date={new Date(2026, 9, 23)} onClose={vi.fn()} onConfirm={confirm} />);
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).not.toHaveBeenCalled();
  });
  it('adds six confirmed glasses to the existing two', () => {
    const confirm = vi.fn();
    render(<HabitQuantityDialog habit={habit} date={new Date(2026, 9, 23)} onClose={vi.fn()} onConfirm={confirm} />);
    fireEvent.change(screen.getByLabelText('Completed quantity'), { target: { value: '6' } });
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    expect(confirm).toHaveBeenCalledWith(8);
  });
  it('adds one glass to this date, not other dates in the weekly total', () => {
    const confirm = vi.fn();
    render(<HabitQuantityDialog habit={{ ...habit, frequency: 'weekly', completions: [...habit.completions, { date: '2026-10-22', amount: 3, completed: false }] }} date={new Date(2026, 9, 23)} onClose={vi.fn()} onConfirm={confirm} />);
    fireEvent.change(screen.getByLabelText('Completed quantity'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    expect(confirm).toHaveBeenCalledWith(3);
  });
});