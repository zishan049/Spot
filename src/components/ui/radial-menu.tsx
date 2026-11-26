import React, { useEffect, useMemo, useRef, useState } from 'react';
import { type LucideIcon } from 'lucide-react';
import { motion, AnimatePresence, type Transition } from 'motion/react';
import { ContextMenu } from '@base-ui-components/react/context-menu';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '../../stores/useSettingsStore';
import {
  Copy,
  Scissors,
  ClipboardPaste,
  Trash2,
  Star,
  Pin,
} from 'lucide-react';

export interface RadialMenuItem {
  id: string | number;
  label: string;
  icon: LucideIcon | React.ReactNode;
  disabled?: boolean;
}

export type RadialMenuProps = {
  children?: React.ReactNode;
  menuItems?: RadialMenuItem[];
  size?: number;
  iconSize?: number;
  bandWidth?: number;
  innerGap?: number;
  outerGap?: number;
  outerRingWidth?: number;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  anchor?: { x: number; y: number } | null;
  ariaLabel?: string;
  className?: string;
  onSelect?: (item: RadialMenuItem) => void;
};

const DUMMY_MENU_ITEMS: RadialMenuItem[] = [
  { id: 1, label: 'Copy', icon: Copy },
  { id: 2, label: 'Cut', icon: Scissors },
  { id: 3, label: 'Paste', icon: ClipboardPaste },
  { id: 4, label: 'Favorite', icon: Star },
  { id: 5, label: 'Pin', icon: Pin },
  { id: 6, label: 'Delete', icon: Trash2 },
];

type Point = { x: number; y: number };

const menuTransition: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 1,
};

const wedgeTransition: Transition = {
  duration: 0.05,
  ease: 'easeOut',
};

const FULL_CIRCLE = 360;
const START_ANGLE = -90;

function degToRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function polarToCartesian(radius: number, angleDeg: number): Point {
  const rad = degToRad(angleDeg);
  return {
    x: Math.cos(rad) * radius,
    y: Math.sin(rad) * radius,
  };
}

function slicePath(
  index: number,
  total: number,
  wedgeRadius: number,
  innerRadius: number
) {
  if (total <= 0) return '';

  // single item -> full donut ring
  if (total === 1) {
    return `
      M ${wedgeRadius} 0
      A ${wedgeRadius} ${wedgeRadius} 0 1 1 ${-wedgeRadius} 0
      A ${wedgeRadius} ${wedgeRadius} 0 1 1 ${wedgeRadius} 0
      M ${innerRadius} 0
      A ${innerRadius} ${innerRadius} 0 1 0 ${-innerRadius} 0
      A ${innerRadius} ${innerRadius} 0 1 0 ${innerRadius} 0
    `;
  }

  const anglePerSlice = FULL_CIRCLE / total;
  const midDeg = START_ANGLE + anglePerSlice * index;
  const halfSlice = anglePerSlice / 2;

  const startDeg = midDeg - halfSlice;
  const endDeg = midDeg + halfSlice;

  const outerStart = polarToCartesian(wedgeRadius, startDeg);
  const outerEnd = polarToCartesian(wedgeRadius, endDeg);
  const innerStart = polarToCartesian(innerRadius, startDeg);
  const innerEnd = polarToCartesian(innerRadius, endDeg);

  const largeArcFlag = anglePerSlice > 180 ? 1 : 0;

  return `
    M ${outerStart.x} ${outerStart.y}
    A ${wedgeRadius} ${wedgeRadius} 0 ${largeArcFlag} 1 ${outerEnd.x} ${outerEnd.y}
    L ${innerEnd.x} ${innerEnd.y}
    A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${innerStart.x} ${innerStart.y}
    Z
  `;
}

