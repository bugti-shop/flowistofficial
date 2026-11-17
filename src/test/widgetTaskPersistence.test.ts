import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

vi.mock('@/utils/accountStore', () => ({
  accountPut: vi.fn(), accountDelete: vi.fn(), accountDiffList: vi.fn(), taskSignature: vi.fn(),
  accountPutSetting: vi.fn(), accountDeleteSetting: vi.fn(),
}));
vi.mock('@/utils/unlimitedStorage', () => ({ requestUnlimitedStorage: vi.fn(async () => {}), LRUCache: class {} }));
vi.mock('@/utils/googleDriveSync', () => ({ uploadCategory: vi.fn(async () => {}), syncTasksToDrive: vi.fn(async () => {}) }));
import { clearAllTasksFromDB, clearTasksCache, loadTasksFromDB, putTaskInDB, updateTaskInDB, deleteTaskFromDB } from '@/utils/taskStorage';
import { saveTodoItem } from '@/utils/todoItemsStorage';
import { accountPut } from '@/utils/accountStore';

describe('launcher offline task persistence', () => {
  it('notifies all views after an update and preserves an unrelated newly added task', async () => {
    await putTaskInDB({ id: 'matrix', text: 'Matrix task', completed: false });
    await putTaskInDB({ id: 'calendar', text: 'Calendar task', completed: false });
    const changed = vi.fn();
    window.addEventListener('tasksUpdated', changed);
    await updateTaskInDB('matrix', { text: 'Updated', completed: true });
    expect(changed).toHaveBeenCalled();
    clearTasksCache();
    expect((await loadTasksFromDB()).sort((a, b) => a.id.localeCompare(b.id)).map(t => [t.id, t.text, t.completed])).toEqual([
      ['calendar', 'Calendar task', false], ['matrix', 'Updated', true],
    ]);
    window.removeEventListener('tasksUpdated', changed);
  });
  beforeEach(async () => {
    await clearAllTasksFromDB();
    clearTasksCache();
    vi.clearAllMocks();
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
  });
  afterEach(() => vi.restoreAllMocks());
  it('adds a task offline and reads it from durable storage after clearing the cache', async () => {
    const result = await saveTodoItem({ id: 'launcher-add', text: 'Buy milk', completed: false });
    expect(result.persisted).toBe(true);
    clearTasksCache();
    expect((await loadTasksFromDB()).map(task => task.id)).toEqual(['launcher-add']);
    expect(accountPut).toHaveBeenCalledWith('task', 'launcher-add', expect.objectContaining({ text: 'Buy milk' }));
  });
  it('keeps retries idempotent with the same task ID', async () => {
    await putTaskInDB({ id: 'retry', text: 'Walk', completed: false });
    await putTaskInDB({ id: 'retry', text: 'Walk', completed: false });
    clearTasksCache();
    expect((await loadTasksFromDB()).length).toBe(1);
  });
  it('persists a completion before reporting success', async () => {
    await putTaskInDB({ id: 'ring', text: 'Study', completed: false });
    expect(await updateTaskInDB('ring', { completed: true })).toBe(true);
    clearTasksCache();
    expect((await loadTasksFromDB())[0]?.completed).toBe(true);
  });
  it('persists deletion so a reopened overlay cannot restore the task', async () => {
    await putTaskInDB({ id: 'delete', text: 'Old task', completed: false });
    expect(await deleteTaskFromDB('delete')).toBe(true);
    clearTasksCache();
    expect(await loadTasksFromDB()).toEqual([]);
  });
  it('reports false when updating a task that is not in durable storage', async () => {
    expect(await updateTaskInDB('missing', { completed: true })).toBe(false);
  });
  it('does not report a saved task if its local transaction fails', async () => {
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => { throw new Error('disk unavailable'); });
    expect((await saveTodoItem({ id: 'failed', text: 'Retry me', completed: false })).persisted).toBe(false);
    expect(accountPut).not.toHaveBeenCalled();
  });
});