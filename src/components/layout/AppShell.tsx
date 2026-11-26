import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { TitleBar } from './TitleBar';
import { Sidebar } from './Sidebar';
import { FloatingNavPill } from './FloatingNavPill';
import { GlobalSearchModal } from './GlobalSearchModal';
import { GlobalContextMenu } from './GlobalContextMenu';
import { ResizeHandle } from './ResizeHandle';
import { RightPanel } from './RightPanel';
import { MiniPlayer } from '../player/MiniPlayer';
import { ErrorBanner } from '../feedback/ErrorBanner';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const {
    route,
    sidebarCollapsed,
    rightPanel,
    resizeSidebarBy,
    resizeRightPanelBy,
    miniPlayerOverride,
    splashRevealStage,
    bootstrapError,
    bootstrap,
  } = useAppStore();
  const currentTrack = usePlaybackStore((s) => s.currentTrack);
  const playbackState = usePlaybackStore((s) => s.status.state);
  const artworkUrl = useLibraryStore((s) =>
    currentTrack ? s.artworkUrls[currentTrack.id] : null
  );
  const ensureArtwork = useLibraryStore((s) => s.ensureArtwork);
  const { settings } = useSettingsStore();

  useEffect(() => {
    if (currentTrack?.id && currentTrack.hasArtwork) {
      void ensureArtwork(currentTrack.id);
    }
  }, [currentTrack?.id, currentTrack?.hasArtwork, ensureArtwork]);

  const isTopbar = settings.navLayout === 'topbar';
  const reducedMotion = settings.reducedMotion;
  const hasActivePlayback =
    Boolean(currentTrack) && playbackState !== 'idle' && playbackState !== 'completed';
  const isMiniPlayerVisible =
    miniPlayerOverride === 'shown'
      ? true
      : miniPlayerOverride === 'hidden'
        ? false
        : hasActivePlayback;

  const showArtworkBackdrop = Boolean(currentTrack && artworkUrl && hasActivePlayback);
  const holdDashboard = !reducedMotion && splashRevealStage === 'holding';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[var(--bg-base)] text-[var(--text-primary)]">
      <motion.div
        data-testid="app-dashboard-shell"
        initial={false}
        animate={holdDashboard ? { opacity: 0.92 } : { opacity: 1 }}
        transition={
          reducedMotion || holdDashboard
            ? { duration: 0 }
            : { duration: 0.78, ease: [0.22, 1, 0.36, 1] }
        }
        className="relative h-full w-full flex flex-col overflow-hidden"
      >
      {/* Blurred Active Track Artwork Backdrop (GPU-cached fixed layer so scrolling stays at 60fps) */}
      <div
        aria-hidden="true"
        style={{ contain: 'strict', transform: 'translateZ(0)' }}
        className="pointer-events-none absolute inset-0 overflow-hidden z-0"
      >
        <AnimatePresence>
          {showArtworkBackdrop && artworkUrl && currentTrack ? (
            <motion.div
              key={currentTrack.id}
              data-testid="active-track-backdrop"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: settings.theme === 'studio' ? 0.16 : 0.24 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.4, ease: [0.22, 1, 0.36, 1] }}
              style={{ transform: 'translateZ(0)' }}
              className="absolute inset-0 will-change-opacity"
            >
              <img
                src={artworkUrl}
                alt=""
                decoding="async"
                className="w-full h-full object-cover scale-115 blur-2xl saturate-150"
              />
            </motion.div>
          ) : settings.theme === 'music' ? (
            <div
              className="w-[580px] h-[580px] -top-48 -left-40 absolute rounded-full blur-[140px] opacity-[0.09]"
              style={{ background: 'radial-gradient(circle, #1ED760 0%, transparent 70%)' }}
            />
          ) : (
            <div
              className="w-[620px] h-[420px] -top-36 right-12 absolute rounded-full blur-[140px] opacity-[0.35]"
              style={{ background: 'radial-gradient(circle, #E2E2DC 0%, transparent 70%)' }}
            />
          )}
        </AnimatePresence>
      </div>

      {/* SyncD-style frameless TitleBar with vector SpotLogo & Search Trigger Pill */}
      <TitleBar />

      {/* Main Workspace Row (Sidebar <-> Center Column + Floating Player <-> Smooth Animated Right Drawer) */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {!isTopbar && (
          <>
            <Sidebar />
            {!sidebarCollapsed && (
              <ResizeHandle
                ariaLabel="Resize sidebar"
                onResize={(dx) => resizeSidebarBy(dx)}
              />
            )}
          </>
        )}

        {/* Center Workspace Column: holds adaptive Navbar (if topbar), scrollable <main>, AND persistent <MiniPlayer /> */}
        <div className="relative flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {isTopbar && <FloatingNavPill />}

          <GlobalContextMenu>
            <main
              id="spot-main-scroll"
              style={{ scrollbarGutter: 'stable' }}
              className={`flex-1 overflow-y-auto px-5 sm:px-7 pt-4 transition-[padding] duration-200 ${
                isMiniPlayerVisible ? 'pb-32' : 'pb-12'
              }`}
            >
              <div className="w-full max-w-6xl mx-auto min-h-full">
                {bootstrapError && (
                  <div className="mb-4">
                    <ErrorBanner
                      error={bootstrapError}
                      onRetry={() => void bootstrap()}
                    />
                  </div>
                )}
                <motion.div
                  key={route}
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                  }
                  className="min-h-full"
                >
                  {children}
                </motion.div>
              </div>
            </main>
          </GlobalContextMenu>

          {/* Persistent MiniPlayer floats cleanly ONLY inside center column — never occludes Sidebar or Right Drawer */}
          <MiniPlayer />
        </div>

        <AnimatePresence initial={false}>
          {rightPanel !== 'closed' && (
            <motion.div
              key="right-drawer-container"
              initial={reducedMotion ? false : { width: 0, opacity: 0 }}
              animate={{ width: 'auto', opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={
                reducedMotion
                  ? { duration: 0 }
                  : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
              }
              className="h-full shrink-0 flex overflow-hidden z-20"
            >
              <ResizeHandle
                ariaLabel="Resize side panel"
                onResize={(dx) => resizeRightPanelBy(-dx)}
              />
              <RightPanel />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Global Search Modal dropdown anchored smoothly under TitleBar pill */}
      <GlobalSearchModal />
      </motion.div>
    </div>
  );
};
