import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync('src/components/firstLaunch/onboarding.html', 'utf8');
const functionSource = (name: string) => {
  const start = html.indexOf(`    function ${name}(`);
  const end = html.indexOf('\n    }', start) + 6;
  if (start < 0 || end < 6) throw new Error(`Missing ${name}`);
  return html.slice(start, end);
};

afterEach(() => vi.useRealTimers());

describe('Onboarding tree timing', () => {
  it('starts the countdown only when planting growth is complete', () => {
    const startFocusSession = vi.fn();
    new Function('startFocusSession', `${functionSource('onGrowthComplete')}\nonGrowthComplete();`)(startFocusSession);
    expect(startFocusSession).toHaveBeenCalledOnce();
    const startGrowth = vi.fn();
    const classes = { add: vi.fn(), remove: vi.fn() };
    const rect = () => ({ left: 0, top: 0, width: 100, height: 100 });
    const element = () => ({ classList: classes, style: {}, getBoundingClientRect: rect });
    vi.useFakeTimers();
    new Function('refs', `
      const { bowlWrap, seedlingFloatWrapper, seedling, headlineStep1, headlineStep2, swipeHintBtn, startGrowth } = refs;
      let isPlanted = false, dx = 0, dy = 0;
      const spawnSparkleBurst = () => {}, setProgressSegments = () => {};
      const requestAnimationFrame = (callback) => callback();
      ${functionSource('plantSeedling')}
      plantSeedling();
    `)({ bowlWrap: element(), seedlingFloatWrapper: element(), seedling: element(), headlineStep1: element(), headlineStep2: element(), swipeHintBtn: element(), startGrowth });
    expect(startGrowth).not.toHaveBeenCalled();
    vi.advanceTimersByTime(170);
    expect(startGrowth).toHaveBeenCalledOnce();
    expect(startFocusSession).toHaveBeenCalledTimes(1);
  });

  it('keeps the fully-grown tree unchanged throughout the 15-second countdown', () => {
    vi.useFakeTimers();
    const finishFocusCalmly = vi.fn();
    const state = new Function('finishFocusCalmly', `
      const FOCUS_MS = 15000;
      let focusLeft = FOCUS_MS, focusEndsAt = 0, focusInterval = null, currentGrowthProgress = 1;
      const paintFocusTime = () => {};
      ${functionSource('runFocusTimer')}
      runFocusTimer();
      return () => ({ focusLeft, currentGrowthProgress });
    `)(finishFocusCalmly);
    vi.advanceTimersByTime(7500);
    expect(state()).toEqual({ focusLeft: 7500, currentGrowthProgress: 1 });
    vi.advanceTimersByTime(7500);
    expect(state()).toEqual({ focusLeft: 0, currentGrowthProgress: 1 });
    expect(finishFocusCalmly).toHaveBeenCalledOnce();
    vi.clearAllTimers();
  });
});