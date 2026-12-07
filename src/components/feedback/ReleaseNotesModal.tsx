import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  History,
  RefreshCw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { normalizeVersionInput } from '../../data/bundledReleaseNotes';
import { findReleaseByVersion, useReleaseNotesStore } from '../../stores/useReleaseNotesStore';
import { useUpdaterStore } from '../../stores/useUpdaterStore';
import type { AppReleaseNote } from '../../types';
import { ReleaseNotesBody } from './ReleaseNotesBody';

let supportsDisplayTransitionCache: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (supportsDisplayTransitionCache !== undefined) {
    return supportsDisplayTransitionCache;
  }
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransitionCache = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransitionCache;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

function formatPublishedDate(raw: string | null): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function sourceBadgeLabel(source: string): string {
  switch (source) {
    case 'github':
      return 'GitHub Release';
    case 'cache':
      return 'Cached Offline';
    case 'updater':
      return 'Update Ready';
    default:
      return 'Built-in Archive';
  }
}

export function ReleaseNotesModal() {
  const isModalOpen = useReleaseNotesStore((s) => s.isModalOpen);
  const closeModal = useReleaseNotesStore((s) => s.closeModal);

  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const closeTopLayer = useCallback((dialog: HTMLDialogElement) => {
    if (!dialog.hasAttribute('open')) return;

    if (supportsTopLayerExit()) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));
      }
      return;
    }

    dialog.setAttribute('data-closing', '');
    const animations =
      typeof dialog.getAnimations === 'function'
        ? dialog.getAnimations({ subtree: true })
        : [];

    if (animations.length === 0) {
      dialog.removeAttribute('data-closing');
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));
      }
      return;
    }

    void Promise.race([
      Promise.allSettled(animations.map((anim) => anim.finished)),
      new Promise<void>((resolve) => window.setTimeout(resolve, 450)),
    ]).then(() => {
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
        dialog.dispatchEvent(new Event('close'));
      }
    });
  }, []);

  const requestDismiss = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog && dialog.hasAttribute('open')) {
      closeTopLayer(dialog);
      return;
    }
    closeModal();
  }, [closeModal, closeTopLayer]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isModalOpen) {
      dialog.removeAttribute('data-closing');
      if (!dialog.hasAttribute('open')) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.hasAttribute('open')) {
      closeTopLayer(dialog);
    }
  }, [isModalOpen, closeTopLayer]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === 'undefined') return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutsideDialog = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLOptionElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLOptGroupElement
      ) {
        return false;
      }
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutsideDialog(event);
    };
    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutsideDialog(event)) {
        closeTopLayer(dialog);
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [closeTopLayer]);

  return (
    <dialog
      ref={dialogRef}
      id="spot-release-notes-dialog"
      className="spot-release-dialog"
      aria-labelledby="spot-release-notes-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onCancel={(event) => {
        event.preventDefault();
        if (dialogRef.current) {
          closeTopLayer(dialogRef.current);
        }
      }}
      onClose={() => {
        const dialog = dialogRef.current;
        if (dialog) {
          dialog.returnValue = '';
          dialog.removeAttribute('data-closing');
        }
        if (useReleaseNotesStore.getState().isModalOpen) {
          closeModal();
        }
      }}
    >
      {isModalOpen ? <ReleaseNotesDialogContent onRequestDismiss={requestDismiss} /> : null}
    </dialog>
  );
}

interface ReleaseNotesDialogContentProps {
  onRequestDismiss: () => void;
}

