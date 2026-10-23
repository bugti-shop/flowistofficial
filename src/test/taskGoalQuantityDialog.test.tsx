import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { TaskGoalRing } from '@/components/task/TaskGoalRing';

afterEach(cleanup);
describe('goal ring quantity confirmation', () => {
  it.each(['auto', 'manual', 'complete', undefined] as const)('asks before recording in %s mode', checking => {
    const update = vi.fn();
    render(<TaskGoalRing goal={{ current: 2, target: 10, checking }} priorityColor="var(--primary)" onClick={vi.fn()} onUpdate={update} />);
    fireEvent.click(screen.getByRole('button', { name: 'Goal progress 2/10' }));
    expect(update).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Completed quantity'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record' }));
    expect(update).toHaveBeenCalledWith({ current: 5, target: 10, checking });
  });
  it('cancels without recording any quantity', () => {
    const update = vi.fn();
    render(<TaskGoalRing goal={{ current: 2, target: 10 }} priorityColor="var(--primary)" onClick={vi.fn()} onUpdate={update} />);
    fireEvent.click(screen.getByRole('button', { name: 'Goal progress 2/10' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(update).not.toHaveBeenCalled();
  });
});