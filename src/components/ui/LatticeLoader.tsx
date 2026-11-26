import React from 'react';
import './LatticeLoader.css';

interface LatticeLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const LatticeLoader: React.FC<LatticeLoaderProps> = ({
  size = 'md',
  label = 'Loading…',
}) => {
  return (
    <span
      role="status"
      aria-label={label}
      className={`spot-lattice spot-lattice-${size}`}
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <span key={i} className="spot-lattice-dot" style={{ animationDelay: `${(i % 5) * 95}ms` }} />
      ))}
    </span>
  );
};
