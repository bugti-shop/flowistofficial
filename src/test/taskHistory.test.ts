import { describe, expect, it } from 'vitest';
import { captureTaskHistory } from '@/utils/taskHistory';
import { createNextRecurringTask } from '@/utils/recurringTasks';
import type { TodoItem } from '@/types/note';
const task: TodoItem = {id:'walk',text:'Walk 10 km',completed:false,dueDate:new Date('2026-10-23T08:00:00Z'),repeatType:'daily',goal:{current:0,target:10,unit:'km'}};
describe('lifetime task history', () => {
 it('records exact quantity and action timestamp', () => {const next=captureTaskHistory(task,{...task,goal:{current:3,target:10,unit:'km'},modifiedAt:new Date('2026-10-23T05:14:31Z')},new Date('2026-10-23T16:41:23Z'));expect(next.historyPending?.[0]).toMatchObject({quantity:3,total:3,title:'Walk 10 km',performedAt:'2026-10-23T16:41:23.000Z',occurrenceAt:'2026-10-23T08:00:00.000Z'});});
 it('does not duplicate a retried save', () => {const next=captureTaskHistory(task,{...task,completed:true,completedAt:new Date('2026-10-23T16:41:23Z')});expect(captureTaskHistory(next,next).historyPending).toHaveLength(1);});
 it('retains entries beyond ten years', () => {const old=captureTaskHistory(task,{...task,goal:{current:2,target:10}},new Date('2015-01-01T10:00:00Z'));const next=captureTaskHistory(old,{...old,goal:{current:5,target:10}},new Date('2026-10-23T16:41:23Z'));expect(next.historyPending).toHaveLength(2);expect(next.historyPending?.[0].performedAt).toBe('2015-01-01T10:00:00.000Z');});
 it('keeps 5:14 and 6:53 actions distinct even when modifiedAt is unchanged', () => {
  const first = captureTaskHistory(task, { ...task, modifiedAt: new Date('2026-10-24T00:14:31Z'), goal: { current: 3, target: 10 } }, new Date('2026-10-24T00:14:31Z'));
  const next = captureTaskHistory(first, { ...first, goal: { current: 5, target: 10 } }, new Date('2026-10-24T01:53:36Z'));
  expect(next.historyPending?.map(e => e.performedAt)).toEqual(['2026-10-24T00:14:31.000Z', '2026-10-24T01:53:36.000Z']);
  expect(captureTaskHistory(next, next, new Date('2026-10-24T05:00:00Z')).historyPending).toEqual(next.historyPending);
 });
 it('links repeated occurrences without inheriting completion', () => {const next=createNextRecurringTask({...task,completed:true,completedAt:new Date()});expect(next?.seriesId).toBe('walk');expect(next?.goal?.current).toBe(0);expect(next?.completedAt).toBeUndefined();});
 it('keeps a reminder on the next repeat when no separate due date exists', () => {
  const repeated = createNextRecurringTask({ ...task, dueDate: undefined, reminderTime: new Date('2026-10-23T08:00:00Z'), completed: true });
  expect(repeated?.dueDate?.toISOString()).toBe('2026-10-24T08:00:00.000Z');
  expect(repeated?.reminderTime?.toISOString()).toBe('2026-10-24T08:00:00.000Z');
 });
 it('unchecking does not erase history', () => {const next=captureTaskHistory(task,{...task,completed:true});expect(captureTaskHistory(next,{...next,completed:false}).historyPending).toHaveLength(1);});
});
