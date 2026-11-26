import React from 'react';
import { motion } from 'motion/react';
import './JellyRadio.css';

interface JellyToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}

/**
 * Springy squishy pill toggle preserving accessible checkbox semantics.
 */
export const JellyToggle: React.FC<JellyToggleProps> = ({
  checked,
  onChange,
  ariaLabel,
}) => {
  return (
    <span className={`spot-jelly-toggle ${checked ? 'is-checked' : ''}`}>
      <input
        type="checkbox"
        aria-label={ariaLabel}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <motion.span
        className="spot-jelly-thumb"
        layout
        transition={{
          type: 'spring',
          stiffness: 520,
          damping: 26,
          mass: 0.7,
        }}
      />
    </span>
  );
};
