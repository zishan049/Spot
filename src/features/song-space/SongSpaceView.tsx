import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  FolderPlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { LatticeLoader } from '../../components/ui/LatticeLoader';
import { CountUp } from '../../components/ui/CountUp';
import { CallChip } from '../../components/ui/CallChip';

export const SongSpaceView: React.FC = () => {
  const {
    sources,
    isScanning,
    scanProgress,
    lastScanSummary,
    error,
    pickAndAddFolders,
    rescanAll,
    rescanSource,
    cancelScan,
    removeSource,
    clearError,
  } = useLibraryStore();

  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold">Song Space</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage the music folders Spot scans. Your files stay in place and are never moved or
            deleted.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isScanning ? (
            <button
              type="button"
              onClick={() => void cancelScan()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] border border-[var(--danger)]/50 bg-[var(--danger-soft)] text-sm font-medium cursor-pointer"
            >
              <XCircle className="w-4 h-4 text-[var(--danger)]" />
              <span>Cancel Scan</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={sources.length === 0}
              onClick={() => void rescanAll()}
              className="glass-btn inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] text-sm font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Rescan All</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void pickAndAddFolders()}
            disabled={isScanning}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.97]"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Add Folder</span>
          </button>
        </div>
      </div>

      {error && <ErrorBanner error={error} onDismiss={clearError} />}

      {/* Active Scan Banner */}
      {isScanning && (
        <section className="glass-card border-[var(--accent)]/40 bg-[var(--accent-soft)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            <CallChip
              icon="file"
              name="scan"
              argument={scanProgress?.currentFile ? scanProgress.currentFile.split(/[\\/]/).pop() : 'indexing folders'}
              status="running"
              size={30}
            />
            <span className="flex items-center gap-2">
              <LatticeLoader
                size="sm"
                label={
                  scanProgress?.inBackground || scanProgress?.status === 'background'
                    ? 'Background Indexing'
                    : 'Scanning Song Space'
                }
              />
              {scanProgress && (
                <span className="font-mono-tech text-xs">
                  {scanProgress.inBackground || scanProgress.status === 'background'
                    ? `Background: ${scanProgress.processed} / ${scanProgress.total}`
                    : `${scanProgress.processed} / ${scanProgress.total}`}
                </span>
              )}
            </span>
          </div>
          {scanProgress && scanProgress.total > 0 && (
            <div className="h-1.5 w-full rounded-full bg-[var(--bg-base)] overflow-hidden">
              <div
                className="h-full bg-[var(--accent)] transition-[width] duration-150"
                style={{
                  width: `${Math.min(100, (scanProgress.processed / scanProgress.total) * 100)}%`,
                }}
              />
            </div>
          )}
          {scanProgress?.currentFile && (
            <p className="text-xs font-mono-tech text-[var(--text-secondary)] truncate">
              {scanProgress.currentFile}
            </p>
          )}
        </section>
      )}

      {/* Last Scan Summary */}
      {!isScanning && lastScanSummary && (
        <section className="glass-card rounded-[var(--radius-md)] px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent)]" />
            <span>
              {lastScanSummary.cancelled ? 'Scan cancelled:' : 'Last scan complete:'}{' '}
              <strong>{lastScanSummary.added}</strong> added,{' '}
              <strong>{lastScanSummary.updated}</strong> updated,{' '}
              <strong>{lastScanSummary.skippedUnchanged}</strong> unchanged,{' '}
              <strong>{lastScanSummary.markedMissing}</strong> missing.
            </span>
          </div>
          <span className="font-mono-tech text-[var(--text-muted)]">
            {lastScanSummary.totalDiscovered} files checked
          </span>
        </section>
      )}

      {/* Source List */}
      {sources.length === 0 ? (
        <section className="glass-card border-dashed p-10 text-center space-y-3">
          <FolderOpen className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
          <h3 className="font-display text-lg font-bold">No music folders added yet</h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Select a folder containing your local MP3, FLAC, WAV, M4A (AAC/ALAC), or OGG Vorbis
            files. Spot never alters your original folders during scanning.
          </p>
          <button
            type="button"
            onClick={() => void pickAndAddFolders()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Select Music Folder</span>
          </button>
        </section>
      ) : (
        <div className="space-y-3">
          {sources.map((src) => {
            const isUnavailable = src.status === 'unavailable' || src.status === 'permission_denied';
            const confirming = confirmRemoveId === src.id;

            return (
              <div
                key={src.id}
                className="glass-card p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{src.label}</span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-[var(--radius-pill)] font-medium border ${
                          isUnavailable
                            ? 'border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {src.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs font-mono-tech text-[var(--text-secondary)] break-all">
                      {src.path}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      <CountUp to={src.trackCount} /> indexed tracks
                      {src.lastScanned ? ` • Last scanned ${src.lastScanned}` : ' • Not yet scanned'}
                    </p>
                    {src.lastError && (
                      <p className="text-xs text-[var(--warning)] flex items-center gap-1.5 pt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{src.lastError}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={() => void rescanSource(src.id)}
                      className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] text-xs font-medium hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
                    >
                      Rescan
                    </button>
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={() => setConfirmRemoveId(confirming ? null : src.id)}
                      className="p-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--danger)] hover:border-[var(--danger)]/40 cursor-pointer"
                      title="Remove folder from Spot index"
                      aria-label={`Remove ${src.label} from Spot`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {confirming && (
                  <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      <span>
                        Remove <strong>{src.label}</strong> from Spot&apos;s index? Your physical
                        music files on disk will <strong>not</strong> be deleted.
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmRemoveId(null);
                          void removeSource(src.id);
                        }}
                        className="px-2.5 py-1 rounded-[var(--radius-sm)] bg-[var(--danger)] text-white font-semibold cursor-pointer"
                      >
                        Remove from Spot
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
