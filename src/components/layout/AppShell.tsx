import React, { createContext, useContext, useEffect } from 'react';
import { motion } from 'motion/react';
import { useAppStore, type AppRoute } from '../../stores/useAppStore';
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
import { BlurredArtworkBackdrop } from '../ui/BlurredArtworkBackdrop';

interface AppShellProps {
  children: React.ReactNode;
}

interface RouteStageContextValue {
  activeRoute: AppRoute;
  isMiniPlayerVisible: boolean;
}

const RouteStageContext = createContext<RouteStageContextValue>({
  activeRoute: 'home',
  isMiniPlayerVisible: false,
});

interface RoutePaneProps {
  paneRoute: AppRoute;
  isLibrary?: boolean;
  children: React.ReactNode;
}

/**
 * Hosts a single route view inside the clipped View Transition stage, keeping inactive
 * cached panes warm via `content-visibility: hidden` + `inert` for instant back navigation.
 */
export const RoutePane: React.FC<RoutePaneProps> = ({
  paneRoute,
  isLibrary = false,
  children,
}) => {
  const { activeRoute, isMiniPlayerVisible } = useContext(RouteStageContext);
  const isActive = activeRoute === paneRoute;

  return (
    <div
      data-route-pane={paneRoute}
      data-inactive={!isActive ? 'true' : undefined}
      aria-hidden={!isActive}
      inert={!isActive}
      tabIndex={-1}
      id={isActive && !isLibrary ? 'spot-main-scroll' : undefined}
      style={
        isActive && !isLibrary
          ? {
              scrollbarGutter: 'stable',
              scrollPaddingBottom: isMiniPlayerVisible
                ? 'calc(92px + 1.75rem + env(safe-area-inset-bottom, 0px))'
                : '1.5rem',
            }
          : undefined
      }
      className={
        isLibrary
          ? 'spot-route-pane flex-1 min-h-0 flex flex-col px-5 sm:px-7 pt-4 overflow-hidden'
          : `spot-route-pane flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 pt-4 transition-[padding] duration-200 ${
              isMiniPlayerVisible ? 'pb-32' : 'pb-12'
            }`
      }
    >
      <div
        className={
          isLibrary
            ? 'w-full max-w-6xl mx-auto flex-1 min-h-0 flex flex-col'
            : 'w-full max-w-6xl mx-auto min-h-full'
        }
      >
        {children}
      </div>
    </div>
  );
};

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const route = useAppStore((s) => s.route);
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const rightPanel = useAppStore((s) => s.rightPanel);
  const resizeSidebarBy = useAppStore((s) => s.resizeSidebarBy);
  const resizeRightPanelBy = useAppStore((s) => s.resizeRightPanelBy);
  const miniPlayerOverride = useAppStore((s) => s.miniPlayerOverride);
  const splashRevealStage = useAppStore((s) => s.splashRevealStage);
  const bootstrapError = useAppStore((s) => s.bootstrapError);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const currentTrack = usePlaybackStore((s) => s.currentTrack);
  const playbackState = usePlaybackStore((s) => s.status.state);
  const artworkUrl = useLibraryStore((s) =>
    currentTrack ? s.artworkUrls[currentTrack.id] : null
  );
  const backdropArtworkUrl = useLibraryStore((s) =>
    currentTrack
      ? s.artworkThumbUrls[currentTrack.id] ?? s.artworkUrls[currentTrack.id]
      : null
  );
  const ensureArtwork = useLibraryStore((s) => s.ensureArtwork);
  const settings = useSettingsStore((s) => s.settings);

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

  const showArtworkBackdrop = Boolean(currentTrack && hasActivePlayback);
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
      {/* Blurred Active Track Artwork Backdrop (GPU-cached fixed layer with smooth track crossfades) */}
      <BlurredArtworkBackdrop
        artworkUrl={backdropArtworkUrl ?? artworkUrl}
        hasArtwork={currentTrack?.hasArtwork ?? false}
        enabled={showArtworkBackdrop}
        targetOpacity={settings.theme === 'studio' ? 0.16 : 0.24}
        blurClass="scale-115 blur-2xl saturate-150"
        reducedMotion={reducedMotion}
        testId="active-track-backdrop"
        fallback={
          settings.theme === 'music' ? (
            <div
              className="w-[580px] h-[580px] -top-48 -left-40 absolute rounded-full blur-[140px] opacity-[0.09]"
              style={{ background: 'radial-gradient(circle, #1ED760 0%, transparent 70%)' }}
            />
          ) : (
            <div
              className="w-[620px] h-[420px] -top-36 right-12 absolute rounded-full blur-[140px] opacity-[0.35]"
              style={{ background: 'radial-gradient(circle, #E2E2DC 0%, transparent 70%)' }}
            />
          )
        }
      />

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
            <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
              {bootstrapError && (
                <div className="w-full max-w-6xl mx-auto px-5 sm:px-7 pt-4 shrink-0">
                  <ErrorBanner
                    error={bootstrapError}
                    onRetry={() => void bootstrap()}
                  />
                </div>
              )}
              <main className="spot-page-stage relative flex-1 min-h-0 flex flex-col overflow-hidden">
                <RouteStageContext.Provider value={{ activeRoute: route, isMiniPlayerVisible }}>
                  {children}
                </RouteStageContext.Provider>
              </main>
            </div>
          </GlobalContextMenu>

          {/* Persistent MiniPlayer floats cleanly ONLY inside center column — never occludes Sidebar or Right Drawer */}
          <MiniPlayer />
        </div>

        {rightPanel !== 'closed' && (
          <div
            data-testid="right-drawer-container"
            className="spot-details-drawer h-full shrink-0 flex overflow-hidden z-20"
          >
            <ResizeHandle
              ariaLabel="Resize side panel"
              onResize={(dx) => resizeRightPanelBy(-dx)}
            />
            <RightPanel />
          </div>
        )}
      </div>

      {/* Global Search Modal dropdown anchored smoothly under TitleBar pill */}
      <GlobalSearchModal />
      </motion.div>
    </div>
  );
};