export const RadialMenu = ({
  children,
  menuItems = DUMMY_MENU_ITEMS,
  size = 240,
  iconSize = 18,
  bandWidth = 50,
  innerGap = 8,
  outerGap = 8,
  outerRingWidth = 12,
  open: openProp,
  onOpenChange,
  anchor,
  ariaLabel = 'Radial Quick Actions',
  className,
  onSelect,
}: RadialMenuProps) => {
  const theme = useSettingsStore((s) => s.settings.theme);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);
  const isDark = theme !== 'studio';

  const radius = size / 2;
  const outerRingOuterRadius = radius;
  const outerRingInnerRadius = outerRingOuterRadius - outerRingWidth;
  const wedgeOuterRadius = outerRingInnerRadius - outerGap;
  const wedgeInnerRadius = wedgeOuterRadius - bandWidth;
  const iconRingRadius = (wedgeOuterRadius + wedgeInnerRadius) / 2;
  const centerRadius = Math.max(wedgeInnerRadius - innerGap, 0);

  const slice = menuItems.length > 0 ? FULL_CIRCLE / menuItems.length : FULL_CIRCLE;

  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [internalOpen, setInternalOpen] = useState<boolean>(false);

  const isControlled = openProp !== undefined;
  const open = isControlled ? !!openProp : internalOpen;

  const resetActive = () => setActiveIndex(null);

  const handleOpenChange = (isOpen: boolean) => {
    if (!isControlled) setInternalOpen(isOpen);
    if (!isOpen) resetActive();
    onOpenChange?.(isOpen);
  };

  useEffect(() => {
    if (!open) resetActive();
  }, [open]);

  const virtualAnchor = useMemo(() => {
    if (!anchor) return undefined;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const margin = radius + 12;
    const cx = vw >= margin * 2 ? Math.min(Math.max(anchor.x, margin), vw - margin) : vw / 2;
    const cy = vh >= margin * 2 ? Math.min(Math.max(anchor.y, margin), vh - margin) : vh / 2;
    return {
      getBoundingClientRect: () => ({
        x: cx,
        y: cy,
        left: cx,
        top: cy,
        right: cx,
        bottom: cy,
        width: 0,
        height: 0,
        toJSON: () => ({}),
      }),
    };
  }, [anchor, radius]);

  const palette = isDark
    ? {
        wedgeIdle: '#262626',
        wedgeActive: '#363636',
        wedgeStroke: '#525252',
        wedgeActiveStroke: '#1ED760',
        outerIdle: '#1f1f1f',
        outerActive: '#363636',
        centerFill: '#0a0a0a',
        centerStroke: '#525252',
        iconIdle: '#a3a3a3',
        iconActive: '#1ED760',
        labelText: '#fafafa',
      }
    : {
        wedgeIdle: '#f5f5f5',
        wedgeActive: '#e5e5e5',
        wedgeStroke: '#d4d4d4',
        wedgeActiveStroke: '#161616',
        outerIdle: '#ebebea',
        outerActive: '#dcdcd8',
        centerFill: '#f5f5f5',
        centerStroke: '#a3a3a3',
        iconIdle: '#525252',
        iconActive: '#171717',
        labelText: '#171717',
      };

  const activeItem = activeIndex !== null ? menuItems[activeIndex] : undefined;

  return (
    <ContextMenu.Root open={open} onOpenChange={handleOpenChange}>
      {children ? (
        <ContextMenu.Trigger
          render={(triggerProps) => (
            <div
              {...triggerProps}
              className={cn('select-none outline-none', triggerProps.className, className)}
            >
              {children}
            </div>
          )}
        />
      ) : null}

      <AnimatePresence>
        {open && (
          <ContextMenu.Portal keepMounted>
            <ContextMenu.Positioner
              anchor={virtualAnchor}
              positionMethod={virtualAnchor ? 'fixed' : 'absolute'}
              align="center"
              collisionPadding={12}
              sideOffset={({ positioner }) => -positioner.height / 2}
              className="z-[85] outline-none"
            >
              <ContextMenu.Popup
                aria-label={ariaLabel}
                style={{ width: size, height: size }}
                className="relative rounded-full overflow-hidden shadow-2xl outline-none"
                render={
                  <motion.div
                    className="absolute inset-0"
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
                    animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
                    transition={reducedMotion ? { duration: 0.1 } : menuTransition}
                  />
                }
              >
                <svg
                  className="absolute inset-0 size-full"
                  viewBox={`${-radius} ${-radius} ${radius * 2} ${radius * 2}`}
                >
                  {menuItems.map((item, index) => {
                    const midDeg = START_ANGLE + slice * index;
                    const { x: iconX, y: iconY } = polarToCartesian(iconRingRadius, midDeg);
                    const ICON_BOX = iconSize * 2;
                    const isActive = activeIndex === index && !item.disabled;

                    const renderedIcon = React.isValidElement(item.icon) ? (
                      React.cloneElement(
                        item.icon as React.ReactElement<{ style?: React.CSSProperties }>,
                        { style: { height: iconSize, width: iconSize } }
                      )
                    ) : (
                      (() => {
                        const IconComp = item.icon as LucideIcon;
                        return <IconComp style={{ height: iconSize, width: iconSize }} />;
                      })()
                    );

                    return (
                      <g
                        key={item.id}
                        className={item.disabled ? 'cursor-not-allowed opacity-35' : 'cursor-pointer'}
                        onClick={(e) => {
                          if (item.disabled) return;
                          const itemEl = itemRefs.current[index];
                          if (itemEl && !itemEl.contains(e.target as Node)) {
                            itemEl.click();
                          }
                        }}
                        onMouseEnter={() => {
                          if (!item.disabled) {
                            setActiveIndex(index);
                            itemRefs.current[index]?.focus();
                          }
                        }}
                      >
                        <motion.path
                          d={slicePath(
                            index,
                            menuItems.length,
                            outerRingOuterRadius,
                            outerRingInnerRadius
                          )}
                          fill={isActive ? palette.outerActive : palette.outerIdle}
                          initial={false}
                          transition={wedgeTransition}
                        />
                        <motion.path
                          d={slicePath(
                            index,
                            menuItems.length,
                            wedgeOuterRadius,
                            wedgeInnerRadius
                          )}
                          fill={isActive ? palette.wedgeActive : palette.wedgeIdle}
                          stroke={isActive ? palette.wedgeActiveStroke : palette.wedgeStroke}
                          strokeWidth={1}
                          initial={false}
                          transition={wedgeTransition}
                        />

                        <foreignObject
                          x={iconX - ICON_BOX / 2}
                          y={iconY - ICON_BOX / 2}
                          width={ICON_BOX}
                          height={ICON_BOX}
                        >
                          <ContextMenu.Item
                            ref={(el) => {
                              itemRefs.current[index] = el as HTMLElement | null;
                            }}
                            disabled={item.disabled}
                            onFocus={() => {
                              if (!item.disabled) setActiveIndex(index);
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (item.disabled) return;
                              onSelect?.(item);
                              handleOpenChange(false);
                            }}
                            aria-label={item.label}
                            title={item.label}
                            style={{
                              color: isActive ? palette.iconActive : palette.iconIdle,
                            }}
                            className="size-full flex items-center justify-center rounded-full outline-none cursor-pointer transition-colors"
                          >
                            {renderedIcon}
                          </ContextMenu.Item>
                        </foreignObject>
                      </g>
                    );
                  })}

                  <circle
                    cx={0}
                    cy={0}
                    r={centerRadius}
                    fill={palette.centerFill}
                    stroke={palette.centerStroke}
                    strokeWidth={1}
                    opacity={0.78}
                  />
                  {activeItem ? (
                    <text
                      x={0}
                      y={0}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill={palette.labelText}
                      style={{
                        fontSize: 9.5,
                        fontWeight: 600,
                        letterSpacing: '0.03em',
                        pointerEvents: 'none',
                      }}
                    >
                      {activeItem.label}
                    </text>
                  ) : (
                    <circle
                      cx={0}
                      cy={0}
                      r={3}
                      fill="none"
                      stroke={palette.centerStroke}
                      strokeWidth={1}
                    />
                  )}
                </svg>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        )}
      </AnimatePresence>
    </ContextMenu.Root>
  );
};

export const Component = RadialMenu;
export default RadialMenu;
