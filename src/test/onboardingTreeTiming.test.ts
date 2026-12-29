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
  it('grows the tree shortly after planting', () => {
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
  });

  it('reveals Continue after growth without starting a countdown', () => {
    const remove = vi.fn();
    const applyFocusTree = vi.fn();
    new Function('continueCtaBtn', 'requestAnimationFrame', 'applyFocusTree',
      `${functionSource('onGrowthComplete')}\nonGrowthComplete();`
    )({ classList: { remove } }, (callback: () => void) => callback(), applyFocusTree);
    expect(remove.mock.calls).toEqual([['hidden'], ['opacity-0', 'translate-y-2']]);
    expect(applyFocusTree).toHaveBeenCalledOnce();
  });
});
