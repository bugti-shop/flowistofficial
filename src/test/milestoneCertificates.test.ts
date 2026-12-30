import { describe, expect, it } from 'vitest';
import { CERTIFICATE_LEVELS, computeUnlockPercent, isUnlocked } from '@/components/GamificationCertificates';

describe('30, 60 and 90-day milestone certificates', () => {
  it('contains all three streak-only certificates in order', () => {
    expect(CERTIFICATE_LEVELS.filter(cert => cert.milestoneDays).map(cert => [cert.id, cert.milestoneDays])).toEqual([
      ['streak_30', 30],
      ['streak_60', 60],
      ['streak_90', 90],
    ]);
  });

  it('unlocks at the exact streak without requiring tasks, notes or folders', () => {
    for (const cert of CERTIFICATE_LEVELS.filter(item => item.milestoneDays)) {
      const days = cert.milestoneDays!;
      const progress = { tasksCompleted: 0, longestStreak: days - 1, notesCreated: 0, foldersUsed: 0 };
      expect(isUnlocked(progress, cert)).toBe(false);
      expect(computeUnlockPercent(progress, cert)).toBe(Math.round(((days - 1) / days) * 100));
      expect(isUnlocked({ ...progress, longestStreak: days }, cert)).toBe(true);
      expect(computeUnlockPercent({ ...progress, longestStreak: days }, cert)).toBe(100);
    }
  });
});
