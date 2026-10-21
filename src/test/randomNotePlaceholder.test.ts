import { describe, expect, it } from 'vitest';
import { NOTE_PLACEHOLDERS, createNotePlaceholderSelector } from '@/utils/randomNotePlaceholder';

describe('rotating note examples', () => {
  it('provides hundreds of unique paired examples', () => {
    expect(NOTE_PLACEHOLDERS.length).toBeGreaterThanOrEqual(200);
    expect(new Set(NOTE_PLACEHOLDERS.map(example => example.title)).size).toBe(NOTE_PLACEHOLDERS.length);
    expect(NOTE_PLACEHOLDERS.every(example => example.title.trim() && example.body.trim())).toBe(true);
  });

  it('limits every body example to at most two sentences', () => {
    for (const example of NOTE_PLACEHOLDERS) {
      expect(example.body.split(/[.!?]+/).filter(sentence => sentence.trim()).length).toBeLessThanOrEqual(2);
    }
  });

  it('does not repeat until the full collection has been used', () => {
    const next = createNotePlaceholderSelector(() => 0.5);
    const titles = Array.from({ length: NOTE_PLACEHOLDERS.length }, () => next().title);
    expect(new Set(titles).size).toBe(NOTE_PLACEHOLDERS.length);
  });

  it('does not immediately repeat across collection boundaries', () => {
    const next = createNotePlaceholderSelector(() => 0);
    let previous = next();
    for (let i = 0; i < NOTE_PLACEHOLDERS.length * 3; i++) {
      const current = next();
      expect(current.title).not.toBe(previous.title);
      expect(current.body).not.toBe(previous.body);
      previous = current;
    }
  });

  it('returns matching pairs without mutating the collection', () => {
    const before = JSON.stringify(NOTE_PLACEHOLDERS);
    const next = createNotePlaceholderSelector(() => 0.75);
    for (let i = 0; i < NOTE_PLACEHOLDERS.length * 2; i++) {
      expect(NOTE_PLACEHOLDERS).toContain(next());
    }
    expect(JSON.stringify(NOTE_PLACEHOLDERS)).toBe(before);
  });
});