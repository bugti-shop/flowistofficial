import { beforeEach, describe, expect, it, vi } from 'vitest';
const storage = vi.hoisted(() => ({ loadTodoItems: vi.fn(), resolveTaskMediaUrl: vi.fn() }));
vi.mock('@/utils/todoItemsStorage', () => storage);
vi.mock('@/utils/alarmImageCrop', () => ({ squareAlarmImage: async (source: string) => `square:${source}` }));
import { resolveAlarmTaskImage } from '@/utils/alarmTaskImage';

describe('task alarm artwork', () => {
  beforeEach(() => {
    storage.loadTodoItems.mockResolvedValue([{ id: 'abc-123', imageUrl: 'idb:image:photo' }]);
    storage.resolveTaskMediaUrl.mockResolvedValue('data:image/png;base64,test');
    vi.clearAllMocks();
  });
  it('resolves the uploaded task image for the regular alarm', async () => {
    expect(await resolveAlarmTaskImage('task-abc-123')).toBe('square:data:image/png;base64,test');
    expect(storage.resolveTaskMediaUrl).toHaveBeenCalledWith('idb:image:photo');
  });
  it('resolves the same image for an extra reminder', async () => {
    expect(await resolveAlarmTaskImage('extra-abc-123-reminder-2')).toBe('square:data:image/png;base64,test');
  });
  it('refreshes an updated picture even when its length is unchanged', async () => {
    storage.resolveTaskMediaUrl.mockResolvedValue('data:image/png;base64,aaaa');
    expect(await resolveAlarmTaskImage('task-abc-123')).toBe('square:data:image/png;base64,aaaa');
    storage.resolveTaskMediaUrl.mockResolvedValue('data:image/png;base64,bbbb');
    expect(await resolveAlarmTaskImage('task-abc-123')).toBe('square:data:image/png;base64,bbbb');
  });
  it('does not substitute an unrelated task image', async () => {
    expect(await resolveAlarmTaskImage('task-missing')).toBe('');
  });
  it('does not use task artwork for a note reminder', async () => {
    expect(await resolveAlarmTaskImage('note-abc-123')).toBe('');
    expect(storage.loadTodoItems).not.toHaveBeenCalled();
  });
});
