import { memo, useId } from 'react';
import { GrowingGardenScene } from './GrowingGardenScene';
import { focusScenePhase, type FocusSceneId } from './focusScenes';

const ORION = [[130, 235], [275, 250], [180, 335], [205, 345], [230, 355], [140, 455], [280, 475]];
const LINKS = [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]];
const PARTICLES = Array.from({ length: 32 }, (_, i) => ({ x: (i * 47) % 400, y: (i * 83) % 620 }));

export const FocusScene = memo(({ scene, progress, running, durationSec }: {
  scene: FocusSceneId; progress: number; running: boolean; durationSec: number;
}) => {
  const id = useId().replace(/:/g, '');
  const ph = focusScenePhase(progress, durationSec);
  if (scene === 'tree') return <GrowingGardenScene progress={progress} running={running} />;
  const active = running && ph.progress < 1;
  return (
    <div className={`absolute inset-0 overflow-hidden focus-art focus-art-${scene}`} data-focus-scene={scene} data-progress={ph.progress} data-running={active} aria-hidden="true">
      <svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
        <defs>
          <linearGradient id={`${id}-sky`} x2="0" y2="1"><stop stopColor="var(--scene-sky)" /><stop offset="1" stopColor="var(--scene-horizon)" /></linearGradient>
          <clipPath id={`${id}-build`}><rect x="45" y={500 - ph.pyramidHeight} width="310" height={ph.pyramidHeight + 1} /></clipPath>
          <clipPath id={`${id}-pyramid`}><path d="M200 290 L55 495 L225 510 L345 485Z" /></clipPath>
          <clipPath id={`${id}-jar`}><path d="M128 270 Q118 286 112 315 L105 475 Q104 500 130 505 H270 Q296 500 295 475 L288 315 Q282 286 272 270Z" /></clipPath>
        </defs>
        <rect width="400" height="800" fill={`url(#${id}-sky)`} />
        {scene === 'mountain' && <>
          <circle cx="310" cy="175" r="32" fill="var(--scene-light)" opacity="0.8" />
          <path d="M0 475 Q75 443 175 472 T400 465 V800 H0Z" fill="var(--scene-ground)" />
          <path d="M0 535 Q110 498 245 535 T400 528 M0 590 Q130 553 270 590 T400 580" fill="none" stroke="var(--scene-detail)" strokeWidth="1" opacity="0.4" />
          <ellipse cx="208" cy="502" rx="152" ry="15" fill="var(--scene-shadow)" opacity="0.3" />
          <g clipPath={`url(#${id}-build)`}>
            <path d="M200 290 L55 495 L225 510Z" fill="var(--scene-object)" />
            <path d="M200 290 L225 510 L345 485Z" fill="var(--scene-shade)" />
            <g clipPath={`url(#${id}-pyramid)`}>
              {Array.from({ length: 24 }, (_, i) => <path key={i} d={`M55 ${298 + i * 9} H345`} stroke="var(--scene-detail)" strokeWidth="0.8" opacity="0.5" />)}
              {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${75 + i * 20} 510 L200 290`} stroke="var(--scene-detail)" strokeWidth="0.5" opacity="0.25" />)}
            </g>
          </g>
          {ph.progress < 1 && <g opacity={running ? 0.8 : 0.2}>
            {Array.from({ length: 28 }, (_, i) => <circle key={i} cx={198 + ((i * 7) % 11) - 5} cy={75 + i * (405 - ph.pyramidHeight) / 28} r={i % 3 === 0 ? 1.3 : 0.8} fill="var(--scene-light)" className="focus-sand" style={{ animationDelay: `${-i * 0.13}s` }} />)}
            <path d={`M187 ${500 - ph.pyramidHeight} Q200 ${488 - ph.pyramidHeight} 213 ${500 - ph.pyramidHeight}`} fill="none" stroke="var(--scene-light)" strokeWidth="2" />
          </g>}
        </>}
        {scene === 'constellation' && <>
          {PARTICLES.map((s, i) => <circle key={i} cx={s.x} cy={s.y + 70} r="0.7" fill="var(--scene-light)" opacity="0.22" />)}
          <g opacity={ph.connected ? 0.7 : 0} className="focus-growth">
            {LINKS.map(([a, b], i) => <line key={i} x1={ORION[a]?.[0]} y1={ORION[a]?.[1]} x2={ORION[b]?.[0]} y2={ORION[b]?.[1]} stroke="var(--scene-detail)" strokeWidth="1.2" />)}
          </g>
          {ORION.map(([x, y], i) => <g key={i} opacity={i < ph.stars ? 1 : 0} className="focus-growth">
            <path d={`M${x - 7} ${y} H${x + 7} M${x} ${y - 7} V${y + 7}`} stroke="var(--scene-detail)" strokeWidth="0.6" />
            <circle cx={x} cy={y} r="2.6" fill="var(--scene-light)" className="focus-star" style={{ animationDelay: `${-i}s` }} />
          </g>)}
          <path d="M0 590 L80 540 L145 580 L255 535 L400 590 V800 H0Z" fill="var(--scene-ground)" />
        </>}
        {scene === 'campfire' && <>
          <path d="M0 490 Q200 460 400 490 V800 H0Z" fill="var(--scene-ground)" />
          <ellipse cx="200" cy="500" rx={55 + ph.fire * 45} ry="20" fill="var(--scene-shade)" opacity="0.2" />
          <g stroke="var(--scene-detail)" strokeWidth="16" strokeLinecap="round"><path d="M150 483 L249 514 M153 514 L244 483" /></g>
          <g stroke="var(--scene-shadow)" strokeWidth="2" opacity="0.7"><path d="M155 485 L241 511 M159 511 L239 487" /></g>
          <g transform={`translate(200 495) scale(${ph.fire})`} className="focus-growth">
            <g className="focus-flame">
              <path d="M0 0 C-65 -10 -48 -65 -30 -90 C-24 -65 -10 -70 -14 -108 C-17 -135 4 -145 10 -175 C40 -132 22 -107 36 -85 C45 -105 49 -112 51 -120 C79 -60 53 -8 0 0Z" fill="var(--scene-object)" />
              <path d="M0 -4 C-35 -16 -26 -51 -12 -72 C-5 -58 8 -68 5 -103 C40 -65 45 -16 0 -4Z" fill="var(--scene-light)" />
            </g>
          </g>
          {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={178 + (i * 13) % 48} cy="469" r="1.5" fill="var(--scene-light)" opacity={ph.fire} className="focus-ember" style={{ animationDelay: `${-i * 0.4}s` }} />)}
        </>}
        {scene === 'terrarium' && <>
          <path d="M0 525 Q200 505 400 525 V800 H0Z" fill="var(--scene-ground)" />
          <ellipse cx="200" cy="515" rx="110" ry="15" fill="var(--scene-shadow)" opacity="0.22" />
          <g clipPath={`url(#${id}-jar)`}>
            <path d="M110 280 H290 V510 H110Z" fill="var(--scene-light)" opacity="0.08" />
            <path d={`M103 ${505 - ph.soil * 53} Q190 ${495 - ph.soil * 53} 297 ${505 - ph.soil * 53} V510 H103Z`} fill="var(--scene-detail)" />
            <g opacity={ph.moss} className="focus-growth">
              <path d="M108 452 Q137 422 162 441 Q190 418 222 440 Q258 421 290 451 L290 466 Q200 451 108 466Z" fill="var(--scene-object)" />
              {[[146, 441], [203, 440], [252, 444]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y}) scale(${ph.moss})`}><path d="M0 0 Q-4 -28 5 -53" fill="none" stroke="var(--scene-object)" strokeWidth="3" /><path d="M0 -20 Q-29 -42 -22 -20 Q-12 -12 0 -20 M2 -33 Q25 -56 24 -33 Q12 -23 2 -33Z" fill="var(--scene-shade)" /></g>)}
            </g>
            <g opacity={ph.stones} className="focus-growth"><ellipse cx="175" cy="462" rx="17" ry="10" fill="var(--scene-stone)" /><ellipse cx="230" cy="467" rx="11" ry="7" fill="var(--scene-stone)" /><ellipse cx="251" cy="461" rx="7" ry="5" fill="var(--scene-stone)" /></g>
            <g opacity={ph.dew} className="focus-growth">{PARTICLES.slice(0, 14).map((s, i) => <ellipse key={i} cx={123 + s.x % 150} cy={300 + s.y % 175} rx="1.7" ry="3" fill="var(--scene-light)" opacity="0.65" />)}</g>
          </g>
          <path d="M128 270 Q118 286 112 315 L105 475 Q104 500 130 505 H270 Q296 500 295 475 L288 315 Q282 286 272 270Z" fill="none" stroke="var(--scene-light)" strokeWidth="2" opacity="0.6" />
          <path d="M119 340 L115 466 M277 325 L283 437" stroke="var(--scene-light)" strokeWidth="5" strokeLinecap="round" opacity="0.2" />
          <rect x="125" y="257" width="150" height="17" rx="5" fill="var(--scene-detail)" />
          <ellipse cx="200" cy="257" rx="75" ry="5" fill="var(--scene-shade)" />
        </>}
      </svg>
    </div>
  );
});
FocusScene.displayName = 'FocusScene';