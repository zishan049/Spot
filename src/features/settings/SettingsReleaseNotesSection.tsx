import React, { useEffect, useMemo } from 'react';
import { History, RefreshCw } from 'lucide-react';
import { normalizeVersionInput } from '../../data/bundledReleaseNotes';
import { findReleaseByVersion, useReleaseNotesStore } from '../../stores/useReleaseNotesStore';
import { useUpdaterStore } from '../../stores/useUpdaterStore';
import { ReleaseNotesBody } from '../../components/feedback/ReleaseNotesBody';
import { GlideSelect, type GlideSelectOption } from '../../components/ui/GlideSelect';

interface SettingsReleaseNotesSectionProps {
  installedVersion: string;
}

export const SettingsReleaseNotesSection: React.FC<SettingsReleaseNotesSectionProps> = ({
  installedVersion,
}) => {
  const {
    releases,
    selectedVersion,
    hasSyncedCatalog,
    isRefreshing,
    isOfflineFallback,
    selectVersion,
    loadReleases,
    openForVersion,
  } = useReleaseNotesStore();

  const pendingUpdateVersion = useUpdaterStore((s) => s.newVersion);

  useEffect(() => {
    if (!hasSyncedCatalog) {
      void loadReleases(false);
    }
  }, [hasSyncedCatalog, loadReleases]);

  const normalizedInstalled = normalizeVersionInput(installedVersion);
  const normalizedPending = pendingUpdateVersion
    ? normalizeVersionInput(pendingUpdateVersion)
    : null;

  const activeRelease = useMemo(
    () => findReleaseByVersion(releases, selectedVersion) ?? releases[0] ?? null,
    [releases, selectedVersion]
  );

  const versionOptions: GlideSelectOption<string>[] = useMemo(
    () =>
      releases.map((item) => {
        const norm = normalizeVersionInput(item.version);
        const isCurrent = norm.toLowerCase() === normalizedInstalled.toLowerCase();
        const isPending =
          normalizedPending !== null &&
          norm.toLowerCase() === normalizedPending.toLowerCase();
        const dateHint = item.publishedAt
          ? new Date(item.publishedAt).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })
          : undefined;
        const hint = isCurrent ? 'Current' : isPending ? 'Update Ready' : dateHint;
        return {
          value: item.version,
          label: item.tag,
          hint,
        };
      }),
    [releases, normalizedInstalled, normalizedPending]
  );

  const activeVersion = activeRelease?.version ?? selectedVersion;

  return (
    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-medium">Release Notes</div>
          <div className="text-xs text-[var(--text-secondary)]">
            Inspect changes for the current build or switch to any specific Spot version.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GlideSelect
            size="sm"
            align="right"
            searchable
            searchPlaceholder="Filter version (e.g. 0.1.3)..."
            ariaLabel="Release notes version"
            options={versionOptions}
            value={activeVersion}
            onChange={(ver) => selectVersion(ver)}
          />

          <button
            type="button"
            onClick={() => openForVersion(activeVersion, 'browse')}
            className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--radius-pill)] text-xs font-semibold cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Open Viewer</span>
          </button>

          <button
            type="button"
            onClick={() => void loadReleases(true)}
            disabled={isRefreshing}
            aria-label="Sync release notes from GitHub"
            title="Sync release notes from GitHub"
            className="glass-btn w-8 h-8 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[var(--text-secondary)] ${
                isRefreshing ? 'animate-spin' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {activeRelease && (
        <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {activeRelease.title || `Spot ${activeRelease.tag}`}
              </span>
              <span className="px-2 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {activeRelease.tag}
              </span>
              {isOfflineFallback && (
                <span className="text-[10px] font-mono-tech text-[var(--text-muted)]">
                  Offline archive
                </span>
              )}
            </div>

            {activeRelease.publishedAt && (
              <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                {new Date(activeRelease.publishedAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            )}
          </div>

          <div className="max-h-52 overflow-y-auto pr-1">
            <ReleaseNotesBody markdown={activeRelease.body} />
          </div>
        </div>
      )}
    </div>
  );
};
