import { memo } from 'react';

/** Phase helpers shared with tests: progress 0..1 drives every scene element. */
export const gardenPhase = (p: number) => {
  const progress = Math.min(1, Math.max(0, p || 0));
  const ramp = (a: number, b: number) => Math.min(1, Math.max(0, (progress - a) / (b - a)));
  const rainIn = ramp(0.25, 0.32);
  const rainOut = ramp(0.55, 0.62);
  return {
    progress,
    tree: ramp(0, 1),
    grass: ramp(0.05, 0.45),
    bushes: ramp(0.3, 0.8),
    flowers: ramp(0.65, 0.95),
    rain: rainIn * (1 - rainOut),
    sun: ramp(0.6, 0.75),
  };
};

const GROUND_Y = 640;
const DROPS = Array.from({ length: 36 }, (_, i) => ({ x: (i * 53) % 400, d: (i % 6) * 0.17, h: 14 + (i % 3) * 6 }));
const SIDE_TREES = [
  { x: 70, s: 0.55, at: 0.35 }, { x: 330, s: 0.62, at: 0.5 },
  { x: 25, s: 0.4, at: 0.7 }, { x: 375, s: 0.45, at: 0.82 },
];
const BLADES = Array.from({ length: 48 }, (_, i) => ({ x: 4 + i * 8.2, h: 8 + ((i * 7) % 13) }));
const FLOWERS = [40, 95, 150, 255, 300, 360].map((x, i) => ({ x, y: GROUND_Y + 22 + (i % 3) * 14, c: i % 2 }));

const Canopy = ({ cx, top, scale }: { cx: number; top: number; scale: number }) => (
  <g transform={`translate(${cx} ${top}) scale(${scale})`} style={{ transition: 'transform 1s ease-out' }}>
    <ellipse cx="0" cy="40" rx="70" ry="58" fill="var(--g-leaf-dark)" />
    <ellipse cx="-40" cy="70" rx="48" ry="40" fill="var(--g-leaf)" />
    <ellipse cx="42" cy="68" rx="50" ry="42" fill="var(--g-leaf)" />
    <ellipse cx="0" cy="10" rx="50" ry="44" fill="var(--g-leaf-light)" />
    <ellipse cx="-18" cy="0" rx="20" ry="14" fill="var(--g-leaf-glow)" opacity="0.7" />
  </g>
);

const SmallTree = ({ x, s, grow }: { x: number; s: number; grow: number }) => (
  <g transform={`translate(${x} ${GROUND_Y}) scale(${s * grow})`} style={{ transition: 'transform 1.2s ease-out' }}>
    <rect x="-6" y="-90" width="12" height="90" rx="5" fill="var(--g-trunk)" />
    <ellipse cx="0" cy="-110" rx="42" ry="48" fill="var(--g-leaf-dark)" />
    <ellipse cx="-10" cy="-125" rx="26" ry="26" fill="var(--g-leaf)" />
  </g>
);

/**
 * Animated focus garden: a tall main tree grows with the session while grass,
 * bushes and side trees spread around it; mid-session rain falls, then clears
 * and the sun rises.
 */