function ReleaseNotesDialogContent({ onRequestDismiss }: ReleaseNotesDialogContentProps) {
  const currentVersion = useReleaseNotesStore((s) => s.currentVersion);
  const releases = useReleaseNotesStore((s) => s.releases);
  const selectedVersion = useReleaseNotesStore((s) => s.selectedVersion);
  const fetchedAt = useReleaseNotesStore((s) => s.fetchedAt);
  const isLoading = useReleaseNotesStore((s) => s.isLoading);
  const isRefreshing = useReleaseNotesStore((s) => s.isRefreshing);
  const isLookingUpVersion = useReleaseNotesStore((s) => s.isLookingUpVersion);
  const isOfflineFallback = useReleaseNotesStore((s) => s.isOfflineFallback);
  const syncWarning = useReleaseNotesStore((s) => s.syncWarning);
  const lookupError = useReleaseNotesStore((s) => s.lookupError);
  const modalMode = useReleaseNotesStore((s) => s.modalMode);
  const whatsNewVersion = useReleaseNotesStore((s) => s.whatsNewVersion);
  const selectVersion = useReleaseNotesStore((s) => s.selectVersion);
  const lookupVersion = useReleaseNotesStore((s) => s.lookupVersion);
  const loadReleases = useReleaseNotesStore((s) => s.loadReleases);
  const pendingUpdateVersion = useUpdaterStore((s) => s.newVersion);
  const [versionInput, setVersionInput] = useState('');

  const activeRelease: AppReleaseNote | null = useMemo(
    () => findReleaseByVersion(releases, selectedVersion) ?? releases[0] ?? null,
    [releases, selectedVersion]
  );

  const normalizedCurrent = normalizeVersionInput(currentVersion);
  const normalizedPending = pendingUpdateVersion
    ? normalizeVersionInput(pendingUpdateVersion)
    : null;

  const isViewingCurrent = activeRelease
    ? normalizeVersionInput(activeRelease.version).toLowerCase() === normalizedCurrent.toLowerCase()
    : false;
  const isViewingPending = activeRelease && normalizedPending
    ? normalizeVersionInput(activeRelease.version).toLowerCase() === normalizedPending.toLowerCase()
    : false;

  const headerTitle =
    modalMode === 'whats-new'
      ? `What's New in Spot v${normalizeVersionInput(whatsNewVersion || activeRelease?.version || currentVersion)}`
      : 'Spot Release Notes';

  const quickVersions = useMemo(() => releases.slice(0, 4), [releases]);
  const publishedDateLabel = formatPublishedDate(activeRelease?.publishedAt ?? null);
  const syncedLabel = formatPublishedDate(fetchedAt);

  const handleLookupSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!versionInput.trim()) return;
    void lookupVersion(versionInput.trim(), false);
  };

  return (
    <div className="flex flex-col max-h-[84vh] min-h-0">
        {/* Header */}
        <header className="px-5 sm:px-6 pt-5 pb-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {modalMode === 'whats-new' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[var(--radius-pill)] bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold">
                  <Sparkles className="w-3 h-3" />
                  <span>Updated to v{normalizeVersionInput(whatsNewVersion || currentVersion)}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech uppercase tracking-wider text-[var(--text-muted)]">
                  <History className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Changelog Archive</span>
                </span>
              )}
              <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                Installed: v{normalizedCurrent}
              </span>
            </div>

            <h1
              id="spot-release-notes-title"
              className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight"
            >
              {headerTitle}
            </h1>
          </div>

          <button
            type="button"
            autoFocus
            onClick={onRequestDismiss}
            aria-label="Close release notes"
            className="glass-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Version Controls Bar */}
        <div className="px-5 sm:px-6 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/45 space-y-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
              <label
                htmlFor="spot-release-version-select"
                className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
              >
                Version
              </label>
              <select
                id="spot-release-version-select"
                aria-label="Select release version"
                value={activeRelease?.version ?? selectedVersion}
                onChange={(e) => selectVersion(e.target.value)}
                className="spot-version-select"
              >
                {releases.map((item) => {
                  const norm = normalizeVersionInput(item.version);
                  const isCur = norm.toLowerCase() === normalizedCurrent.toLowerCase();
                  const isUpd =
                    normalizedPending && norm.toLowerCase() === normalizedPending.toLowerCase();
                  const suffix = isCur ? ' (Current)' : isUpd ? ' (Update)' : '';
                  return (
                    <option key={item.version} value={item.version}>
                      {item.tag}
                      {suffix}
                    </option>
                  );
                })}
              </select>
            </div>

            <form
              onSubmit={handleLookupSubmit}
              className="flex items-center gap-1.5 flex-1 min-w-[200px]"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={versionInput}
                  onChange={(e) => setVersionInput(e.target.value)}
                  placeholder="Jump to version (e.g. v0.1.2)"
                  aria-label="Jump to specific version tag"
                  className="w-full h-8 pl-8 pr-3 rounded-[var(--radius-pill)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <button
                type="submit"
                disabled={isLookingUpVersion || !versionInput.trim()}
                className="glass-btn h-8 px-3 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer disabled:opacity-45"
              >
                {isLookingUpVersion ? 'Finding…' : 'Find'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => void loadReleases(true)}
              disabled={isRefreshing || isLoading}
              aria-label="Refresh release notes"
              title="Fetch latest release notes from GitHub"
              className="glass-btn h-8 px-3 rounded-[var(--radius-pill)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isRefreshing ? 'Syncing…' : 'Refresh'}</span>
            </button>
          </div>

          {quickVersions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {quickVersions.map((item) => {
                const isSelected = activeRelease?.version === item.version;
                const isCurrent =
                  normalizeVersionInput(item.version).toLowerCase() ===
                  normalizedCurrent.toLowerCase();
                return (
                  <button
                    key={item.version}
                    type="button"
                    onClick={() => selectVersion(item.version)}
                    className={`px-2.5 py-1 rounded-[var(--radius-pill)] text-[11px] font-mono-tech transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                        : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {item.tag}
                    {isCurrent ? ' · Current' : ''}
                  </button>
                );
              })}
            </div>
          )}

          {lookupError && (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {lookupError}
            </p>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 spot-release-scroll">
          {isOfflineFallback && syncWarning && (
            <div className="rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
              <WifiOff className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
              <span>{syncWarning}</span>
            </div>
          )}

          {activeRelease ? (
            <div className="space-y-4">
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {activeRelease.title || `Spot ${activeRelease.tag}`}
                    </h2>
                    <span className="px-2 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      {activeRelease.tag}
                    </span>
                    {isViewingCurrent && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)]">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Current</span>
                      </span>
                    )}
                    {isViewingPending && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent)]">
                        Update Available
                      </span>
                    )}
                    {activeRelease.isPrerelease && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-mono-tech border border-[var(--border-strong)] text-[var(--text-secondary)]">
                        Pre-release
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
                    {publishedDateLabel && <span>Released {publishedDateLabel}</span>}
                    <span>Source: {sourceBadgeLabel(activeRelease.source)}</span>
                  </div>
                </div>

                {activeRelease.htmlUrl &&
                  activeRelease.htmlUrl.startsWith('https://github.com/') && (
                    <a
                      href={activeRelease.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-btn px-3 py-1.5 rounded-[var(--radius-pill)] text-xs font-medium inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <span>GitHub Release</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-4 sm:p-5">
                {isLoading && !activeRelease.body ? (
                  <p className="text-xs text-[var(--text-muted)]">Loading release notes…</p>
                ) : (
                  <ReleaseNotesBody
                    markdown={activeRelease.body}
                    emptyText={`No release notes text was provided for ${activeRelease.tag}.`}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                No release notes available yet
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Try refreshing when connected or enter another Spot version above.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-6 py-3.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[var(--text-muted)] font-mono-tech">
            {syncedLabel ? `Synced ${syncedLabel}` : 'Offline archive ready'} · {releases.length}{' '}
            {releases.length === 1 ? 'version' : 'versions'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRequestDismiss}
              className="px-4 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
            >
              {modalMode === 'whats-new' ? 'Got it' : 'Done'}
            </button>
          </div>
        </footer>
      </div>
  );
}
