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
          <clipPath id={`${id}-jupiter`}><circle cx="316" cy="275" r="26" /></clipPath>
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
          <g transform={`translate(200 500) scale(${ph.mountainWidth / 350} ${ph.pyramidHeight / 210})`}>
            <path d="M-175 0 Q-127 -32 -85 -75 Q-45 -115 -9 -190 Q0 -211 12 -184 Q48 -130 80 -91 Q124 -48 175 0Z" fill="var(--scene-object)" />
            <path d="M-9 -190 Q0 -211 12 -184 Q48 -130 80 -91 Q124 -48 175 0 L16 -9 Q38 -57 17 -97 Q31 -133 -9 -190Z" fill="var(--scene-shade)" />
            <path d="M-164 -4 Q-75 -15 -38 -58 M-131 -17 Q-64 -48 -34 -99 M31 -112 Q69 -63 130 -19 M-25 -120 Q-8 -157 -9 -181" fill="none" stroke="var(--scene-detail)" strokeWidth="1.3" opacity="0.3" />
            <path d="M-139 -8 Q-90 -25 -58 -56 M-61 -90 Q-37 -115 -22 -152" fill="none" stroke="var(--scene-light)" strokeWidth="2" opacity="0.35" />
          </g>
          {ph.progress < 1 && <g opacity={running ? 0.8 : 0.2}>
            {Array.from({ length: 28 }, (_, i) => <circle key={i} cx={198 + ((i * 7) % 11) - 5} cy={75 + i * (405 - ph.pyramidHeight) / 28} r={i % 3 === 0 ? 1.3 : 0.8} fill="var(--scene-light)" className="focus-sand" style={{ animationDelay: `${-i * 0.13}s` }} />)}
            <path d={`M187 ${500 - ph.pyramidHeight} Q200 ${488 - ph.pyramidHeight} 213 ${500 - ph.pyramidHeight}`} fill="none" stroke="var(--scene-light)" strokeWidth="2" />
          </g>}
        </>}
        {scene === 'constellation' && <>
          <circle cx="83" cy="180" r="29" fill="var(--scene-light)" />
          <g fill="var(--scene-moon-crater)" opacity="0.35"><circle cx="71" cy="169" r="7" /><circle cx="95" cy="187" r="9" /><circle cx="77" cy="194" r="4" /></g>
          <g clipPath={`url(#${id}-jupiter)`}>
            <circle cx="316" cy="275" r="26" fill="var(--scene-planet)" />
            {[257, 267, 278, 291].map(y => <path key={y} d={`M288 ${y} Q316 ${y + 8} 345 ${y - 1}`} fill="none" stroke="var(--scene-planet-band)" strokeWidth="5" />)}
            <ellipse cx="325" cy="283" rx="7" ry="3" fill="var(--scene-planet-band)" />
          </g>
          <circle cx="340" cy="214" r="6" fill="var(--scene-detail)" />
          <g fill="var(--scene-cloud)" opacity="0.45" className="focus-cloud">
            <path d="M-30 223 Q-7 211 18 215 Q30 198 49 207 Q68 202 78 217 Q100 211 118 225 Q61 234 -30 223Z" />
            <path d="M252 384 Q270 369 293 373 Q311 359 329 373 Q354 366 377 385 Q316 393 252 384Z" />
          </g>
          <g fill="none" stroke="var(--scene-light)" strokeWidth="1.3" strokeLinecap="round" opacity="0.65" className="focus-birds">
            {[0, 1, 2].map(i => <path key={i} d={`M${62 + i * 24} ${338 + i * 9} q6 -5 12 1 q6 -6 12 -2`} />)}
          </g>
          {PARTICLES.map((s, i) => <circle key={i} cx={s.x} cy={s.y + 70} r="0.7" fill="var(--scene-light)" opacity="0.22" />)}
          <g opacity={ph.connected ? 0.7 : 0} className="focus-growth">
            {LINKS.map(([a, b], i) => <line key={i} x1={ORION[a]?.[0]} y1={ORION[a]?.[1]} x2={ORION[b]?.[0]} y2={ORION[b]?.[1]} stroke="var(--scene-detail)" strokeWidth="1.2" />)}
          </g>
          {ORION.map(([x, y], i) => <g key={i} opacity={i < ph.stars ? 1 : 0} className="focus-growth">
            <path d={`M${x - 7} ${y} H${x + 7} M${x} ${y - 7} V${y + 7}`} stroke="var(--scene-detail)" strokeWidth="0.6" />
            <circle cx={x} cy={y} r="2.6" fill="var(--scene-light)" className="focus-star" style={{ animationDelay: `${-i}s` }} />
          </g>)}
          <path d="M0 575 L72 470 L149 555 L245 460 L337 535 L400 499 V800 H0Z" fill="var(--scene-ridge)" />
          <path d="M48 504 L72 470 L104 506 L83 498 L72 488 L64 503Z M213 498 L245 460 L282 501 L252 485 L244 480 L232 497Z" fill="var(--scene-snow)" />
          <path d="M0 614 L92 548 L177 598 L295 529 L400 598 V800 H0Z" fill="var(--scene-ground)" />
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

            </g>
            <g opacity={ph.stones} className="focus-growth"><ellipse cx="175" cy="462" rx="17" ry="10" fill="var(--scene-stone)" /><ellipse cx="230" cy="467" rx="11" ry="7" fill="var(--scene-stone)" /><ellipse cx="251" cy="461" rx="7" ry="5" fill="var(--scene-stone)" /></g>
            <g opacity={ph.dew} className="focus-growth">{PARTICLES.slice(0, 14).map((s, i) => <ellipse key={i} cx={123 + s.x % 150} cy={300 + s.y % 175} rx="1.7" ry="3" fill="var(--scene-light)" opacity="0.65" />)}</g>
          </g>
          <g opacity={1 - ph.jarBreak * 0.8}>
            <path d="M128 270 Q118 286 112 315 L105 475 Q104 500 130 505 H270 Q296 500 295 475 L288 315 Q282 286 272 270Z" fill="none" stroke="var(--scene-light)" strokeWidth="2" opacity="0.6" />
            <path d="M119 340 L115 466 M277 325 L283 437" stroke="var(--scene-light)" strokeWidth="5" strokeLinecap="round" opacity="0.2" />
          </g>
          <g opacity={ph.plantGrowth}>
            {Array.from({ length: 7 }, (_, i) => {
              const height = (190 + (i % 3) * 31) * ph.plantGrowth;
              const x = 128 + i * 24;
              const y = 453 + (i % 2) * 12;
              const width = 12 + ph.plantGrowth * 26;
              return <g key={i} transform={`translate(${x} ${y})`}>
                <path d={`M0 0 V${-height}`} stroke="var(--scene-trunk)" strokeWidth={2 + ph.plantGrowth * 3} />
                {[0.3, 0.5, 0.7, 0.9].map((level, j) => <path key={j} d={`M0 ${-height} L${-width * level} ${-height * (1 - level)} Q0 ${-height * (1 - level) + 10} ${width * level} ${-height * (1 - level)}Z`} fill={i % 2 ? 'var(--scene-pine)' : 'var(--scene-object)'} />)}
              </g>;
            })}
          </g>
          <g transform={`translate(0 ${-ph.jarBreak * 70})`} opacity={1 - ph.jarBreak}>
            <rect x="125" y="257" width="150" height="17" rx="5" fill="var(--scene-detail)" />
            <ellipse cx="200" cy="257" rx="75" ry="5" fill="var(--scene-shade)" />
          </g>
          <g opacity={ph.jarBreak} fill="var(--scene-light)" fillOpacity="0.15" stroke="var(--scene-light)" strokeWidth="1">
            <path d={`M${107 - ph.jarBreak * 25} 420 l-20 57 29 -20Z`} />
            <path d={`M${292 + ph.jarBreak * 25} 401 l23 61 -25 -9Z`} />
            <path d="M102 512 l24 -10 17 11Z M263 513 l16 -12 29 11Z" />
          </g>
          <path d="M120 314 l11 27 -10 19 12 17 M280 331 l-13 22 15 18 -8 26" fill="none" stroke="var(--scene-light)" opacity={ph.jarBreak * (1 - ph.jarBreak)} />
        </>}
      </svg>
    </div>
  );
});
FocusScene.displayName = 'FocusScene';