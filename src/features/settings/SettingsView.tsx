import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  Keyboard,
  Settings,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  backupCommands,
  isTauriRuntime,
  libraryCommands,
} from '../../services/ipc';
import { useAppStore } from '../../stores/useAppStore';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { usePlayCardsStore } from '../../stores/usePlayCardsStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { toSpotError, type NavLayout, type SpotError } from '../../types';
import { RubberSegment } from '../../components/ui/RubberSegment';
import { JellyToggle } from '../../components/ui/JellyRadio';
import { SpotLogo } from '../../components/ui/SpotLogo';
import { FuseButton } from '../../components/ui/FuseButton';

export const SettingsView: React.FC = () => {
  const { settings, setTheme, setDensity, setNavLayout, updateSettings } = useSettingsStore();
  const { health } = useAppStore();
  const { devices } = usePlaybackStore();

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<SpotError | null>(null);

  const handleExportBackup = async () => {
    if (!isTauriRuntime()) return;
    setError(null);
    setNotice(null);
    try {
      const bundle = await backupCommands.exportBackup();
      if (bundle) {
        setNotice(
          `Metadata backup exported (${bundle.note})`
        );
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
        await useSettingsStore.getState().loadSettings();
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

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      {error && <ErrorBanner error={error} onDismiss={() => setError(null)} />}

      {notice && (
        <div className="rounded-[var(--radius-md)] border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-3 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Appearance & Navigation */}
      <section className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[var(--accent)]" />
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
            <div className="text-sm font-medium">Navigation layout</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Choose between the resizable left Sidebar or floating Top Navbar pill.
            </div>
          </div>
          <RubberSegment<NavLayout>
            ariaLabel="Navigation layout"
            size="sm"
            value={settings.navLayout}
            onChange={(layout) => void setNavLayout(layout)}
            options={[
              { value: 'sidebar', label: 'Sidebar' },
              { value: 'topbar', label: 'Floating Navbar' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div>
            <div className="text-sm font-medium">Density</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Adjust row spacing without changing library data.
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
            <div className="text-sm font-medium">Artwork ambience</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Subtle background tint from active track artwork in Spot Music Full Player.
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
            <div className="text-sm font-medium">Reduced motion</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Disable decorative transitions across Spot.
            </div>
          </div>
          <JellyToggle
            ariaLabel="Reduced motion"
            checked={settings.reducedMotion}
            onChange={(checked) => void updateSettings({ reducedMotion: checked })}
          />
        </label>
      </section>

      {/* Library & Playback */}
      <section className="glass-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-[var(--accent)]" />
          <h2 className="font-display text-lg font-bold">Library, Watcher &amp; Playback</h2>
        </div>

        <label className="flex items-center justify-between cursor-pointer">
          <div>
            <div className="text-sm font-medium">Monitor Song Space folders</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Automatically reconcile added or removed tracks in the background.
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
            <div className="text-sm font-medium">Restore last queue &amp; position on launch</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Loads your previous track paused and ready to resume.
            </div>
          </div>
          <JellyToggle
            ariaLabel="Restore last queue and position on launch"
            checked={settings.resumePlaybackOnLaunch}
            onChange={(checked) => void updateSettings({ resumePlaybackOnLaunch: checked })}
          />
        </label>

        {devices.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              Detected Audio Output Devices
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

      {/* Backup & Restore */}
      <section className="glass-card p-5 space-y-4">
        <h2 className="font-display text-lg font-bold">Backup, Restore &amp; Cache</h2>
        <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)] flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
          <span>
            Metadata backups export your Spot index, PlayCards, favorites, history, and settings.
            They do <strong>not</strong> include or copy your physical audio files.
          </span>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold cursor-pointer transition-transform active:scale-[0.97]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Metadata Backup</span>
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
        </div>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="glass-card p-5 space-y-3 text-xs">
        <div className="flex items-center gap-2">
          <Keyboard className="w-4 h-4 text-[var(--accent)]" />
          <h2 className="font-display text-base font-bold">Keyboard Shortcuts</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            ['Space', 'Play / Pause'],
            ['↑ / ↓', 'Show / Hide MiniPlayer'],
            ['Ctrl+K', 'Focus Search'],
            ['M', 'Mute / Unmute'],
            ['Alt+1 / 3 / 4 / 5', 'Home / Library / PlayCards / Queue'],
            ['Esc', 'Close Full Player or Context Menu'],
            ['Media Keys', 'Play/Pause, Next, Previous'],
          ].map(([key, desc]) => (
            <div key={key} className="flex items-center justify-between py-1">
              <span className="text-[var(--text-secondary)]">{desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-default)] font-mono-tech">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {health && (
        <section className="glass-card p-5 space-y-2 text-xs">
          <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
            Diagnostics &amp; Offline Status
          </h3>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Version</span>
            <span className="font-mono-tech">{health.appVersion}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">SQLite Schema Version</span>
            <span className="font-mono-tech">v{health.schemaVersion}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Offline Mode</span>
            <span className="font-mono-tech">
              {health.offlineMode ? 'Local-first (no network required)' : 'Online'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--text-secondary)] shrink-0">Data Folder</span>
            <span className="font-mono-tech truncate">{health.dataDir}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--text-secondary)] shrink-0">Database Folder</span>
            <span className="font-mono-tech truncate">{health.dbDir}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--text-secondary)] shrink-0">Cache Folder</span>
            <span className="font-mono-tech truncate">{health.cacheDir}</span>
          </div>
        </section>
      )}
    </div>
  );
};
