import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  CheckCircle2,
  Cpu,
  Download,
  HardDrive,
  History,
  Info,
  Keyboard,
  Palette,
  RefreshCw,
  RotateCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  backupCommands,
  isTauriRuntime,
  libraryCommands,
  lyricsCommands,
} from '../../services/ipc';
import { useAppStore, type SettingsBranchId } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useLyricsStore } from '../../stores/useLyricsStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { formatUpdateBytes, useUpdaterStore } from '../../stores/useUpdaterStore';
import { useReleaseNotesStore } from '../../stores/useReleaseNotesStore';
import { SettingsReleaseNotesSection } from './SettingsReleaseNotesSection';
import { resetAppProfile } from '../../stores/profileReset';
import { hydrateStoresFromSettings } from '../../stores/hydratePreferences';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { ReleaseNotesBody } from '../../components/feedback/ReleaseNotesBody';
import {
  toSpotError,
  type NavLayout,
  type SpotError,
  type TranscriberModelId,
} from '../../types';
import {
  TRANSCRIBE_LANGUAGES,
  TRANSCRIBE_MODELS_FALLBACK,
} from '../../utils/transcribeOptions';
import { SHORTCUT_GROUPS } from '../../utils/shortcuts';
import { BranchedMenu, type BranchedMenuItem } from '../../components/ui/BranchedMenu';
import { CircularDownloadRing } from '../../components/ui/CircularDownloadRing';
import { FuseButton } from '../../components/ui/FuseButton';
import { GlideSelect } from '../../components/ui/GlideSelect';
import { JellyToggle } from '../../components/ui/JellyRadio';
import { RubberSegment } from '../../components/ui/RubberSegment';
import { SpotLogo } from '../../components/ui/SpotLogo';

const BRANCH_META: Record<SettingsBranchId, { group: string; label: string }> = {
  appearance: { group: 'Personalize', label: 'Appearance & Theme' },
  shortcuts: { group: 'Personalize', label: 'Shortcuts' },
  library: { group: 'Library & Lyrics', label: 'Library & Audio' },
  transcriber: { group: 'Library & Lyrics', label: 'Auto Lyrics' },
  backup: { group: 'System', label: 'Backup & Cache' },
  updates: { group: 'System', label: 'Updates' },
  diagnostics: { group: 'System', label: 'App Info' },
};

