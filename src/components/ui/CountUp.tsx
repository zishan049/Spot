import React, { useEffect, useRef } from 'react';
import { useMotionValue, useSpring } from 'motion/react';

interface CountUpProps {
  to: number;
  from?: number;
  className?: string;
  separator?: string;
}

export const CountUp: React.FC<CountUpProps> = ({
  to,
  from = 0,
  className = '',
  separator = ',',
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(from);
  const springValue = useSpring(motionValue, {
    damping: 26,
    stiffness: 180,
  });

  const format = (n: number) => {
    const rounded = Math.round(n);
    const formatted = Intl.NumberFormat('en-US', {
      useGrouping: Boolean(separator),
    }).format(rounded);
    return separator ? formatted.replace(/,/g, separator) : formatted;
  };

  useEffect(() => {
    if (ref.current) {
      ref.current.textContent = format(to);
    }
    motionValue.set(to);
  }, [to, motionValue]);

  useEffect(() => {
    const unsub = springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = format(latest);
      }
    });
    return () => unsub();
  }, [springValue]);

  return (
    <span ref={ref} className={className}>
      {format(to)}
    </span>
  );
};
