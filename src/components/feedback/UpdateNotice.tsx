import React from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Download,
  FileText,
  RefreshCw,
  RotateCw,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatUpdateBytes, useUpdaterStore } from '../../stores/useUpdaterStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';

export const UpdateNotice: React.FC = () => {
  const {
    status,
    newVersion,
    releaseDate,
    releaseNotes,
    downloadProgress,
    downloadedBytes,
    totalBytes,
    bannerDismissed,
    isReleaseNotesOpen,
    downloadUpdate,
    installAndRestart,
    dismissBanner,
    setReleaseNotesOpen,
  } = useUpdaterStore();
  const isPlaying = usePlaybackStore((s) => s.status.state === 'playing');
  const reducedMotion = useSettingsStore((s) => s.settings.reducedMotion);

  const visible =
    !bannerDismissed &&
    (status === 'available' ||
      status === 'downloading' ||
      status === 'ready' ||
      status === 'installing');

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.aside
            role="status"
            aria-label="Application Update Notification"
            initial={reducedMotion ? false : { opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-13 right-5 z-[45] w-[356px] max-w-[calc(100vw-2.5rem)] glass-card p-4 shadow-2xl border border-[var(--accent)]/35 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ArrowUpCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {status === 'ready'
                      ? `Spot v${newVersion} Ready to Install`
                      : status === 'installing'
                        ? `Installing Spot v${newVersion}...`
                        : status === 'downloading'
                          ? `Downloading Spot v${newVersion}`
                          : `Spot v${newVersion} Available`}
                  </div>
                  {releaseDate && (
                    <div className="text-[10px] font-mono-tech text-[var(--text-muted)]">
                      {new Date(releaseDate).toLocaleDateString()}
                    </div>
                  )}
                </div>
              </div>

              {status !== 'installing' && (
                <button
                  type="button"
                  onClick={dismissBanner}
                  aria-label="Dismiss update notification"
                  className="p-1 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {status === 'downloading' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <span>
                    {totalBytes > 0
                      ? `${formatUpdateBytes(downloadedBytes)} / ${formatUpdateBytes(totalBytes)}`
                      : 'Downloading package...'}
                  </span>
                  <span className="font-mono-tech font-semibold text-[var(--accent)]">
                    {downloadProgress}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-[width] duration-150"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {status === 'ready' && (
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                {isPlaying
                  ? 'Verified in the background. Restart whenever ready (music playback will pause cleanly).'
                  : 'Download verified. Restart Spot to apply the update while keeping your library intact.'}
              </p>
            )}

            {status === 'installing' && (
              <div className="flex items-center gap-2 text-xs text-[var(--accent)]">
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Applying update and relaunching Spot...</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              {releaseNotes ? (
                <button
                  type="button"
                  onClick={() => setReleaseNotesOpen(true)}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-pill)] text-[11px] font-medium cursor-pointer"
                >
                  <FileText className="w-3 h-3" />
                  <span>Release Notes</span>
                </button>
              ) : (
                <span />
              )}

              {status === 'available' && (
                <button
                  type="button"
                  onClick={() => void downloadUpdate()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Update</span>
                </button>
              )}

              {status === 'ready' && (
                <button
                  type="button"
                  onClick={() => void installAndRestart()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Restart to Update</span>
                </button>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isReleaseNotesOpen && newVersion && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Release notes for Spot v${newVersion}`}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setReleaseNotesOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="glass-card w-full max-w-lg p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0" />
                  <div>
                    <h3 className="font-display text-lg font-bold">
                      Spot v{newVersion} Release Notes
                    </h3>
                    {releaseDate && (
                      <p className="text-xs font-mono-tech text-[var(--text-muted)]">
                        Published {new Date(releaseDate).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReleaseNotesOpen(false)}
                  aria-label="Close release notes"
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 p-3.5 text-xs leading-relaxed whitespace-pre-wrap text-[var(--text-secondary)] font-mono-tech">
                {releaseNotes ?? 'No release notes provided.'}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReleaseNotesOpen(false)}
                  className="glass-btn px-4 py-2 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer"
                >
                  Close
                </button>
                {status === 'available' && (
                  <button
                    type="button"
                    onClick={() => {
                      setReleaseNotesOpen(false);
                      void downloadUpdate();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Update</span>
                  </button>
                )}
                {status === 'ready' && (
                  <button
                    type="button"
                    onClick={() => {
                      setReleaseNotesOpen(false);
                      void installAndRestart();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Restart to Update</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
