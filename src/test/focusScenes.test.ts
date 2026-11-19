import { describe, expect, it } from 'vitest';
import { focusScenePhase, resolveFocusScene } from '@/components/focus/focusScenes';

describe('Focus scene progression', () => {
  it('grows mountain width through the full timer', () => {
    expect(focusScenePhase(0, 1500).mountainWidth).toBe(24);
    expect(focusScenePhase(1, 1500).mountainWidth).toBe(350);
  });
  it('keeps Tree as the default for existing and invalid preferences', () => {
    expect(resolveFocusScene(undefined)).toBe('tree');
    expect(resolveFocusScene('unknown')).toBe('tree');
    expect(resolveFocusScene('mountain')).toBe('mountain');
  });
  it('builds the Giza pyramid from zero to full height with timer progress', () => {
    expect(focusScenePhase(0, 1500).pyramidHeight).toBe(0);
    expect(focusScenePhase(0.5, 1500).pyramidHeight).toBe(105);
    expect(focusScenePhase(1, 1500).pyramidHeight).toBe(210);
  });
  it('begins as a spark and ends as a full campfire', () => {
    expect(focusScenePhase(0, 1500).fire).toBe(0.08);
    expect(focusScenePhase(1, 1500).fire).toBe(1);
  });
  it('replaces both removed scenes with the default Tree', () => {
    expect(resolveFocusScene('constellation')).toBe('tree');
    expect(resolveFocusScene('terrarium')).toBe('tree');
  });
});
