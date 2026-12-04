import React from 'react';
import { motion, type Transition } from 'motion/react';

const SPRING: Transition = { type: 'spring', stiffness: 460, damping: 24, mass: 0.7 };

export const AnimatedPlayPause: React.FC<{ isPlaying: boolean; className?: string }> = ({
  isPlaying,
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    {isPlaying ? (
      <motion.g
        key="pause"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={SPRING}
      >
        <rect x="6" y="4.5" width="4" height="15" rx="1.2" />
        <rect x="14" y="4.5" width="4" height="15" rx="1.2" />
      </motion.g>
    ) : (
      <motion.g
        key="play"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={SPRING}
      >
        <polygon points="7,4.5 20,12 7,19.5" />
      </motion.g>
    )}
  </svg>
);

export const AnimatedSkip: React.FC<{
  direction: 'back' | 'forward';
  className?: string;
}> = ({ direction, className = 'w-4 h-4' }) => (
  <motion.svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    whileHover={{ x: direction === 'forward' ? 1.5 : -1.5, scale: 1.06 }}
    whileTap={{ x: direction === 'forward' ? 3 : -3, scale: 0.92 }}
    transition={SPRING}
  >
    {direction === 'forward' ? (
      <>
        <polygon points="5 4 15 12 5 20 5 4" fill="currentColor" />
        <line x1="19" y1="5" x2="19" y2="19" />
      </>
    ) : (
      <>
        <polygon points="19 20 9 12 19 4 19 20" fill="currentColor" />
        <line x1="5" y1="19" x2="5" y2="5" />
      </>
    )}
  </motion.svg>
);

export const AnimatedShuffle: React.FC<{ active: boolean; className?: string }> = ({
  active,
  className = 'w-4 h-4',
}) => (
  <motion.svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    animate={active ? { scale: 1.08 } : { scale: 1 }}
    whileTap={{ scale: 0.88, rotate: -10 }}
    transition={SPRING}
  >
    <polyline points="16 3 21 3 21 8" />
    <line x1="4" y1="20" x2="21" y2="3" />
    <polyline points="21 16 21 21 16 21" />
    <line x1="15" y1="15" x2="21" y2="21" />
    <line x1="4" y1="4" x2="9" y2="9" />
  </motion.svg>
);

export const AnimatedRepeat: React.FC<{
  mode: 'off' | 'all' | 'one';
  className?: string;
}> = ({ mode, className = 'w-4 h-4' }) => (
  <motion.svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    animate={mode !== 'off' ? { scale: 1.08 } : { scale: 1 }}
    whileTap={{ rotate: 180, scale: 0.9 }}
    transition={SPRING}
  >
    <polyline points="17 2 21 6 17 10" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <polyline points="7 22 3 18 7 14" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    {mode === 'one' && (
      <path d="M11 10h1v4" strokeWidth={2.2} />
    )}
  </motion.svg>
);

export const AnimatedVolumeIcon: React.FC<{
  muted: boolean;
  volume?: number;
  className?: string;
}> = ({ muted, volume = 0.8, className = 'w-4 h-4' }) => (
  <motion.svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    whileTap={{ scale: 0.88 }}
    transition={SPRING}
  >
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fillOpacity={0.22} />
    {muted || volume <= 0.01 ? (
      <motion.g initial={{ opacity: 0.5 }} animate={{ opacity: 1 }}>
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </motion.g>
    ) : (
      <>
        <motion.path
          d="M15.54 8.46a5 5 0 0 1 0 7.07"
          animate={{ opacity: volume > 0.1 ? 1 : 0.2 }}
        />
        <motion.path
          d="M19.07 4.93a10 10 0 0 1 0 14.14"
          animate={{ opacity: volume > 0.55 ? 1 : 0.2 }}
        />
      </>
    )}
  </motion.svg>
);

export const AnimatedHeart: React.FC<{
  filled: boolean;
  className?: string;
}> = ({ filled, className = 'w-4 h-4' }) => (
  <motion.svg
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    animate={filled ? { scale: [1, 1.28, 1] } : { scale: 1 }}
    whileTap={{ scale: 0.82 }}
    transition={
      filled
        ? { duration: 0.34, times: [0, 0.45, 1], ease: [0.22, 1, 0.36, 1] }
        : SPRING
    }
  >
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </motion.svg>
);
