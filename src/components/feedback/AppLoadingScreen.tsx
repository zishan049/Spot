import React, { useEffect, useId, useState } from 'react';
import { motion, useIsPresent } from 'motion/react';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { formatUpdateBytes, useUpdaterStore } from '../../stores/useUpdaterStore';
import type { SpotTheme } from '../../types';

export const BOOT_SPLASH_DURATION_MS = 5000;
export const BOOT_SETTLE_DELAY_MS = 4150;
export const BOOT_UPDATE_SKIP_DELAY_MS = 4000;

export interface AppLoadingScreenProps {
  themeOverride?: SpotTheme;
}

type BezierCurve = [number, number, number, number];

const EASE_OVERSHOOT: BezierCurve = [0.34, 1.56, 0.64, 1];
const EASE_EXPO_OUT: BezierCurve = [0.16, 1, 0.3, 1];
const EASE_QUINT_OUT: BezierCurve = [0.22, 1, 0.36, 1];
const EASE_PUNCH_IN: BezierCurve = [0.4, 0, 0.2, 1];
const EASE_SMOOTH_THAW: BezierCurve = [0.4, 0, 0.2, 1];
const EASE_DISSOLVE: BezierCurve = [0.37, 0, 0.22, 1];

const SPLASH_DURATION_S = BOOT_SPLASH_DURATION_MS / 1000;
const SVG_NODE_ORIGIN = {
  originX: '256px',
  originY: '256px',
  transformOrigin: '256px 256px',
  transformBox: 'view-box',
} as const;

const RIGHT_WAVE_D = 'M 387.6 180 A 152 152 0 0 1 387.6 332';
const LEFT_WAVE_D = 'M 124.4 332 A 152 152 0 0 1 124.4 180';
const TOP_S_ARC_D = 'M 309.7 143 A 62 62 0 1 0 215.4 220.9';
const BOTTOM_S_ARC_D = 'M 296.6 291.1 A 62 62 0 1 1 202.3 369';

/**
 * Fullscreen 8-act, 5-second pure App Icon choreography derived directly from
 * App_icon.md with single-lens glass materialization and GPU-friendly dissolve.
 */
