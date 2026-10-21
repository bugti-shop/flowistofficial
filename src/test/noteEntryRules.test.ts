import { describe, expect, it } from 'vitest';
import { ACTIVE_NOTE_TYPES, DEFAULT_NEW_NOTE_TYPE, resolveNewNoteType, opensInReadingMode, isEditingTap } from '@/utils/noteEntryRules';

describe('note entry rules', () => {
  it('only retains Regular and Sketch', () => { expect(ACTIVE_NOTE_TYPES).toEqual(['regular', 'sketch']); });
  it('creates Regular Notes by default', () => { expect(DEFAULT_NEW_NOTE_TYPE).toBe('regular'); });
  it.each(['sticky', 'lined', 'code', 'linkedin'] as const)('retires %s creation', type => { expect(resolveNewNoteType(type)).toBe('regular'); });
  it('keeps Sketch accessible', () => { expect(resolveNewNoteType('sketch')).toBe('sketch'); });
  it('opens Regular Notes in reading mode', () => { expect(opensInReadingMode('regular')).toBe(true); expect(opensInReadingMode('sketch')).toBe(false); });
  it('requires double or repeated taps', () => { expect(isEditingTap(1)).toBe(false); expect(isEditingTap(2)).toBe(true); expect(isEditingTap(3)).toBe(true); });
});
