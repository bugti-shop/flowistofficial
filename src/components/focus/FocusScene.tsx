import { memo, useId } from 'react';
import { GrowingGardenScene } from './GrowingGardenScene';
import { focusScenePhase, type FocusSceneId } from './focusScenes';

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
          </g>}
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
      </svg>
    </div>
  );
});
FocusScene.displayName = 'FocusScene';