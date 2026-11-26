import React, { useEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';

interface ResizeHandleProps {
  onResize: (deltaX: number) => void;
  ariaLabel: string;
}

export const ResizeHandle: React.FC<ResizeHandleProps> = ({ onResize, ariaLabel }) => {
  const [dragging, setDragging] = useState(false);
  const lastXRef = useRef(0);
  const onResizeRef = useRef(onResize);
  onResizeRef.current = onResize;

  const cleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanupRef.current?.(), []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    cleanupRef.current?.();

    setDragging(true);
    lastXRef.current = e.clientX;
    document.body.style.cursor = 'col-resize';

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - lastXRef.current;
      if (delta !== 0) {
        lastXRef.current = moveEvent.clientX;
        onResizeRef.current(delta);
      }
    };

    const handleMouseUp = () => {
      setDragging(false);
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      cleanupRef.current = null;
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    cleanupRef.current = handleMouseUp;
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={ariaLabel}
      tabIndex={0}
      onMouseDown={handleMouseDown}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onResizeRef.current(-16);
        if (e.key === 'ArrowRight') onResizeRef.current(16);
      }}
      className="group relative w-2.5 -mx-1 shrink-0 cursor-col-resize select-none z-30 flex justify-center touch-none"
    >
      <span
        aria-hidden="true"
        className={clsx(
          'h-full transition-colors duration-150',
          dragging
            ? 'w-[2px] bg-[var(--accent)]'
            : 'w-px bg-[var(--border-subtle)] group-hover:w-[2px] group-hover:bg-[var(--accent)]/65'
        )}
      />
    </div>
  );
};