export const SettingsView: React.FC = () => {
  const settings = useSettingsStore((s) => s.settings);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setDensity = useSettingsStore((s) => s.setDensity);
  const setNavLayout = useSettingsStore((s) => s.setNavLayout);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const health = useAppStore((s) => s.health);
  const activeBranch = useAppStore((s) => s.settingsBranch);
  const setActiveBranch = useAppStore((s) => s.setSettingsBranch);
  const devices = usePlaybackStore((s) => s.devices);
  const updaterStatus = useUpdaterStore((s) => s.status);
  const updaterNewVersion = useUpdaterStore((s) => s.newVersion);
  const updaterReleaseDate = useUpdaterStore((s) => s.releaseDate);
  const updaterReleaseNotes = useUpdaterStore((s) => s.releaseNotes);
  const updaterDownloadProgress = useUpdaterStore((s) => s.downloadProgress);
  const updaterDownloadedBytes = useUpdaterStore((s) => s.downloadedBytes);
  const updaterTotalBytes = useUpdaterStore((s) => s.totalBytes);
  const updaterErrorMessage = useUpdaterStore((s) => s.errorMessage);
  const updaterCurrentVersion = useUpdaterStore((s) => s.currentVersion);
  const updaterCheckForUpdates = useUpdaterStore((s) => s.checkForUpdates);
  const updaterDownloadUpdate = useUpdaterStore((s) => s.downloadUpdate);
  const updaterInstallAndRestart = useUpdaterStore((s) => s.installAndRestart);
  const updaterResetStatus = useUpdaterStore((s) => s.resetStatus);
  const updater = {
    status: updaterStatus,
    newVersion: updaterNewVersion,
    releaseDate: updaterReleaseDate,
    releaseNotes: updaterReleaseNotes,
    downloadProgress: updaterDownloadProgress,
    downloadedBytes: updaterDownloadedBytes,
    totalBytes: updaterTotalBytes,
    errorMessage: updaterErrorMessage,
    currentVersion: updaterCurrentVersion,
    checkForUpdates: updaterCheckForUpdates,
    downloadUpdate: updaterDownloadUpdate,
    installAndRestart: updaterInstallAndRestart,
    resetStatus: updaterResetStatus,
  };

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<SpotError | null>(null);
  const resetDialogRef = useRef<HTMLDialogElement | null>(null);
  const cancelResetBtnRef = useRef<HTMLButtonElement | null>(null);
  const [isResettingProfile, setIsResettingProfile] = useState(false);
  const [resetProfileError, setResetProfileError] = useState<string | null>(null);

  const transcriberStatus = useLyricsStore((s) => s.transcriberStatus);
  const isPreparingModel = useLyricsStore((s) => s.isPreparingModel);
  const downloadingModelId = useLyricsStore((s) => s.downloadingModelId);
  const transcribeProgress = useLyricsStore((s) => s.transcribeProgress);
  const refreshTranscriberStatus = useLyricsStore((s) => s.refreshTranscriberStatus);
  const ensureAutoModel = useLyricsStore((s) => s.ensureAutoModel);
  const downloadModel = useLyricsStore((s) => s.downloadModel);
  const deleteModel = useLyricsStore((s) => s.deleteModel);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    void refreshTranscriberStatus();
  }, [refreshTranscriberStatus]);

  const handleDownloadModel = async (id: TranscriberModelId) => {
    if (!isTauriRuntime()) return;
    setError(null);
    setNotice(null);
    try {
      const updated = await downloadModel(id);
      if (updated?.models.some((m) => m.id === id && m.installed)) {
        await updateSettings({ transcribeModel: id });
        setNotice('New lyrics model installed. Older unused models were cleaned up.');
      }
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const handleDeleteModel = async (id: TranscriberModelId) => {
    if (!isTauriRuntime()) return;
    setError(null);
    setNotice(null);
    try {
      await deleteModel(id);
      if (settings.transcribeModel === id) {
        await updateSettings({ transcribeModel: null });
      }
      setNotice('Removed lyrics model.');
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const handleExportBackup = async () => {
    if (!isTauriRuntime()) return;
    setError(null);
    setNotice(null);
    try {
      const bundle = await backupCommands.exportBackup();
      if (bundle) {
        setNotice(`Metadata backup exported (${bundle.note})`);
      }
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const handleRestoreBackup = async () => {
    if (!isTauriRuntime()) return;
    setError(null);
    setNotice(null);
    try {
      const bundle = await backupCommands.restoreBackup();
      if (bundle) {
        const restoredSettings = await useSettingsStore.getState().loadSettings();
        hydrateStoresFromSettings(restoredSettings);
        await useLibraryStore.getState().loadAll();
        await usePlayCardsStore.getState().loadPlayCards();
        setNotice('Spot metadata backup restored. Rescan Song Space to verify file paths.');
      }
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const handleClearCache = async () => {
    if (!isTauriRuntime()) return;
    try {
      const removed = await libraryCommands.clearArtworkCache();
      setNotice(`Cleared ${removed} cached artwork files.`);
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const handleClearWaveformCache = async () => {
    if (!isTauriRuntime()) return;
    try {
      const removed = await lyricsCommands.clearWaveformCache();
      setNotice(`Cleared ${removed} cached waveform files.`);
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const openResetProfileDialog = () => {
    setResetProfileError(null);
    const dialog = resetDialogRef.current;
    if (!dialog) return;
    dialog.returnValue = '';
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
    cancelResetBtnRef.current?.focus();
  };

  const closeResetProfileDialog = (returnValue: string) => {
    const dialog = resetDialogRef.current;
    if (!dialog) return;
    if (typeof dialog.close === 'function') {
      dialog.close(returnValue);
    } else {
      dialog.returnValue = returnValue;
      dialog.removeAttribute('open');
    }
  };

  const handleConfirmProfileReset = async () => {
    if (isResettingProfile) return;
    setIsResettingProfile(true);
    setResetProfileError(null);
    try {
      await resetAppProfile();
      closeResetProfileDialog('confirm');
    } catch (err) {
      const parsed = toSpotError(err);
      setResetProfileError(parsed.why || parsed.what);
    } finally {
      setIsResettingProfile(false);
    }
  };

  const branchItems = useMemo<BranchedMenuItem[]>(
    () => [
      {
        label: 'Personalize',
        icon: <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />,
        children: [
          {
            value: 'appearance',
            label: 'Appearance & Theme',
            icon: <Palette className="w-3.5 h-3.5" />,
          },
          {
            value: 'shortcuts',
            label: 'Shortcuts',
            icon: <Keyboard className="w-3.5 h-3.5" />,
          },
        ],
      },
      {
        label: 'Library & Lyrics',
        icon: <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" />,
        children: [
          {
            value: 'library',
            label: 'Library & Audio',
            icon: <HardDrive className="w-3.5 h-3.5" />,
          },
          {
            value: 'transcriber',
            label: 'Auto Lyrics',
            icon: <Cpu className="w-3.5 h-3.5" />,
          },
        ],
      },
      {
        label: 'System',
        icon: <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent)]" />,
        children: [
          {
            value: 'backup',
            label: 'Backup & Cache',
            icon: <Download className="w-3.5 h-3.5" />,
          },
          {
            value: 'updates',
            label: 'Updates',
            icon: <ArrowUpCircle className="w-3.5 h-3.5" />,
            badge: updater.status === 'available' || updater.status === 'ready' ? 'New' : undefined,
          },
          {
            value: 'diagnostics',
            label: 'App Info',
            icon: <Info className="w-3.5 h-3.5" />,
          },
        ],
      },
    ],
    [updater.status]
  );

  const modelsList = transcriberStatus?.models ?? TRANSCRIBE_MODELS_FALLBACK;
  const recommendedModelSpec = modelsList.find((m) => m.id === transcriberStatus?.recommendedModel);
  const activeBranchInfo = BRANCH_META[activeBranch];
  const isDownloadingTrackedCard =
    isPreparingModel &&
    Boolean(downloadingModelId && modelsList.some((m) => m.id === downloadingModelId));

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col lg:flex-row items-start gap-6">
      {/* Floating Left Branched Navigation Rail */}
      <aside
        aria-label="Settings sections"
        className="w-full lg:w-[264px] shrink-0 lg:sticky lg:top-2 glass-panel rounded-[22px] p-4 space-y-3 z-20"
      >
        <div className="flex items-center justify-between gap-2 px-1 pb-2.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[var(--accent)]" />
            <span className="font-display text-sm font-bold tracking-tight">Settings</span>
          </div>
          <SpotLogo size={16} animateOnHover={false} />
        </div>

        <BranchedMenu
          items={branchItems}
          defaultOpen={[0, 1, 2]}
          value={activeBranch}
          width={360}
          rowHeight={34}
          indent={30}
          drawDuration={settings.reducedMotion ? 0 : 300}
          foldDuration={settings.reducedMotion ? 0 : 220}
          onSelect={(val) => setActiveBranch(val as SettingsBranchId)}
          renderItemAccessory={(kid) => {
            if (kid.value === 'transcriber' && isPreparingModel) {
              const pct = transcribeProgress?.progress ?? 0;
              return (
                <CircularDownloadRing
                  progress={pct}
                  size={18}
                  strokeWidth={2.5}
                  indeterminate={pct < 4}
                  showPercent={false}
                  ariaLabel="Model download progress"
                />
              );
            }
            if (kid.value === 'updates' && updater.status === 'downloading') {
              return (
                <CircularDownloadRing
                  progress={updater.downloadProgress}
                  size={18}
                  strokeWidth={2.5}
                  showPercent={false}
                  ariaLabel="Update download progress"
                />
              );
            }
            return null;
          }}
        />
      </aside>

      {/* Active Settings Branch Content */}
      <div className="flex-1 min-w-0 w-full space-y-4">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-muted)]">{activeBranchInfo.group}</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--text-primary)]">{activeBranchInfo.label}</span>
          </div>
        </div>

        {error && activeBranch !== 'transcriber' && (
          <ErrorBanner error={error} onDismiss={() => setError(null)} />
        )}

        {notice && (
          <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-3 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <motion.div
          key={activeBranch}
          initial={settings.reducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: settings.reducedMotion ? 0 : 0.16 }}
          className="space-y-5"
        >
            {activeBranch === 'appearance' && (
              <section className="glass-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-[var(--accent)]" />
                    <h2 className="font-display text-lg font-bold">Appearance &amp; Layout</h2>
                  </div>
                  <SpotLogo size={20} animateOnHover={false} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => void setTheme('music')}
                    aria-pressed={settings.theme === 'music'}
                    className={`p-4 rounded-[var(--radius-md)] text-left cursor-pointer transition-all ${
                      settings.theme === 'music'
                        ? 'border border-[var(--accent)] bg-[var(--bg-active)] shadow-sm'
                        : 'glass-card glass-card-interactive'
                    }`}
                  >
                    <div className="font-semibold text-sm flex items-center justify-between">
                      <span>Spot Music — Theme 01</span>
                      <SpotLogo size={18} theme="music" animateOnHover={false} />
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-1">
                      Dark, artwork-first, vivid green accent for everyday listening.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void setTheme('studio')}
                    aria-pressed={settings.theme === 'studio'}
                    className={`p-4 rounded-[var(--radius-md)] text-left cursor-pointer transition-all ${
                      settings.theme === 'studio'
                        ? 'border border-[var(--accent)] bg-[var(--bg-active)] shadow-sm'
                        : 'glass-card glass-card-interactive'
                    }`}
                  >
                    <div className="font-semibold text-sm flex items-center justify-between">
                      <span>Spot Studio — Theme 02</span>
                      <SpotLogo size={18} theme="studio" animateOnHover={false} />
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-1">
                      Calm warm stone, editorial paper, structured low-glare control.
                    </div>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <div className="text-sm font-medium">Menu layout</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Use the left side menu or the floating top bar.
                    </div>
                  </div>
                  <RubberSegment<NavLayout>
                    ariaLabel="Navigation layout"
                    size="sm"
                    value={settings.navLayout}
                    onChange={(layout) => void setNavLayout(layout)}
                    options={[
                      { value: 'sidebar', label: 'Sidebar' },
                      { value: 'topbar', label: 'Floating Top Bar' },
                    ]}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <div className="text-sm font-medium">List spacing</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Choose roomy or compact spacing for song lists.
                    </div>
                  </div>
                  <RubberSegment<'comfortable' | 'compact'>
                    ariaLabel="Density mode"
                    size="sm"
                    value={settings.density}
                    onChange={(mode) => void setDensity(mode)}
                    options={[
                      { value: 'comfortable', label: 'Comfortable' },
                      { value: 'compact', label: 'Compact' },
                    ]}
                  />
                </div>

                <label className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Album color glow</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Softly tints the Full Player background using the current album art.
                    </div>
                  </div>
                  <JellyToggle
                    ariaLabel="Artwork ambience"
                    checked={settings.artworkAmbience}
                    onChange={(checked) => void updateSettings({ artworkAmbience: checked })}
                  />
                </label>

                <label className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Reduce animations</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Turns off extra motion and transitions across Spot.
                    </div>
                  </div>
                  <JellyToggle
                    ariaLabel="Reduced motion"
                    checked={settings.reducedMotion}
                    onChange={(checked) => void updateSettings({ reducedMotion: checked })}
                  />
                </label>
              </section>
            )}

            {activeBranch === 'shortcuts' && (
              <section className="glass-card p-5 sm:p-6 space-y-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Keyboard className="w-4 h-4 text-[var(--accent)]" />
                    <h2 className="font-display text-lg font-bold">Keyboard Shortcuts</h2>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Press <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] font-mono-tech">?</kbd> anytime to open this list
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {SHORTCUT_GROUPS.map((group) => (
                    <div
                      key={group.title}
                      className="space-y-2 p-3.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]/30"
                    >
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {group.title}
                      </h3>
                      <div className="space-y-1.5">
                        {group.items.map((item) => (
                          <div
                            key={`${group.title}-${item.keys}`}
                            className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)]/45 border border-[var(--border-subtle)]/70"
                          >
                            <span className="text-[var(--text-secondary)]">{item.description}</span>
                            <kbd className="shrink-0 px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] font-mono-tech text-[11px] text-[var(--text-primary)]">
                              {item.keys}
                            </kbd>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeBranch === 'library' && (
              <section className="glass-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-[var(--accent)]" />
                  <h2 className="font-display text-lg font-bold">Library &amp; Audio</h2>
                </div>

                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Watch Song Space folders</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Automatically notices new or removed songs in the background.
                    </div>
                  </div>
                  <JellyToggle
                    ariaLabel="Monitor Song Space folders"
                    checked={settings.watchSources}
                    onChange={(checked) => void updateSettings({ watchSources: checked })}
                  />
                </label>

                <label className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Resume where I left off</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Keeps your last song and queue ready when you reopen Spot.
                    </div>
                  </div>
                  <JellyToggle
                    ariaLabel="Restore last queue and position on launch"
                    checked={settings.resumePlaybackOnLaunch}
                    onChange={(checked) =>
                      void updateSettings({ resumePlaybackOnLaunch: checked })
                    }
                  />
                </label>

                {devices.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">
                      Audio Output Devices
                    </div>
                    <ul className="text-xs space-y-1">
                      {devices.map((d) => (
                        <li key={d.id} className="font-mono-tech flex items-center gap-2">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              d.isDefault ? 'bg-[var(--accent)]' : 'bg-[var(--text-muted)]'
                            }`}
                          />
                          <span>
                            {d.name} {d.isDefault ? '(Default)' : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {activeBranch === 'transcriber' && (
              <section className="glass-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[var(--accent)]" />
                    <div>
                      <h2 className="font-display text-lg font-bold">Auto Lyrics</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Listens to songs on your PC to get synced lyrics — picks the best model for
                        your computer automatically.
                      </p>
                    </div>
                  </div>
                  {transcriberStatus && (
                    <span className="text-[11px] font-mono-tech text-[var(--accent)] shrink-0">
                      {transcriberStatus.gpuBackend !== 'cpu'
                        ? 'Fast Mode Ready'
                        : transcriberStatus.engineInstalled
                          ? 'Standard Mode'
                          : 'Auto Setup'}
                    </span>
                  )}
                </div>

                {health && (
                  <div className="space-y-1 text-[11px] text-[var(--text-muted)]">
                    <div className="font-mono-tech truncate">
                      Saved In: {transcriberStatus?.modelsDir ?? health.modelsDir}
                    </div>
                    {transcriberStatus?.hardwareNote && (
                      <div className="text-[var(--text-secondary)]">
                        {transcriberStatus.hardwareNote}
                      </div>
                    )}
                  </div>
                )}

                <label className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">
                      Auto Lyrics &amp; automatic model downloads
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Opt in to automatically download offline Whisper models, scan songs for
                      singing, and generate synced lyrics. When off, Spot won&apos;t download models
                      automatically.
                    </div>
                  </div>
                  <JellyToggle
                    ariaLabel="Auto-transcribe tracks with no lyrics"
                    checked={settings.autoTranscribeLyrics}
                    onChange={(checked) => {
                      void updateSettings({ autoTranscribeLyrics: checked }).then(() => {
                        if (checked) {
                          void ensureAutoModel();
                        }
                      });
                    }}
                  />
                </label>

                <label className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Use graphics card only</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Uses your graphics card to get lyrics faster so your main processor stays
                      free.
                    </div>
                  </div>
                  <JellyToggle
                    ariaLabel="GPU-only transcription"
                    checked={settings.gpuOnlyTranscription}
                    onChange={(checked) => void updateSettings({ gpuOnlyTranscription: checked })}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="space-y-1.5">
                    <div className="text-sm font-medium">Lyrics quality</div>
                    <GlideSelect
                      ariaLabel="Preferred Whisper model"
                      size="md"
                      align="left"
                      className="w-full"
                      disabled={isPreparingModel}
                      value={settings.transcribeModel ?? ''}
                      onChange={(next) => {
                        if (!next) {
                          void updateSettings({ transcribeModel: null }).then(() => {
                            if (useSettingsStore.getState().settings.autoTranscribeLyrics) {
                              void ensureAutoModel();
                            }
                          });
                        } else {
                          const id = next as TranscriberModelId;
                          const alreadyInstalled = transcriberStatus?.models.some(
                            (m) => m.id === id && m.installed
                          );
                          if (alreadyInstalled) {
                            void updateSettings({ transcribeModel: id });
                          } else {
                            void handleDownloadModel(id);
                          }
                        }
                      }}
                      options={[
                        {
                          value: '',
                          label: 'Auto (Best for my PC)',
                          hint: recommendedModelSpec ? recommendedModelSpec.label : 'Auto',
                        },
                        ...modelsList.map((m) => ({
                          value: m.id,
                          label: m.label,
                          hint: `~${m.approxSizeMb} MB${m.installed ? ' • Ready' : ''}`,
                        })),
                      ]}
                    />
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Auto picks the best model for your PC and keeps Fast Light (~31 MB) ready to
                      skip instrumental songs quickly.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-sm font-medium">Song language</div>
                    <GlideSelect
                      ariaLabel="Transcription language"
                      size="md"
                      align="right"
                      searchable
                      searchPlaceholder="Search language..."
                      className="w-full"
                      value={settings.transcribeLanguage || 'auto'}
                      onChange={(lang) => void updateSettings({ transcribeLanguage: lang })}
                      options={TRANSCRIBE_LANGUAGES.map((lang) => ({
                        value: lang.code,
                        label: lang.label,
                        hint: lang.code === 'auto' ? 'Auto' : lang.code.toUpperCase(),
                      }))}
                    />
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Pick a language if a song has a long music intro before the singing starts.
                    </p>
                  </div>
                </div>

                {error && <ErrorBanner error={error} onDismiss={() => setError(null)} />}

                {isPreparingModel && !isDownloadingTrackedCard && transcribeProgress && (
                  <div className="flex items-center gap-3.5 p-3.5 rounded-[var(--radius-md)] border border-[var(--accent)]/45 bg-[var(--accent-soft)]/30">
                    <CircularDownloadRing
                      progress={transcribeProgress.progress}
                      size={46}
                      strokeWidth={4}
                      indeterminate={transcribeProgress.progress < 2}
                      ariaLabel="Lyrics engine setup progress"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {transcribeProgress.message}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        Saving inside Spot&apos;s folder...
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {modelsList.map((model) => {
                    const isRecommended = transcriberStatus?.recommendedModel === model.id;
                    const isDefaultChoice = settings.transcribeModel === model.id;
                    const isThisDownloading =
                      isPreparingModel && downloadingModelId === model.id;
                    const isActiveTarget =
                      isDefaultChoice || (settings.transcribeModel === null && isRecommended);
                    const pct = transcribeProgress?.progress ?? 0;

                    return (
                      <div
                        key={model.id}
                        className={`p-3.5 rounded-[var(--radius-md)] border flex flex-col justify-between gap-3 transition-colors ${
                          isThisDownloading
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]/25'
                            : isActiveTarget
                              ? 'border-[var(--accent)]/60 bg-[var(--bg-surface)]/45'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/40'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold">{model.label}</span>
                              {isRecommended && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[10px] font-semibold">
                                  Recommended
                                </span>
                              )}
                              {isDefaultChoice && (
                                <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent)]/20 text-[var(--accent)] text-[10px] font-semibold">
                                  Selected
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-mono-tech text-[var(--text-muted)] shrink-0">
                              ~{model.approxSizeMb} MB
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {model.description}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                            {isThisDownloading
                              ? transcribeProgress?.stage === 'downloading_engine'
                                ? 'Setting up engine...'
                                : 'Downloading...'
                              : model.installed
                                ? 'Ready to use'
                                : `~${model.approxSizeMb} MB`}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {isThisDownloading ? (
                              <CircularDownloadRing
                                progress={pct}
                                size={46}
                                strokeWidth={4}
                                indeterminate={pct < 2}
                                ariaLabel={`Downloading ${model.label}`}
                              />
                            ) : model.installed ? (
                              <button
                                type="button"
                                disabled={isPreparingModel}
                                onClick={() => void handleDeleteModel(model.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-pill)] border border-[var(--danger)]/30 bg-[var(--danger-soft)]/50 text-[11px] font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!isTauriRuntime() || isPreparingModel}
                                onClick={() => void handleDownloadModel(model.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-[11px] font-semibold hover:bg-[var(--accent-hover)] cursor-pointer disabled:opacity-50"
                              >
                                <Download className="w-3 h-3" />
                                <span>Download &amp; Use</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {activeBranch === 'backup' && (
              <section className="glass-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
                  <h2 className="font-display text-lg font-bold">Backup, Restore &amp; Cache</h2>
                </div>
                <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)] flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                  <span>
                    Backups save your PlayCards, favorites, history, and settings. Your actual music
                    files are <strong>not</strong> copied.
                  </span>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void handleExportBackup()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold cursor-pointer transition-transform active:scale-[0.97]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save Backup</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRestoreBackup()}
                    className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Restore Backup</span>
                  </button>

                  <FuseButton
                    size="sm"
                    label="Clear Artwork Cache"
                    undoLabel="Undo Clear"
                    doneLabel="Cache Cleared"
                    commitOn="fuseEnd"
                    pauseOnHover={false}
                    undoWindow={2600}
                    onCommit={() => void handleClearCache()}
                  />

                  <FuseButton
                    size="sm"
                    label="Clear Waveform Cache"
                    undoLabel="Undo Clear"
                    doneLabel="Waveforms Cleared"
                    commitOn="fuseEnd"
                    pauseOnHover={false}
                    undoWindow={2600}
                    onCommit={() => void handleClearWaveformCache()}
                  />
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Reset App Profile
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] max-w-xl leading-relaxed">
                      Wipes Spot&apos;s local databases, PlayCards, favorites, history, artwork &amp;
                      waveform caches, and downloaded Whisper models, then returns you to Onboarding.
                      Your music files on disk are never touched.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openResetProfileDialog}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] border border-[var(--danger)]/45 bg-[var(--danger-soft)] text-[var(--danger)] text-xs font-semibold hover:bg-[var(--danger)] hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Reset App Profile</span>
                  </button>
                </div>
              </section>
            )}

            {activeBranch === 'updates' && (
              <section
                aria-label="App Updates"
                className="glass-card p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2">
                    <ArrowUpCircle className="w-4 h-4 text-[var(--accent)]" />
                    <h2 className="font-display text-lg font-bold">App Updates</h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">Current Version</div>
                    <div className="text-xs font-mono-tech text-[var(--text-secondary)]">
                      v{health?.appVersion ?? updater.currentVersion}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void updater.checkForUpdates(false)}
                    disabled={
                      updater.status === 'checking' ||
                      updater.status === 'downloading' ||
                      updater.status === 'installing'
                    }
                    className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 text-[var(--accent)] ${
                        updater.status === 'checking' ? 'animate-spin' : ''
                      }`}
                    />
                    <span>{updater.status === 'checking' ? 'Checking...' : 'Check for Updates'}</span>
                  </button>
                </div>

                <SettingsReleaseNotesSection
                  installedVersion={health?.appVersion ?? updater.currentVersion}
                />

                <label className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Auto-update when opening Spot</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Off by default. When enabled, checks during launch and immediately downloads
                      and installs new updates before entering Spot.
                    </div>
                  </div>
                  <JellyToggle
                    ariaLabel="Check for updates on launch"
                    checked={settings.autoCheckUpdates}
                    onChange={(checked) => void updateSettings({ autoCheckUpdates: checked })}
                  />
                </label>

                {updater.status === 'upToDate' && (
                  <div className="flex items-center gap-2 p-3 rounded-[var(--radius-md)] border border-[var(--accent)]/35 bg-[var(--accent-soft)] text-xs">
                    <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <span>
                      You are on the latest version (v{health?.appVersion ?? updater.currentVersion}).
                    </span>
                  </div>
                )}

                {(updater.status === 'available' ||
                  updater.status === 'downloading' ||
                  updater.status === 'ready' ||
                  updater.status === 'installing') && (
                  <div className="p-4 rounded-[var(--radius-md)] border border-[var(--accent)]/40 bg-[var(--accent-soft)]/70 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <ArrowUpCircle className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        <span>
                          {updater.status === 'ready'
                            ? `Update v${updater.newVersion} Ready to Install`
                            : `New Update Available: v${updater.newVersion}`}
                        </span>
                      </div>
                      {updater.releaseDate && (
                        <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                          {new Date(updater.releaseDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    {updater.releaseNotes && (
                      <div className="max-h-64 overflow-y-auto p-3.5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/85">
                        <ReleaseNotesBody markdown={updater.releaseNotes} />
                      </div>
                    )}

                    {updater.status === 'downloading' && (
                      <div className="flex items-center gap-3">
                        <CircularDownloadRing
                          progress={updater.downloadProgress}
                          size={44}
                          strokeWidth={3.5}
                          indeterminate={updater.downloadProgress < 2}
                          ariaLabel="App update download progress"
                        />
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {updater.totalBytes > 0
                            ? `Downloading (${formatUpdateBytes(updater.downloadedBytes)} / ${formatUpdateBytes(updater.totalBytes)})...`
                            : 'Downloading update...'}
                        </div>
                      </div>
                    )}

                    {updater.status === 'installing' && (
                      <div className="flex items-center gap-2 text-xs text-[var(--accent)]">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>Installing update and restarting Spot...</span>
                      </div>
                    )}

                    {updater.status === 'available' && (
                      <button
                        type="button"
                        onClick={() => void updater.downloadUpdate()}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download v{updater.newVersion}</span>
                      </button>
                    )}

                    {updater.status === 'ready' && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          Installs safely without touching your music library or PlayCards.
                        </span>
                        <button
                          type="button"
                          onClick={() => void updater.installAndRestart()}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Restart to Update</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {updater.status === 'error' && updater.errorMessage && (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)] text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span className="truncate">{updater.errorMessage}</span>
                    </div>
                    <button
                      type="button"
                      onClick={updater.resetStatus}
                      className="text-[11px] underline shrink-0 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </section>
            )}

            {activeBranch === 'diagnostics' && (
              <section className="glass-card p-5 sm:p-6 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 pb-1">
                  <Info className="w-4 h-4 text-[var(--accent)]" />
                  <h2 className="font-display text-lg font-bold">App Info</h2>
                </div>
                {health ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">App Version</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech">v{health.appVersion}</span>
                        <button
                          type="button"
                          onClick={() =>
                            useReleaseNotesStore
                              .getState()
                              .openForVersion(health.appVersion, 'browse')
                          }
                          aria-label={`Open release notes for Spot v${health.appVersion}`}
                          className="glass-btn px-2.5 py-0.5 rounded-[var(--radius-pill)] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <History className="w-3 h-3 text-[var(--accent)]" />
                          <span>Release Notes</span>
                        </button>
                      </div>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Library Version</span>
                      <span className="font-mono-tech">v{health.schemaVersion}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Privacy</span>
                      <span className="font-mono-tech">
                        {health.offlineMode ? 'Runs offline on your PC' : 'Online'}
                      </span>
                    </div>
                    {transcriberStatus?.gpuName && (
                      <div className="flex justify-between gap-4">
                        <span className="text-[var(--text-secondary)] shrink-0">
                          Graphics Card
                        </span>
                        <span className="font-mono-tech truncate">
                          {transcriberStatus.gpuName}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)] shrink-0">App Data</span>
                      <span className="font-mono-tech truncate">{health.dataDir}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)] shrink-0">Database</span>
                      <span className="font-mono-tech truncate">{health.dbDir}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)] shrink-0">Artwork Cache</span>
                      <span className="font-mono-tech truncate">{health.artworkDir}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)] shrink-0">Waveforms Cache</span>
                      <span className="font-mono-tech truncate">
                        {health.waveformsDir ?? `${health.cacheDir}/waveforms`}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)] shrink-0">Cache</span>
                      <span className="font-mono-tech truncate">{health.cacheDir}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-[var(--text-secondary)] shrink-0">Lyrics Models</span>
                      <span className="font-mono-tech truncate">{health.modelsDir}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-[var(--text-secondary)]">
                    App details appear automatically in the desktop app.
                  </p>
                )}
              </section>
            )}
          </motion.div>
      </div>

      <dialog
        ref={resetDialogRef}
        className="spot-confirm-dialog"
        aria-labelledby="spot-reset-profile-title"
        aria-describedby="spot-reset-profile-desc"
        onCancel={(e) => {
          if (isResettingProfile) {
            e.preventDefault();
          }
        }}
        onClose={(e) => {
          const dialog = e.currentTarget;
          const returnValue = dialog.returnValue;
          dialog.returnValue = '';
          if (returnValue !== 'confirm') {
            setResetProfileError(null);
          }
        }}
      >
        <div className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--danger-soft)] border border-[var(--danger)]/35 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-[var(--danger)]" />
            </div>
            <div className="space-y-1.5 min-w-0">
              <h3
                id="spot-reset-profile-title"
                className="font-display text-lg font-bold text-[var(--text-primary)]"
              >
                Reset Spot App Profile?
              </h3>
              <p
                id="spot-reset-profile-desc"
                className="text-xs text-[var(--text-secondary)] leading-relaxed"
              >
                This permanently clears Spot&apos;s local databases, PlayCards, favorites, playback
                history, artwork &amp; waveform caches, downloaded Whisper models, and preferences,
                then returns you to First Launch Onboarding. Your actual music files on disk will{' '}
                <strong>not</strong> be deleted.
              </p>
            </div>
          </div>

          {resetProfileError && (
            <div
              role="alert"
              className="rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
            >
              {resetProfileError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              ref={cancelResetBtnRef}
              type="button"
              autoFocus
              disabled={isResettingProfile}
              onClick={() => closeResetProfileDialog('cancel')}
              className="glass-btn px-4 py-2 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isResettingProfile}
              onClick={() => void handleConfirmProfileReset()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--danger)] text-white text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isResettingProfile ? 'Resetting Profile...' : 'Yes, Reset App Profile'}</span>
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
