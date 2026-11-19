import { describe, it, expect } from 'vitest';
import { appendMicroSteps, suggestMicroSteps, isTaskCompletion, FOCUS_EXTENSION_MINUTES } from '@/utils/taskExecution';
const task = { id: 'one', text: 'Write an assignment', completed: false, folderId: 'folder' };
describe('task execution', () => {
  it('suggests three concrete writing steps without finishing the task', () => {
    expect(suggestMicroSteps(task.text)).toEqual(['Open the document or notebook', 'Write one rough sentence', 'Work on the next paragraph for 2 minutes']);
  });
  it('keeps editable micro-steps in existing subtasks without duplicate retries', () => {
    let n = 0; const id = () => String(++n);
    const first = appendMicroSteps(task, ['Open notebook', ' Write one sentence ', ''], id);
    expect(first.subtasks?.map(step => step.text)).toEqual(['Open notebook', 'Write one sentence']);
    expect(appendMicroSteps(first, ['open notebook'], id).subtasks).toEqual(first.subtasks);
    expect(first).toMatchObject({ folderId: 'folder', completed: false });
  });
  it('celebrates actual completion only, not creates, retries or undo', () => {
    expect(isTaskCompletion(task, { ...task, completed: true })).toBe(true);
    expect(isTaskCompletion(undefined, { ...task, completed: true })).toBe(false);
    expect(isTaskCompletion({ ...task, completed: true }, { ...task, completed: true })).toBe(false);
    expect(isTaskCompletion({ ...task, completed: true }, task)).toBe(false);
  });
  it('extends by exactly five minutes', () => expect(FOCUS_EXTENSION_MINUTES * 60).toBe(300));
});
