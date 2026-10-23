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
    sprout: 1 - ramp(0.12, 0.22),
    grass: ramp(0.05, 0.45),
    bushes: ramp(0.3, 0.8),
    flowers: ramp(0.65, 0.95),
    rain: rainIn * (1 - rainOut),
    sun: ramp(0.6, 0.75),
  };
};

// Island glade centre (viewBox 400x800)
const GX = 200;
const GY = 560;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const grow = (p: number, a: number, b: number) => Math.max(0.0001, clamp((p - a) / (b - a)));

// Leaf clusters of the full tree: position relative to trunk top, appear order.
const CLUSTERS = [
  { x: -62, y: 30, r: 36, at: 0.2, c: 'dark' },
  { x: 62, y: 26, r: 38, at: 0.23, c: 'dark' },
  { x: -36, y: -6, r: 42, at: 0.275, c: 'mid' },
  { x: 40, y: -10, r: 44, at: 0.32, c: 'mid' },
  { x: 0, y: -40, r: 48, at: 0.365, c: 'mid' },
  { x: -78, y: -14, r: 30, at: 0.425, c: 'mid' },
  { x: 80, y: -20, r: 30, at: 0.455, c: 'mid' },
  { x: -30, y: -66, r: 34, at: 0.5, c: 'light' },
  { x: 34, y: -64, r: 34, at: 0.53, c: 'light' },
  { x: 0, y: -92, r: 30, at: 0.575, c: 'light' },
  { x: -52, y: -42, r: 24, at: 0.62, c: 'light' },
  { x: 56, y: -44, r: 24, at: 0.65, c: 'light' },
];
const FILL: Record<string, string> = { dark: 'var(--g-leaf-dark)', mid: 'var(--g-leaf)', light: 'var(--g-leaf-light)' };
const BLADES = Array.from({ length: 26 }, (_, i) => ({ a: (i / 26) * Math.PI * 2, h: 6 + ((i * 7) % 7) }));
const FLOWERS = [[-120, 18], [-70, 44], [95, 36], [130, 8], [30, 52], [-140, -4]];
const DROPS = Array.from({ length: 36 }, (_, i) => ({ x: (i * 53) % 400, d: (i % 6) * 0.17, h: 14 + (i % 3) * 6 }));

