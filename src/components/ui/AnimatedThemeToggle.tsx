import React from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface AnimatedThemeToggleProps {
  isStudio: boolean;
  onToggle: () => void;
  showLabel?: boolean;
  className?: string;
  testId?: string;
}

/**
 * Animated Theme Toggle derived from 21st.dev axai-kaizoku/animated-theme-toggle.
 * Morphs smoothly between Sun rays (Spot Studio) and Moon (Spot Music).
 */
export const AnimatedThemeToggle: React.FC<AnimatedThemeToggleProps> = ({
  isStudio,
  onToggle,
  showLabel = true,
  className,
  testId = 'theme-toggle',
}) => {
  const isMusic = !isStudio;

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onToggle}
      title={`Switch to ${isMusic ? 'Spot Studio' : 'Spot Music'} theme`}
      aria-label={`Switch to ${isMusic ? 'Spot Studio' : 'Spot Music'} theme`}
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer transition-all duration-200 active:scale-[0.97]',
        className
      )}
    >
      <SolarSwitch isMusic={isMusic} />
      {showLabel && (
        <span className="hidden md:inline whitespace-nowrap">
          {isMusic ? 'Spot Music' : 'Spot Studio'}
        </span>
      )}
    </button>
  );
};

const SolarSwitch: React.FC<{ isMusic: boolean }> = ({ isMusic }) => {
  const duration = 0.45;
  const sunTransition = { duration, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <motion.div
      animate={isMusic ? 'moon' : 'sun'}
      className="flex items-center justify-center w-4 h-4 shrink-0 text-[var(--accent)]"
    >
      <svg width="15" height="15" viewBox="0 0 25 25" fill="none" aria-hidden="true">
        {/* Sun Circle & Rays (active in Spot Studio light theme) */}
        <motion.path
          d="M12.4058 17.7625C15.1672 17.7625 17.4058 15.5239 17.4058 12.7625C17.4058 10.0011 15.1672 7.76251 12.4058 7.76251C9.64434 7.76251 7.40576 10.0011 7.40576 12.7625C7.40576 15.5239 9.64434 17.7625 12.4058 17.7625Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ scale: isMusic ? 0 : 1, opacity: isMusic ? 0 : 1 }}
          transition={sunTransition}
          style={{ originX: '12.4px', originY: '12.7px' }}
        />
        {[
          'M12.4058 1.76251V3.76251',
          'M12.4058 21.7625V23.7625',
          'M4.62598 4.98248L6.04598 6.40248',
          'M18.7656 19.1225L20.1856 20.5425',
          'M1.40576 12.7625H3.40576',
          'M21.4058 12.7625H23.4058',
          'M4.62598 20.5425L6.04598 19.1225',
          'M18.7656 6.40248L20.1856 4.98248',
        ].map((d, idx) => (
          <motion.path
            key={idx}
            d={d}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ scale: isMusic ? 0 : 1, opacity: isMusic ? 0 : 1, rotate: isMusic ? -45 : 0 }}
            transition={sunTransition}
            style={{ originX: '12.4px', originY: '12.7px' }}
          />
        ))}

        {/* Crescent Moon (active in Spot Music dark theme) */}
        <motion.path
          d="M21.1918 13.2013C21.0345 14.9035 20.3957 16.5257 19.35 17.8781C18.3044 19.2305 16.8953 20.2571 15.2875 20.8379C13.6797 21.4186 11.9398 21.5294 10.2713 21.1574C8.60281 20.7854 7.07479 19.9459 5.86602 18.7371C4.65725 17.5283 3.81774 16.0003 3.4457 14.3318C3.07367 12.6633 3.18451 10.9234 3.76526 9.31561C4.346 7.70783 5.37263 6.29868 6.72501 5.25307C8.07739 4.20746 9.69959 3.56862 11.4018 3.41132C10.4052 4.75958 9.92564 6.42077 10.0503 8.09273C10.175 9.76469 10.8957 11.3364 12.0812 12.5219C13.2667 13.7075 14.8384 14.4281 16.5104 14.5528C18.1823 14.6775 19.8435 14.1979 21.1918 13.2013Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ scale: isMusic ? 1 : 0, opacity: isMusic ? 1 : 0, rotate: isMusic ? 0 : 45 }}
          transition={sunTransition}
          style={{ originX: '12.4px', originY: '12.7px' }}
        />
      </svg>
    </motion.div>
  );
};

export default AnimatedThemeToggle;
