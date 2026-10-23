import { memo, useEffect, useRef } from 'react';
import growthVideo from '@/assets/videos/focus-growth.mp4.asset.json';

const clamp = (v: number) => Math.min(1, Math.max(0, v || 0));

/** Maps session progress (0..1) to a video timestamp so the clip spans the whole focus session. */
export const videoTimeForProgress = (progress: number, duration: number) =>
  duration > 0 ? clamp(progress) * Math.max(0, duration - 0.05) : 0;

/** The growth video is scrubbed by elapsed focus time, never played at its own speed. */
export const GrowingGardenScene = memo(({ progress }: { progress: number; running?: boolean }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const seek = () => {
    const v = ref.current;
    if (!v || !v.duration || Number.isNaN(v.duration)) return;
    const t = videoTimeForProgress(progressRef.current, v.duration);
    if (Math.abs(v.currentTime - t) > 0.03) v.currentTime = t;
  };

  useEffect(seek, [progress]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-background" aria-hidden>
      <video
        ref={ref}
        src={growthVideo.url}
        muted
        playsInline
        preload="auto"
        onLoadedMetadata={seek}
        onLoadedData={seek}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </div>
  );
});
GrowingGardenScene.displayName = 'GrowingGardenScene';