export const GrowingGardenScene = memo(({ progress, running }: { progress: number; running: boolean }) => {
  const ph = gardenPhase(progress);
  const trunkH = 40 + ph.tree * 330;
  const trunkW = 8 + ph.tree * 16;
  const crownTop = GROUND_Y - trunkH - 60 * (0.3 + ph.tree);
  const crownScale = 0.18 + ph.tree * 0.95;
  const play = running ? 'running' : 'paused';

  return (
    <div className="absolute inset-0 focus-garden overflow-hidden" aria-hidden>
      <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMax slice" className="h-full w-full">
        <defs>
          <linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--g-sky-top)" />
            <stop offset="1" stopColor="var(--g-sky-bottom)" />
          </linearGradient>
          <radialGradient id="g-sun"><stop offset="0" stopColor="var(--g-sun)" /><stop offset="1" stopColor="var(--g-sun)" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="400" height="800" fill="url(#g-sky)" />
        <rect width="400" height="800" fill="var(--g-storm)" opacity={ph.rain * 0.45} style={{ transition: 'opacity 2s' }} />

        {/* Sun rises after the rain */}
        <g transform={`translate(310 ${260 - ph.sun * 140})`} opacity={ph.sun} style={{ transition: 'all 2s ease-out' }}>
          <circle r="90" fill="url(#g-sun)" />
          <g className="garden-rays" style={{ animationPlayState: play }}>
            {Array.from({ length: 12 }).map((_, i) => (
              <rect key={i} x="-2" y="-62" width="4" height="16" rx="2" fill="var(--g-sun)" transform={`rotate(${i * 30})`} />
            ))}
          </g>
          <circle r="34" fill="var(--g-sun)" />
        </g>

        {/* Clouds darken for rain */}
        <g opacity={0.5 + ph.rain * 0.5} className="garden-clouds" style={{ animationPlayState: play }}>
          <g fill={ph.rain > 0.2 ? 'var(--g-cloud-rain)' : 'var(--g-cloud)'} style={{ transition: 'fill 2s' }}>
            <ellipse cx="90" cy="150" rx="70" ry="26" /><ellipse cx="130" cy="135" rx="45" ry="28" />
            <ellipse cx="260" cy="110" rx="60" ry="22" /><ellipse cx="225" cy="98" rx="38" ry="22" />
          </g>
        </g>

        {/* Far hills */}
        <path d="M0 560 Q100 480 200 540 T400 520 V800 H0Z" fill="var(--g-hill-far)" />
        <path d="M0 610 Q120 560 240 600 T400 590 V800 H0Z" fill="var(--g-hill)" />
        <rect y={GROUND_Y} width="400" height="160" fill="var(--g-ground)" />

        {SIDE_TREES.map(t => (
          <SmallTree key={t.x} x={t.x} s={t.s} grow={Math.min(1, Math.max(0.0001, (ph.progress - t.at) / 0.15))} />
        ))}

        {/* Bushes */}
        {[[120, 1], [285, 0.9], [200, 0.7]].map(([x, s]) => (
          <g key={x} transform={`translate(${x} ${GROUND_Y + 4}) scale(${Math.max(0.0001, ph.bushes * s)})`} style={{ transition: 'transform 1s' }}>
            <ellipse cx="-16" cy="-8" rx="22" ry="16" fill="var(--g-leaf)" />
            <ellipse cx="14" cy="-10" rx="24" ry="18" fill="var(--g-leaf-dark)" />
          </g>
        ))}

        {/* Main tall tree */}
        <rect x={200 - trunkW / 2} y={GROUND_Y - trunkH} width={trunkW} height={trunkH + 4} rx={trunkW / 2} fill="var(--g-trunk)" style={{ transition: 'all 1s ease-out' }} />
        {ph.tree > 0.35 && (
          <g stroke="var(--g-trunk)" strokeLinecap="round" strokeWidth={trunkW * 0.45} style={{ transition: 'all 1s' }}>
            <line x1="200" y1={GROUND_Y - trunkH * 0.55} x2={200 - 40 * ph.tree} y2={GROUND_Y - trunkH * 0.72} />
            <line x1="200" y1={GROUND_Y - trunkH * 0.65} x2={200 + 44 * ph.tree} y2={GROUND_Y - trunkH * 0.82} />
          </g>
        )}
        {ph.tree > 0.35 && <Canopy cx={200 - 44 * ph.tree} top={GROUND_Y - trunkH * 0.8 - 40} scale={crownScale * 0.55} />}
        {ph.tree > 0.45 && <Canopy cx={200 + 48 * ph.tree} top={GROUND_Y - trunkH * 0.9 - 40} scale={crownScale * 0.55} />}
        <g className="garden-sway" style={{ animationPlayState: play, transformOrigin: `200px ${GROUND_Y}px` }}>
          <Canopy cx={200} top={crownTop} scale={crownScale} />
        </g>

        {/* Grass and flowers */}
        <g className="garden-sway-soft" style={{ animationPlayState: play }}>
          {BLADES.map(b => (
            <path key={b.x} d={`M${b.x} ${GROUND_Y + 2} q2 ${-b.h * ph.grass} 5 ${-b.h * 1.4 * ph.grass}`} stroke="var(--g-grass)" strokeWidth="2.4" fill="none" strokeLinecap="round" style={{ transition: 'd 1s' }} />
          ))}
        </g>
        {FLOWERS.map(f => (
          <g key={f.x} transform={`translate(${f.x} ${f.y}) scale(${Math.max(0.0001, ph.flowers)})`} style={{ transition: 'transform 1s' }}>
            {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-5" rx="3" ry="5" fill={f.c ? 'var(--g-flower-a)' : 'var(--g-flower-b)'} transform={`rotate(${a})`} />)}
            <circle r="2.6" fill="var(--g-sun)" />
          </g>
        ))}

        {/* Rain */}
        <g opacity={ph.rain} style={{ transition: 'opacity 2s' }}>
          {DROPS.map((d, i) => (
            <line key={i} x1={d.x} y1="0" x2={d.x - 4} y2={d.h} stroke="var(--g-rain)" strokeWidth="2" strokeLinecap="round"
              className="garden-drop" style={{ animationDelay: `${d.d}s`, animationPlayState: ph.rain > 0 ? play : 'paused' }} />
          ))}
        </g>
      </svg>
    </div>
  );
});
GrowingGardenScene.displayName = 'GrowingGardenScene';
