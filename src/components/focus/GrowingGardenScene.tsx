import { memo } from 'react';
import stage0 from '@/assets/focus-growth/stage-0.jpg';
import stage1 from '@/assets/focus-growth/stage-1.jpg';
import stage2 from '@/assets/focus-growth/stage-2.jpg';
import stage3 from '@/assets/focus-growth/stage-3.jpg';
import stage4 from '@/assets/focus-growth/stage-4.jpg';

/** Fixed-camera photographic stages: barren land → seedling → plant → young tree → full forest. */
const STAGES = [stage0, stage1, stage2, stage3, stage4];

/** Three rain showers; each one precedes the next growth step. */
export const RAIN_WINDOWS: [number, number][] = [[0.08, 0.2], [0.32, 0.44], [0.56, 0.68]];

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export const gardenPhase = (p: number) => {
  const progress = clamp(p || 0);
  const rain = Math.max(0, ...RAIN_WINDOWS.map(([a, b]) => {
    const fade = 0.025;
    return Math.min(clamp((progress - a) / fade), clamp((b - progress) / fade));
  }));
  // Growth position across stages 0..4 (fractional = crossfade between neighbours).
  const stage = progress * (STAGES.length - 1);
  return { progress, rain, stage, tree: progress, sun: clamp((progress - 0.7) / 0.1) };
};

const DROPS = Array.from({ length: 70 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 20) / 20,
  dur: 0.55 + ((i * 7) % 5) * 0.08,
  len: 18 + ((i * 11) % 4) * 8,
}));

export const GrowingGardenScene = memo(({ progress, running }: { progress: number; running: boolean }) => {
  const ph = gardenPhase(progress);
  const play = running ? 'running' : 'paused';
  return (
    <div className="absolute inset-0 overflow-hidden bg-black" aria-hidden>
      <style>{`@keyframes focusRainFall{from{transform:translate3d(0,-15vh,0)}to{transform:translate3d(-3vw,110vh,0)}}`}</style>
      {STAGES.map((src, i) => {
        const opacity = i === 0 ? 1 : clamp(ph.stage - (i - 1));
        return (
          <img key={i} src={src} alt="" width={768} height={1344} decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ opacity, transition: 'opacity 1.2s linear' }} />
        );
      })}
      {/* Storm overcast */}
      <div className="absolute inset-0" style={{ background: 'hsl(215 25% 12%)', opacity: ph.rain * 0.45, transition: 'opacity 1.5s' }} />
      {/* Rain */}
      <div className="absolute inset-0" style={{ opacity: ph.rain, transition: 'opacity 1.5s' }}>
        {ph.rain > 0 && DROPS.map((d, i) => (
          <span key={i} className="absolute top-0 block w-px"
            style={{
              left: `${d.left}%`, height: d.len,
              background: 'linear-gradient(to bottom, transparent, hsl(0 0% 100% / 0.55))',
              animation: `focusRainFall ${d.dur}s linear ${d.delay}s infinite`,
              animationPlayState: play,
            }} />
        ))}
      </div>
    </div>
  );
});
GrowingGardenScene.displayName = 'GrowingGardenScene';