const ENV = [
  { x: 40, y: 500, s: 0.5, at: 0.15 }, { x: 360, y: 505, s: 0.55, at: 0.25 },
  { x: 95, y: 470, s: 0.38, at: 0.35 }, { x: 310, y: 465, s: 0.4, at: 0.45 },
  { x: 15, y: 640, s: 0.7, at: 0.55 }, { x: 385, y: 650, s: 0.75, at: 0.65 },
  { x: 140, y: 445, s: 0.3, at: 0.75 }, { x: 265, y: 440, s: 0.32, at: 0.85 },
];
const BUSHES = [{ x: 85, y: 590, at: 0.2 }, { x: 320, y: 595, at: 0.3 }, { x: 130, y: 625, at: 0.5 }, { x: 275, y: 628, at: 0.6 }, { x: 60, y: 545, at: 0.7 }, { x: 345, y: 548, at: 0.8 }];
const MiniTree = ({ x, y, s, g }: { x: number; y: number; s: number; g: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s * g})`} style={{ transition: 'transform 1.4s ease-out' }}>
    <ellipse cx="0" cy="2" rx="34" ry="8" fill="var(--g-shadow)" opacity="0.3" />
    <path d="M-5 0 L-3 -70 L3 -70 L5 0Z" fill="var(--g-trunk)" />
    <path d="M0 -40 l-18 -16 M0 -50 l16 -14" stroke="var(--g-trunk)" strokeWidth="4" strokeLinecap="round" />
    <circle cx="-22" cy="-70" r="24" fill="var(--g-leaf-dark)" /><circle cx="22" cy="-72" r="24" fill="var(--g-leaf-dark)" />
    <circle cx="0" cy="-92" r="30" fill="var(--g-leaf)" /><circle cx="-14" cy="-108" r="18" fill="var(--g-leaf-light)" />
    <circle cx="14" cy="-104" r="18" fill="var(--g-leaf-light)" /><circle cx="-8" cy="-112" r="8" fill="var(--g-leaf-glow)" opacity="0.4" />
  </g>
);

/**
 * Forest-style focus scene: soft blurred green world with a glowing glade.
 * A seed sprouts, becomes a sapling, then grows into a complete tree
 * (trunk, branches and a layered full crown) as the session progresses.
 */
export const GrowingGardenScene = memo(({ progress, running }: { progress: number; running: boolean }) => {
  const ph = gardenPhase(progress);
  const p = ph.progress;
  const play = running ? 'running' : 'paused';

  // Trunk grows from 0 to 190 tall
  const t = grow(p, 0.08, 0.85);
  const trunkH = 14 + t * 236;
  const trunkW = 4 + t * 22;
  const topY = GY - trunkH;
  const crownScale = 0.6 + 0.95 * clamp((p - 0.2) / 0.8);
  const branch = grow(p, 0.25, 0.6);

  return (
    <div className="absolute inset-0 focus-garden overflow-hidden" aria-hidden>
      <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <defs>
          <linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--g-sky-top)" />
            <stop offset="1" stopColor="var(--g-sky-bottom)" />
          </linearGradient>
          <radialGradient id="g-glade" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="var(--g-glade)" />
            <stop offset="0.75" stopColor="var(--g-glade)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--g-glade)" stopOpacity="0" />
          </radialGradient>
          <filter id="g-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="28" /></filter>
          <filter id="g-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>

        <rect width="400" height="800" fill="url(#g-sky)" />
        {/* Soft out-of-focus forest shapes */}
        <g filter="url(#g-blur)" className="garden-clouds" style={{ animationPlayState: play }}>
          <ellipse cx="260" cy="230" rx="190" ry="60" fill="var(--g-shade)" opacity="0.5" />
          <ellipse cx="360" cy="380" rx="120" ry="90" fill="var(--g-haze)" opacity="0.55" />
          <ellipse cx="80" cy="470" rx="140" ry="80" fill="var(--g-shade)" opacity="0.45" />
          <ellipse cx="380" cy="80" rx="90" ry="70" fill="var(--g-haze)" opacity="0.6" />
          <ellipse cx="200" cy="760" rx="260" ry="80" fill="var(--g-shade)" opacity="0.5" />
        </g>
        <rect width="400" height="800" fill="var(--g-storm)" opacity={ph.rain * 0.35} style={{ transition: 'opacity 2s' }} />
        <circle cx="330" cy={200 - ph.sun * 60} r="90" fill="var(--g-sun)" opacity={ph.sun * 0.35} filter="url(#g-blur)" style={{ transition: 'all 2s' }} />

        {ENV.filter(e => e.y < GY).map((e, i) => <MiniTree key={i} {...e} g={grow(p, e.at, e.at + 0.12)} />)}
        {/* Glowing glade */}
        <ellipse cx={GX} cy={GY + 10} rx="190" ry="95" fill="url(#g-glade)" filter="url(#g-soft)" />
        <ellipse cx={GX} cy={GY + 2} rx={26 + t * 50} ry={6 + t * 9} fill="var(--g-shadow)" opacity="0.35" style={{ transition: 'all 1s' }} />

        {/* Grass tufts around the tree */}
        <g opacity={ph.grass} style={{ transition: 'opacity 1s' }}>
          {BLADES.map((b, i) => {
            const x = GX + Math.cos(b.a) * 120;
            const y = GY + 14 + Math.sin(b.a) * 50;
            return <path key={i} d={`M${x} ${y} l-3 ${-b.h} M${x} ${y} l3 ${-b.h - 2}`} stroke="var(--g-grass)" strokeWidth="2" strokeLinecap="round" />;
          })}
        </g>
        {FLOWERS.map(([dx, dy], i) => (
          <g key={i} transform={`translate(${GX + dx} ${GY + dy}) scale(${Math.max(0.0001, ph.flowers)})`} style={{ transition: 'transform 1s' }}>
            {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-4" rx="2.4" ry="4" fill={i % 2 ? 'var(--g-flower-a)' : 'var(--g-flower-b)'} transform={`rotate(${a})`} />)}
            <circle r="2" fill="var(--g-sun)" />
          </g>
        ))}

        {BUSHES.map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y}) scale(${grow(p, b.at, b.at + 0.1)})`} style={{ transition: 'transform 1s' }}>
            <circle cx="-12" cy="-8" r="14" fill="var(--g-leaf)" /><circle cx="10" cy="-10" r="16" fill="var(--g-leaf-dark)" /><circle cx="-2" cy="-18" r="11" fill="var(--g-leaf-light)" />
          </g>
        ))}
        {/* Seed sprout (fades as the trunk takes over) */}
        <g opacity={ph.sprout} transform={`translate(${GX} ${GY})`} style={{ transition: 'opacity 1s' }}>
          <path d="M0 0 V-22" stroke="var(--g-leaf)" strokeWidth="3" strokeLinecap="round" />
          <path d="M0 -18 C-14 -30 -22 -18 -18 -10 C-10 -10 -4 -14 0 -18Z" fill="var(--g-leaf-light)" />
          <path d="M0 -20 C14 -34 24 -22 20 -12 C12 -12 4 -16 0 -20Z" fill="var(--g-leaf)" />
        </g>

        {/* Full tree */}
        <g opacity={clamp((p - 0.1) / 0.08)} className="garden-sway" style={{ animationPlayState: play, transformOrigin: `${GX}px ${GY}px`, transition: 'opacity 1s' }}>
          {/* Trunk with root flare */}
          <path
            d={`M${GX - trunkW / 2} ${GY} Q${GX - trunkW * 0.9} ${GY + 2} ${GX - trunkW} ${GY + 3} L${GX + trunkW} ${GY + 3} Q${GX + trunkW * 0.9} ${GY + 2} ${GX + trunkW / 2} ${GY}
               L${GX + trunkW * 0.32} ${topY} L${GX - trunkW * 0.32} ${topY} Z`}
            fill="var(--g-trunk)" style={{ transition: 'd 1s ease-out' }}
          />
          {/* Branches */}
          <g stroke="var(--g-trunk)" strokeLinecap="round" fill="none" opacity={branch > 0.01 ? 1 : 0} style={{ transition: 'all 1s' }}>
            <path d={`M${GX} ${GY - trunkH * 0.55} q${-30 * branch} ${-14 * branch} ${-60 * branch} ${-34 * branch}`} strokeWidth={trunkW * 0.42} />
            <path d={`M${GX} ${GY - trunkH * 0.68} q${32 * branch} ${-12 * branch} ${62 * branch} ${-36 * branch}`} strokeWidth={trunkW * 0.38} />
            <path d={`M${GX} ${GY - trunkH * 0.85} q${-14 * branch} ${-16 * branch} ${-30 * branch} ${-40 * branch}`} strokeWidth={trunkW * 0.3} />
            <path d={`M${GX} ${GY - trunkH * 0.88} q${16 * branch} ${-16 * branch} ${32 * branch} ${-40 * branch}`} strokeWidth={trunkW * 0.3} />
          </g>
          {/* Sapling leaves before the crown fills in */}
          <g opacity={1 - grow(p, 0.22, 0.32)} transform={`translate(${GX} ${topY})`} style={{ transition: 'opacity 1s' }}>
            <ellipse cx="-12" cy="-4" rx="16" ry="8" fill="var(--g-leaf)" transform="rotate(-25)" />
            <ellipse cx="12" cy="-6" rx="16" ry="8" fill="var(--g-leaf-light)" transform="rotate(25)" />
            <ellipse cx="0" cy="-14" rx="9" ry="14" fill="var(--g-leaf-dark)" />
          </g>
          {/* Layered crown */}
          <g transform={`translate(${GX} ${topY - 20}) scale(${crownScale})`}>
            {CLUSTERS.map((c, i) => {
              const s = grow(p, c.at, c.at + 0.1);
              return (
                <g key={i} transform={`translate(${c.x} ${c.y}) scale(${s})`} style={{ transition: 'transform 1.2s ease-out' }}>
                  <circle r={c.r} fill={FILL[c.c]} />
                  <circle cx={-c.r * 0.3} cy={-c.r * 0.35} r={c.r * 0.45} fill="var(--g-leaf-glow)" opacity="0.28" />
                </g>
              );
            })}
          </g>
        </g>

        {ENV.filter(e => e.y >= GY).map((e, i) => <MiniTree key={i} {...e} g={grow(p, e.at, e.at + 0.12)} />)}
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
