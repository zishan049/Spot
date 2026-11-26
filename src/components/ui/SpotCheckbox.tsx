import React from 'react';
import './SpotCheckbox.css';

export interface SpotCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * Custom liquid-glass squircle checkbox with hardware-accelerated SVG check
 * animation while preserving native accessible checkbox semantics.
 */
export const SpotCheckbox: React.FC<SpotCheckboxProps> = ({
  checked,
  onChange,
  ariaLabel,
  label,
  disabled = false,
  className = '',
}) => {
  return (
    <label
      className={`spot-checkbox-wrap ${disabled ? 'is-disabled' : ''} ${className}`.trim()}
      onClick={(e) => e.stopPropagation()}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`spot-checkbox ${checked ? 'is-checked' : ''}`}
      >
        <svg viewBox="0 0 18 18" className="spot-checkbox__tick">
          <path d="M4.2 9.4 L7.4 12.6 L13.8 5.6" className="spot-checkbox__path" />
        </svg>
      </span>
      {label !== undefined && <span>{label}</span>}
    </label>
  );
};