export const AppLoadingScreen: React.FC<AppLoadingScreenProps> = ({ themeOverride }) => {
  const storeTheme = useSettingsStore((s) => s.settings.theme);
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);
  const theme = themeOverride ?? storeTheme;
  const isStudio = theme === 'studio';
  const isPresent = useIsPresent();

  const [apertureReleased, setApertureReleased] = useState(false);
  const [skipVisibleForSlowDownload, setSkipVisibleForSlowDownload] = useState(false);

  const updaterStatus = useUpdaterStore((s) => s.status);
  const newVersion = useUpdaterStore((s) => s.newVersion);
  const downloadProgress = useUpdaterStore((s) => s.downloadProgress);
  const downloadedBytes = useUpdaterStore((s) => s.downloadedBytes);
  const totalBytes = useUpdaterStore((s) => s.totalBytes);
  const errorMessage = useUpdaterStore((s) => s.errorMessage);
  const isBootAutoUpdateActive = useUpdaterStore((s) => s.isBootAutoUpdateActive);
  const bootUpdateDismissed = useUpdaterStore((s) => s.bootUpdateDismissed);
  const skipBootAutoUpdate = useUpdaterStore((s) => s.skipBootAutoUpdate);
  const retryBootAutoUpdate = useUpdaterStore((s) => s.retryBootAutoUpdate);

  const showUpdatePanel =
    isBootAutoUpdateActive &&
    !bootUpdateDismissed &&
    (updaterStatus === 'available' ||
      updaterStatus === 'downloading' ||
      updaterStatus === 'ready' ||
      updaterStatus === 'installing' ||
      updaterStatus === 'error');

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setTimeout(() => {
      setApertureReleased(true);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (!showUpdatePanel || updaterStatus === 'error' || updaterStatus === 'installing') {
      setSkipVisibleForSlowDownload(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setSkipVisibleForSlowDownload(true);
    }, BOOT_UPDATE_SKIP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [showUpdatePanel, updaterStatus]);

  const uid = useId().replace(/:/g, '');
  const gradId = `spot-splash-grad-${uid}`;
  const clipId = `spot-splash-clip-${uid}`;

  const stopStart = isStudio ? '#262624' : '#22E56B';
  const stopEnd = isStudio ? '#111111' : '#14B852';
  const markColor = isStudio ? '#F5F5F2' : '#FFFFFF';
  const scrimGradient = isStudio
    ? 'radial-gradient(circle at center, rgba(245, 245, 242, 0.24) 0%, rgba(245, 245, 242, 0.52) 100%)'
    : 'radial-gradient(circle at center, rgba(11, 11, 11, 0.24) 0%, rgba(11, 11, 11, 0.52) 100%)';
  const isInteractiveDisabled = !isPresent || (!showUpdatePanel && apertureReleased);

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label="Loading Spot"
      data-testid="app-loading-screen"
      data-theme-mode={theme}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: reducedMotion
          ? { duration: 0.15, ease: 'linear' }
          : { duration: 0.08, ease: 'linear' },
      }}
      className={`fixed inset-0 z-[90] flex items-center justify-center select-none overflow-hidden ${
        reducedMotion || showUpdatePanel ? 'bg-[var(--bg-base)] ' : ''
      }${isInteractiveDisabled ? 'pointer-events-none' : 'pointer-events-auto'}`}
    >
      {/* Keep frameless window draggable until Act 8 aperture opens */}
      <div
        data-tauri-drag-region
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        className={`absolute top-0 inset-x-0 h-10 z-20 ${
          isInteractiveDisabled ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      />

      {/* Acts 1–7 Opaque Base Backdrop -> Thaws smoothly across 3.05s to 4.20s */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          data-testid="splash-opaque-backdrop"
          style={{ willChange: 'transform, opacity' }}
          className="pointer-events-none absolute inset-0 z-0 bg-[var(--bg-base)]"
          initial={{ opacity: 1 }}
          animate={{ opacity: [1, 1, 0.42, 0, 0] }}
          transition={{
            opacity: {
              duration: SPLASH_DURATION_S,
              times: [0, 0.61, 0.73, 0.84, 1],
              ease: [EASE_SMOOTH_THAW, EASE_SMOOTH_THAW, EASE_SMOOTH_THAW, EASE_SMOOTH_THAW],
            },
          }}
        />
      )}

      {/* Acts 6–8 Soft Radial Vignette Scrim (zero blur to prevent double backdrop-filter stacking) */}
      {!reducedMotion && (
        <motion.div
          aria-hidden="true"
          data-testid="splash-scrim"
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{
            background: scrimGradient,
            willChange: 'transform, opacity',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0, 1, 1, 0] }}
          transition={{
            opacity: {
              duration: SPLASH_DURATION_S,
              times: [0, 0.61, 0.73, 0.83, 1],
              ease: [EASE_SMOOTH_THAW, EASE_SMOOTH_THAW, EASE_DISSOLVE, EASE_DISSOLVE],
            },
          }}
        />
      )}

      {/* Acts 7–8 Centered Single-Lens Specular .spot-splash-glass Frame */}
      <motion.div
        aria-hidden="true"
        data-testid="splash-glass-frame"
        data-theme-mode={theme}
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        style={{ willChange: 'transform, opacity' }}
        className="pointer-events-none absolute z-[2] w-[240px] h-[240px] spot-splash-glass"
        initial={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0.93, opacity: 0 }}
        animate={
          reducedMotion || showUpdatePanel
            ? { scale: 1, opacity: 1 }
            : {
                scale: [0.93, 0.93, 1, 1.06],
                opacity: [0, 0, 1, 0],
              }
        }
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                scale: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.69, 0.83, 1],
                  ease: [EASE_QUINT_OUT, EASE_QUINT_OUT, EASE_DISSOLVE],
                },
                opacity: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.69, 0.83, 1],
                  ease: [EASE_QUINT_OUT, EASE_QUINT_OUT, EASE_DISSOLVE],
                },
              }
        }
      >
        {/* Synced Specular Highlight Sweep across 3.55s to 4.25s */}
        {!reducedMotion && (
          <motion.div
            aria-hidden="true"
            data-testid="splash-specular-sweep"
            className="pointer-events-none absolute inset-0 rounded-[20px]"
            style={{
              background:
                'linear-gradient(135deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0.08) 38%, transparent 65%)',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0, 0.9, 0.45, 0.45] }}
            transition={{
              opacity: {
                duration: SPLASH_DURATION_S,
                times: [0, 0.71, 0.78, 0.85, 1],
                ease: [EASE_QUINT_OUT, EASE_QUINT_OUT, EASE_DISSOLVE, EASE_DISSOLVE],
              },
            }}
          />
        )}
      </motion.div>

      {/* Pure 132px App_icon.md Vector Choreographed Across Acts 1–8 */}
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 512 512"
        width={132}
        height={132}
        role="img"
        aria-label="Spot Green S-Pulse Logo"
        style={{ willChange: 'transform, opacity' }}
        className="relative z-[3] pointer-events-none"
        initial={{ scale: 1, opacity: 1 }}
        animate={
          reducedMotion || showUpdatePanel
            ? { scale: 1, opacity: 1 }
            : {
                scale: [1, 1, 1.03, 1.03],
                opacity: [1, 1, 0, 0],
              }
        }
        transition={
          reducedMotion
            ? { duration: 0 }
            : {
                scale: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.83, 0.984, 1],
                  ease: [EASE_DISSOLVE, EASE_DISSOLVE, EASE_DISSOLVE],
                },
                opacity: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.83, 0.984, 1],
                  ease: [EASE_DISSOLVE, EASE_DISSOLVE, EASE_DISSOLVE],
                },
              }
        }
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={stopStart} />
            <stop offset="100%" stopColor={stopEnd} />
          </linearGradient>
          <clipPath id={clipId}>
            <circle cx="256" cy="256" r="240" />
          </clipPath>
        </defs>

        {/* Act 2: Outer Gradient Badge Bloom */}
        <motion.circle
          cx="256"
          cy="256"
          r="240"
          fill={`url(#${gradId})`}
          style={SVG_NODE_ORIGIN}
          initial={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0.08, opacity: 0 }}
          animate={
            reducedMotion
              ? { scale: 1, opacity: 1 }
              : {
                  scale: [0.08, 0.08, 1, 1],
                  opacity: [0, 0, 1, 1],
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  scale: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.07, 0.19, 1],
                    ease: [EASE_EXPO_OUT, EASE_EXPO_OUT, EASE_QUINT_OUT],
                  },
                  opacity: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.07, 0.19, 1],
                    ease: [EASE_EXPO_OUT, EASE_EXPO_OUT, EASE_QUINT_OUT],
                  },
                }
          }
        />

        {/* Acts 5 & 6: Clipped Echo Acoustic Waves inside r="240" */}
        {!reducedMotion && (
          <g clipPath={`url(#${clipId})`}>
            <motion.path
              d={RIGHT_WAVE_D}
              fill="none"
              stroke={markColor}
              strokeWidth="22"
              strokeLinecap="round"
              style={SVG_NODE_ORIGIN}
              initial={{ scale: 1, opacity: 0 }}
              animate={{
                scale: [1, 1, 1.28, 1, 1.26, 1, 1],
                opacity: [0, 0, 0.38, 0, 0, 0.28, 0, 0, 0],
              }}
              transition={{
                scale: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.459, 0.563, 0.619, 0.723, 0.73, 1],
                  ease: [
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_QUINT_OUT,
                  ],
                },
                opacity: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.458, 0.462, 0.563, 0.618, 0.622, 0.723, 0.73, 1],
                  ease: [
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_QUINT_OUT,
                  ],
                },
              }}
            />
            <motion.path
              d={LEFT_WAVE_D}
              fill="none"
              stroke={markColor}
              strokeWidth="22"
              strokeLinecap="round"
              style={SVG_NODE_ORIGIN}
              initial={{ scale: 1, opacity: 0 }}
              animate={{
                scale: [1, 1, 1.28, 1, 1.26, 1, 1],
                opacity: [0, 0, 0.38, 0, 0, 0.28, 0, 0, 0],
              }}
              transition={{
                scale: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.459, 0.563, 0.619, 0.723, 0.73, 1],
                  ease: [
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_QUINT_OUT,
                  ],
                },
                opacity: {
                  duration: SPLASH_DURATION_S,
                  times: [0, 0.458, 0.462, 0.563, 0.618, 0.622, 0.723, 0.73, 1],
                  ease: [
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_EXPO_OUT,
                    EASE_EXPO_OUT,
                    EASE_QUINT_OUT,
                    EASE_QUINT_OUT,
                  ],
                },
              }}
            />
          </g>
        )}

        {/* Acts 4–6: Primary Outer Acoustic Waves */}
        <motion.path
          d={RIGHT_WAVE_D}
          fill="none"
          stroke={markColor}
          strokeWidth="22"
          strokeLinecap="round"
          style={SVG_NODE_ORIGIN}
          initial={
            reducedMotion
              ? { pathLength: 1, scale: 1, opacity: 0.5 }
              : { pathLength: 0, scale: 0.88, opacity: 0 }
          }
          animate={
            reducedMotion
              ? { pathLength: 1, scale: 1, opacity: 0.5 }
              : {
                  pathLength: [0, 0, 1, 1],
                  scale: [0.88, 0.88, 1, 1, 1.07, 1, 1, 1.05, 1, 1],
                  opacity: [0, 0, 0.5, 0.5, 0.95, 0.5, 0.5, 0.82, 0.5, 0.5],
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  pathLength: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.3, 0.425, 1],
                    ease: [EASE_QUINT_OUT, EASE_QUINT_OUT, EASE_QUINT_OUT],
                  },
                  scale: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.3, 0.43, 0.466, 0.498, 0.586, 0.626, 0.656, 0.73, 1],
                    ease: [
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                    ],
                  },
                  opacity: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.3, 0.43, 0.466, 0.498, 0.586, 0.626, 0.656, 0.73, 1],
                    ease: [
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                    ],
                  },
                }
          }
        />
        <motion.path
          d={LEFT_WAVE_D}
          fill="none"
          stroke={markColor}
          strokeWidth="22"
          strokeLinecap="round"
          style={SVG_NODE_ORIGIN}
          initial={
            reducedMotion
              ? { pathLength: 1, scale: 1, opacity: 0.5 }
              : { pathLength: 0, scale: 0.88, opacity: 0 }
          }
          animate={
            reducedMotion
              ? { pathLength: 1, scale: 1, opacity: 0.5 }
              : {
                  pathLength: [0, 0, 1, 1],
                  scale: [0.88, 0.88, 1, 1, 1.07, 1, 1, 1.05, 1, 1],
                  opacity: [0, 0, 0.5, 0.5, 0.95, 0.5, 0.5, 0.82, 0.5, 0.5],
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  pathLength: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.3, 0.425, 1],
                    ease: [EASE_QUINT_OUT, EASE_QUINT_OUT, EASE_QUINT_OUT],
                  },
                  scale: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.3, 0.43, 0.466, 0.498, 0.586, 0.626, 0.656, 0.73, 1],
                    ease: [
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                    ],
                  },
                  opacity: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.3, 0.43, 0.466, 0.498, 0.586, 0.626, 0.656, 0.73, 1],
                    ease: [
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                    ],
                  },
                }
          }
        />

        {/* Acts 3, 5, 6: Kinetic S-Lock Shared Group */}
        <motion.g
          style={SVG_NODE_ORIGIN}
          initial={reducedMotion ? { rotate: 0, scale: 1 } : { rotate: -32, scale: 1 }}
          animate={
            reducedMotion
              ? { rotate: 0, scale: 1 }
              : {
                  rotate: [-32, -32, 0, 0, 2.5, 0, 0, 1.6, 0, 0],
                  scale: [1, 1, 1, 1, 1.045, 1, 1, 1.03, 1, 1],
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  rotate: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.17, 0.33, 0.453, 0.484, 0.572, 0.613, 0.642, 0.72, 1],
                    ease: [
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                    ],
                  },
                  scale: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.17, 0.33, 0.453, 0.484, 0.572, 0.613, 0.642, 0.72, 1],
                    ease: [
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_EXPO_OUT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                    ],
                  },
                }
          }
        >
          <motion.path
            d={TOP_S_ARC_D}
            fill="none"
            stroke={markColor}
            strokeWidth="32"
            strokeLinecap="round"
            style={SVG_NODE_ORIGIN}
            initial={reducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            animate={
              reducedMotion
                ? { pathLength: 1, opacity: 1 }
                : {
                    pathLength: [0, 0, 1, 1],
                    opacity: [0, 0, 1, 1],
                  }
            }
            transition={
              reducedMotion
                ? { duration: 0 }
                : {
                    pathLength: {
                      duration: SPLASH_DURATION_S,
                      times: [0, 0.17, 0.3, 1],
                      ease: [EASE_QUINT_OUT, EASE_QUINT_OUT, EASE_QUINT_OUT],
                    },
                    opacity: {
                      duration: SPLASH_DURATION_S,
                      times: [0, 0.17, 0.19, 1],
                      ease: [EASE_EXPO_OUT, EASE_EXPO_OUT, EASE_QUINT_OUT],
                    },
                  }
            }
          />
          <motion.path
            d={BOTTOM_S_ARC_D}
            fill="none"
            stroke={markColor}
            strokeWidth="32"
            strokeLinecap="round"
            style={SVG_NODE_ORIGIN}
            initial={reducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            animate={
              reducedMotion
                ? { pathLength: 1, opacity: 1 }
                : {
                    pathLength: [0, 0, 1, 1],
                    opacity: [0, 0, 1, 1],
                  }
            }
            transition={
              reducedMotion
                ? { duration: 0 }
                : {
                    pathLength: {
                      duration: SPLASH_DURATION_S,
                      times: [0, 0.192, 0.324, 1],
                      ease: [EASE_QUINT_OUT, EASE_QUINT_OUT, EASE_QUINT_OUT],
                    },
                    opacity: {
                      duration: SPLASH_DURATION_S,
                      times: [0, 0.192, 0.212, 1],
                      ease: [EASE_EXPO_OUT, EASE_EXPO_OUT, EASE_QUINT_OUT],
                    },
                  }
            }
          />
        </motion.g>

        {/* Acts 1, 5, 6: Core Spark & Acoustic Center Node */}
        <motion.circle
          cx="256"
          cy="256"
          r="24"
          fill={markColor}
          style={SVG_NODE_ORIGIN}
          initial={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
          animate={
            reducedMotion
              ? { scale: 1, opacity: 1 }
              : {
                  scale: [0, 1.22, 1, 1, 0.88, 1.2, 1, 1, 0.92, 1.15, 1, 1],
                  opacity: [0, 1, 1],
                }
          }
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  scale: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.056, 0.09, 0.44, 0.46, 0.492, 0.564, 0.6, 0.618, 0.648, 0.716, 1],
                    ease: [
                      EASE_OVERSHOOT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_PUNCH_IN,
                      EASE_OVERSHOOT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                      EASE_PUNCH_IN,
                      EASE_OVERSHOOT,
                      EASE_QUINT_OUT,
                      EASE_QUINT_OUT,
                    ],
                  },
                  opacity: {
                    duration: SPLASH_DURATION_S,
                    times: [0, 0.028, 1],
                    ease: [EASE_EXPO_OUT, EASE_QUINT_OUT],
                  },
                }
          }
        />
      </motion.svg>

      {showUpdatePanel && (
        <motion.div
          data-testid="splash-update-panel"
          initial={reducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.22, ease: EASE_QUINT_OUT }}
          className="absolute inset-x-4 bottom-8 sm:bottom-auto sm:top-[calc(50%+144px)] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[360px] z-[10] spot-splash-glass p-4 space-y-2.5 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {updaterStatus === 'error'
                ? 'Could Not Complete Update'
                : updaterStatus === 'installing' || updaterStatus === 'ready'
                  ? `Installing Spot v${newVersion ?? ''}...`
                  : updaterStatus === 'downloading'
                    ? `Downloading Spot v${newVersion ?? ''}...`
                    : `Preparing Spot v${newVersion ?? ''}...`}
            </span>
            {updaterStatus !== 'error' && (updaterStatus === 'ready' || updaterStatus === 'installing' || downloadProgress > 0) && (
              <span className="text-[11px] font-mono-tech font-semibold text-[var(--accent)] shrink-0">
                {updaterStatus === 'ready' || updaterStatus === 'installing'
                  ? '100%'
                  : `${downloadProgress}%`}
              </span>
            )}
          </div>

          {updaterStatus !== 'error' ? (
            <>
              <progress
                className="spot-progress"
                aria-label="Spot application update progress"
                max={100}
                {...(updaterStatus === 'ready' || updaterStatus === 'installing'
                  ? { value: 100 }
                  : updaterStatus === 'downloading' && (totalBytes > 0 || downloadProgress > 0)
                    ? { value: downloadProgress }
                    : {})}
              />
              <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                <span role="status" aria-live="polite" className="truncate">
                  {updaterStatus === 'installing' || updaterStatus === 'ready'
                    ? 'Restarting Spot with your library intact...'
                    : totalBytes > 0
                      ? `${formatUpdateBytes(downloadedBytes)} / ${formatUpdateBytes(totalBytes)}`
                      : 'Downloading signed update package...'}
                </span>
                {skipVisibleForSlowDownload && (
                  <button
                    type="button"
                    onClick={skipBootAutoUpdate}
                    className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] underline shrink-0 cursor-pointer"
                  >
                    Skip
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <p className="text-[11px] text-[var(--danger)] leading-relaxed">
                {errorMessage || 'Update download could not be completed.'}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={skipBootAutoUpdate}
                  className="glass-btn px-3 py-1.5 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer"
                >
                  Skip &amp; Continue
                </button>
                <button
                  type="button"
                  onClick={() => void retryBootAutoUpdate()}
                  className="px-3 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-[11px] font-semibold cursor-pointer hover:bg-[var(--accent-hover)]"
                >
                  Retry
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
};
