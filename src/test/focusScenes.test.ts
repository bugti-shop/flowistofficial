import { describe, expect, it } from 'vitest';
import { focusScenePhase, resolveFocusScene } from '@/components/focus/focusScenes';

describe('Focus scene progression', () => {
  it('grows mountain width and seven-pine growth through the full timer', () => {
    expect(focusScenePhase(0, 1500).mountainWidth).toBe(24);
    expect(focusScenePhase(1, 1500).mountainWidth).toBe(350);
    expect(focusScenePhase(0.75, 1500).plantGrowth).toBeLessThan(focusScenePhase(1, 1500).plantGrowth);
    expect(focusScenePhase(1, 1500)).toMatchObject({ plantGrowth: 1, jarBreak: 1 });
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
  it('adds Orion stars every 2.5 minutes and connects only at completion', () => {
    expect(focusScenePhase(149 / 1500, 1500).stars).toBe(0);
    expect(focusScenePhase(150 / 1500, 1500).stars).toBe(1);
    expect(focusScenePhase(300 / 1500, 1500).stars).toBe(2);
    expect(focusScenePhase(0.99, 1500).connected).toBe(false);
    expect(focusScenePhase(1, 1500)).toMatchObject({ stars: 7, connected: true });
  });
  it('begins as a spark and ends as a full campfire', () => {
    expect(focusScenePhase(0, 1500).fire).toBe(0.08);
    expect(focusScenePhase(1, 1500).fire).toBe(1);
  });
  it('fills the empty terrarium in soil, moss, stones, dew order', () => {
    expect(focusScenePhase(0, 1500)).toMatchObject({ soil: 0, moss: 0, stones: 0, dew: 0 });
    expect(focusScenePhase(0.25, 1500)).toMatchObject({ soil: 1, moss: 0, stones: 0, dew: 0 });
    expect(focusScenePhase(0.55, 1500)).toMatchObject({ moss: 1, stones: 0, dew: 0 });
    expect(focusScenePhase(0.8, 1500)).toMatchObject({ stones: 1, dew: 0 });
    expect(focusScenePhase(1, 1500)).toMatchObject({ soil: 1, moss: 1, stones: 1, dew: 1 });
  });
});