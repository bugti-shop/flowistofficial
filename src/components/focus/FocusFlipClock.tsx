import { useEffect, useRef, useState } from 'react';

// Flip-clock style digit panels. Scales by the smaller viewport axis so it
// never looks "over-zoomed" in landscape OR portrait. A visible colon-gap
// separates minutes from seconds (and hours from minutes) at all zoom levels.

const Digit = ({ d }: { d: string }) => {
  const [shown, setShown] = useState(d);
  const [flipping, setFlipping] = useState(false);
  const prev = useRef(d);

  useEffect(() => {
    if (prev.current === d) return;
    setFlipping(true);
    const id = setTimeout(() => {
      setShown(d);
      setFlipping(false);
      prev.current = d;
    }, 220);
    return () => clearTimeout(id);
  }, [d]);

  return (
    <div
      className="focus-flip-digit"
    >
      <div
        className="focus-flip-number"
        style={{
          transition: 'opacity 200ms',
          opacity: flipping ? 0.6 : 1,
          transform: flipping ? 'scaleY(0.98)' : 'scaleY(1)',
        }}
      >
        {shown}
      </div>
      <div className="focus-flip-seam" />
    </div>
  );
};

// Visible colon-style separator between digit groups.
const GroupGap = () => (
  <div className="focus-flip-colon" aria-hidden><span /><span /></div>
);

interface Props {
  hours: number;
  minutes: number;
  seconds: number;
  showHours: boolean;
}

export const FocusFlipClock = ({ hours, minutes, seconds, showHours }: Props) => {
  const m = String(minutes).padStart(2, '0');
  const s = String(seconds).padStart(2, '0');
  const h = String(hours).padStart(2, '0');

  return (
    <div className="focus-flip-clock" role="timer" aria-label={`${h}:${m}:${s}`}>
      {showHours && (
        <>
          <Digit d={h[0]} />
          <Digit d={h[1]} />
          <GroupGap />
        </>
      )}
      <Digit d={m[0]} />
      <Digit d={m[1]} />
      <GroupGap />
      <Digit d={s[0]} />
      <Digit d={s[1]} />
    </div>
  );
};
