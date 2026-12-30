import { describe, expect, it } from 'vitest';
import { greetingKey } from '@/lib/retention';

describe('first moments in the app', () => {
  it('greets by time of day', () => {
    expect([7, 13, 21, 2].map(greetingKey)).toEqual(['goodMorning', 'goodAfternoon', 'goodEvening', 'goodEvening']);
  });
});
