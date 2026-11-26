import React, { useState } from 'react';
import { motion, type Transition } from 'motion/react';

export type SpotNavIconName =
  | 'home'
  | 'search'
  | 'library'
  | 'playcards'
  | 'queue'
  | 'song-space'
  | 'smart-sort'
  | 'settings';

interface AnimatedNavIconProps {
  name: SpotNavIconName;
  active?: boolean;
  hovered?: boolean;
  className?: string;
}

const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 24, mass: 0.7 };

export const AnimatedNavIcon: React.FC<AnimatedNavIconProps> = ({
  name,
  active = false,
  hovered = false,
  className = 'w-4 h-4 shrink-0',
}) => {
  const [selfHover, setSelfHover] = useState(false);
  const engaged = active || hovered || selfHover;

  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: `${className} ${active ? 'text-[var(--accent)]' : ''}`.trim(),
    onMouseEnter: () => setSelfHover(true),
    onMouseLeave: () => setSelfHover(false),
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'home':
      return (
        <motion.svg {...common} animate={engaged ? { scale: 1.08 } : { scale: 1 }} transition={SPRING}>
          <motion.path
            d="M3 10.5L12 3l9 7.5"
            animate={engaged ? { y: -0.7 } : { y: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10"
            animate={engaged ? { scaleY: 0.98 } : { scaleY: 1 }}
            transition={SPRING}
          />
          <motion.path
            d="M9.5 21v-6a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6"
            animate={engaged ? { y: -0.5 } : { y: 0 }}
            transition={SPRING}
          />
        </motion.svg>
      );

    case 'search':
      return (
        <motion.svg
          {...common}
          animate={engaged ? { rotate: -8, scale: 1.08 } : { rotate: 0, scale: 1 }}
          transition={SPRING}
        >
          <circle cx="11" cy="11" r="7" />
          <motion.path
            d="m20.5 20.5-4.35-4.35"
            animate={engaged ? { pathLength: [0.85, 1] } : { pathLength: 1 }}
            transition={SPRING}
          />
        </motion.svg>
      );

    case 'library':
      return (
        <motion.svg {...common}>
          <motion.path
            d="M4 19V5"
            animate={engaged ? { y: -1 } : { y: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M9 19V5"
            animate={engaged ? { y: 0.5 } : { y: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M14 5l4 14"
            animate={engaged ? { rotate: 4 } : { rotate: 0 }}
            style={{ originX: '14px', originY: '19px' }}
            transition={SPRING}
          />
          <motion.rect
            x="2"
            y="19"
            width="19"
            height="1.5"
            rx="0.75"
            fill="currentColor"
            stroke="none"
            opacity={0.4}
          />
        </motion.svg>
      );

    case 'playcards':
      return (
        <motion.svg
          {...common}
          animate={engaged ? { rotate: active ? 45 : 18, scale: 1.06 } : { rotate: 0, scale: 1 }}
          transition={SPRING}
        >
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="2.2" />
          <path d="M12 3a9 9 0 0 1 6.36 2.64" opacity={0.5} />
        </motion.svg>
      );

    case 'queue':
      return (
        <motion.svg {...common}>
          <motion.path
            d="M11 6h10"
            animate={engaged ? { x: 1 } : { x: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M11 12h10"
            animate={engaged ? { x: 2 } : { x: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M11 18h7"
            animate={engaged ? { x: 1 } : { x: 0 }}
            transition={SPRING}
          />
          <motion.polygon
            points="3.5,5 8.5,8.5 3.5,12"
            fill="currentColor"
            stroke="none"
            animate={engaged ? { scale: 1.12, x: 0.5 } : { scale: 1, x: 0 }}
            style={{ originX: '5px', originY: '8.5px' }}
            transition={SPRING}
          />
          <circle cx="5.5" cy="18" r="1.5" fill="currentColor" stroke="none" />
        </motion.svg>
      );

    case 'song-space':
      return (
        <motion.svg {...common} animate={engaged ? { scale: 1.06 } : { scale: 1 }} transition={SPRING}>
          <motion.path
            d="M3 7a2 2 0 0 1 2-2h4.2a2 2 0 0 1 1.5.68L12 7.2h7a2 2 0 0 1 2 2v8.8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"
            animate={engaged ? { y: -0.5 } : { y: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M8.5 13.5h7"
            animate={engaged ? { scaleX: 1.08 } : { scaleX: 1 }}
            style={{ originX: '12px' }}
            transition={SPRING}
          />
        </motion.svg>
      );

    case 'smart-sort':
      // Structured folder organization / layered taxonomy icon
      return (
        <motion.svg {...common} animate={engaged ? { scale: 1.06 } : { scale: 1 }} transition={SPRING}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <motion.path
            d="M8 9h8"
            animate={engaged ? { x: 1 } : { x: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M8 13h5"
            animate={engaged ? { x: -0.5 } : { x: 0 }}
            transition={SPRING}
          />
          <motion.path
            d="M15 15l2 2 2.5-3"
            animate={engaged ? { scale: 1.15 } : { scale: 1 }}
            style={{ originX: '17px', originY: '15.5px' }}
            transition={SPRING}
          />
        </motion.svg>
      );

    case 'settings':
      return (
        <motion.svg
          {...common}
          animate={engaged ? { rotate: 45, scale: 1.06 } : { rotate: 0, scale: 1 }}
          transition={SPRING}
        >
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </motion.svg>
      );
  }
};
