import React, { useId } from 'react';
import { motion } from 'motion/react';
import { useSettingsStore } from '../../stores/useSettingsStore';
import type { SpotTheme } from '../../types';

export interface SpotLogoProps {
  size?: number;
  className?: string;
  animateOnHover?: boolean;
  isPlaying?: boolean;
  theme?: SpotTheme;
}

/**
 * Spot S-Pulse Logo derived strictly from App_icon.md with two adaptive palettes:
 * - Spot Music ("music"): Vivid emerald gradient (#22E56B -> #14B852) + white pulse waves.
 * - Spot Studio ("studio"): Editorial ink gradient (#262624 -> #111111) + warm paper (#F5F5F2) pulse waves.
 */
export const SpotLogo: React.FC<SpotLogoProps> = ({
  size = 28,
  className = '',
  animateOnHover = true,
  isPlaying = false,
  theme,
}) => {
  const storeTheme = useSettingsStore((s) => s.settings.theme);
  const resolvedTheme = theme ?? storeTheme;
  const isStudio = resolvedTheme === 'studio';

  const uid = useId().replace(/:/g, '');
  const gradId = `spot-logo-grad-${uid}`;

  const stopStart = isStudio ? '#262624' : '#22E56B';
  const stopEnd = isStudio ? '#111111' : '#14B852';
  const markColor = isStudio ? '#F5F5F2' : '#FFFFFF';

  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      data-logo-theme={resolvedTheme}
      className={`shrink-0 select-none ${className}`.trim()}
      aria-hidden="true"
      whileHover={animateOnHover ? { scale: 1.07, rotate: -3 } : undefined}
      whileTap={animateOnHover ? { scale: 0.94 } : undefined}
      animate={
        isPlaying
          ? {
              scale: [1, 1.03, 1],
            }
          : { scale: 1 }
      }
      transition={
        isPlaying
          ? {
              duration: 2.2,
              repeat: Infinity,
              ease: 'easeInOut',
            }
          : { type: 'spring', stiffness: 420, damping: 24 }
      }
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={stopStart} />
          <stop offset="100%" stopColor={stopEnd} />
        </linearGradient>
      </defs>

      {/* Main Circular Foundation */}
      <circle cx="256" cy="256" r="240" fill={`url(#${gradId})`} />

      {/* Crisp Subtle Outer Pulse Waves from App_icon.md */}
      <g
        fill="none"
        stroke={markColor}
        strokeWidth="22"
        strokeLinecap="round"
        opacity={isStudio ? '0.45' : '0.5'}
      >
        <path d="M 387.6 180 A 152 152 0 0 1 387.6 332" />
        <path d="M 124.4 332 A 152 152 0 0 1 124.4 180" />
      </g>

      {/* Geometric Inner S-Pulse & Center Node from App_icon.md */}
      <g fill="none" stroke={markColor} strokeWidth="32" strokeLinecap="round">
        <path d="M 309.7 143 A 62 62 0 1 0 215.4 220.9" />
        <path d="M 296.6 291.1 A 62 62 0 1 1 202.3 369" />
      </g>
      <circle cx="256" cy="256" r="24" fill={markColor} />
    </motion.svg>
  );
};
