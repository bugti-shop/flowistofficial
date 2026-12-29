import { describe, expect, it, vi } from 'vitest';
const drive = vi.fn();
vi.mock('driver.js', () => ({ driver: vi.fn(() => ({ drive, destroy: vi.fn() })) }));
vi.mock('@/features/tours/TourStateStore', () => ({ hasSeenTour: vi.fn(async () => false), isDismissedForever: vi.fn(async () => false), markTourSeen: vi.fn() }));
describe('Removed feature tutorials', () => {
  it('never starts forced or automatic feature tours', async () => {
    const { TourManager } = await import('@/features/tours/TourManager');
    await TourManager.startTour('task-eisenhower', { force: true });
    await TourManager.startTour('notes-create-notebook', { auto: true });
    TourManager.queueTour('task-views');
    expect(drive).not.toHaveBeenCalled();
    expect(TourManager.activeId()).toBeNull();
  });
});
