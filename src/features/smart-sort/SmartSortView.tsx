import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderOpen,
  History,
  Layers,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  appCommands,
  isTauriRuntime,
  smartSortCommands,
} from '../../services/ipc';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { GlideSelect } from '../../components/ui/GlideSelect';
import { LatticeLoader } from '../../components/ui/LatticeLoader';
import { CallChip } from '../../components/ui/CallChip';
import { SpotCheckbox } from '../../components/ui/SpotCheckbox';
import {
  toSpotError,
  type ConflictResolution,
  type SmartSortOperationSummary,
  type SmartSortPlan,
  type SpotError,
} from '../../types';

export const SmartSortView: React.FC = () => {
  const { sources, loadAll } = useLibraryStore();
  const savedTargetRoot = useSettingsStore((s) => s.settings.smartSortTargetRoot);
  const savedSourceFilterId = useSettingsStore((s) => s.settings.smartSortSourceFilterId);
  const scheduleUpdateSettings = useSettingsStore((s) => s.scheduleUpdateSettings);

  const [targetRoot, setTargetRoot] = useState(savedTargetRoot);
  const [sourceFilterId, setSourceFilterId] = useState(savedSourceFilterId);
  const [plan, setPlan] = useState<SmartSortPlan | null>(null);
  const [history, setHistory] = useState<SmartSortOperationSummary[]>([]);
  const [interrupted, setInterrupted] = useState<SmartSortOperationSummary | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<SmartSortOperationSummary | null>(null);
  const [undoneResult, setUndoneResult] = useState<SmartSortOperationSummary | null>(null);
  const [error, setError] = useState<SpotError | null>(null);

  const loadHistoryAndRecovery = async () => {
    if (!isTauriRuntime()) return;
    try {
      const [h, intr] = await Promise.all([
        smartSortCommands.history(),
        smartSortCommands.getInterrupted(),
      ]);
      setHistory(h);
      setInterrupted(intr);
    } catch {
      // Ignore transient query errors
    }
  };

  useEffect(() => {
    void loadHistoryAndRecovery();
  }, []);

  useEffect(() => {
    if (!targetRoot && savedTargetRoot) setTargetRoot(savedTargetRoot);
  }, [savedTargetRoot, targetRoot]);

  useEffect(() => {
    if (!sourceFilterId && savedSourceFilterId) setSourceFilterId(savedSourceFilterId);
  }, [savedSourceFilterId, sourceFilterId]);

  const pickTargetRoot = async () => {
    if (!isTauriRuntime()) return;
    try {
      const picked = await appCommands.pickMusicFolders();
      if (picked && picked.length > 0) {
        setTargetRoot(picked[0]);
        scheduleUpdateSettings({ smartSortTargetRoot: picked[0] }, 50);
      }
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const handlePlan = async () => {
    if (!targetRoot.trim()) return;
    setError(null);
    setConfirming(false);
    setLastResult(null);
    setUndoneResult(null);
    try {
      const generated = await smartSortCommands.plan(
        targetRoot,
        sourceFilterId || undefined
      );
      setPlan(generated);
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const toggleItem = (idx: number) => {
    if (!plan) return;
    setPlan({
      ...plan,
      items: plan.items.map((item, i) =>
        i === idx ? { ...item, selected: !item.selected } : item
      ),
    });
  };

  const setResolution = (idx: number, resolution: ConflictResolution) => {
    if (!plan) return;
    setPlan({
      ...plan,
      items: plan.items.map((item, i) =>
        i === idx
          ? {
              ...item,
              resolution,
              selected: resolution !== 'skip',
            }
          : item
      ),
    });
  };

  const handleExecute = async () => {
    if (!plan) return;
    setExecuting(true);
    setConfirming(false);
    setUndoneResult(null);
    setError(null);
    try {
      const summary = await smartSortCommands.execute(plan);
      setLastResult(summary);
      setPlan(null);
      await loadAll();
      await loadHistoryAndRecovery();
    } catch (err) {
      setError(toSpotError(err));
    } finally {
      setExecuting(false);
    }
  };

  const handleUndoOperation = async (operationId: string) => {
    setUndoingId(operationId);
    setError(null);
    try {
      const summary = await smartSortCommands.undo(operationId);
      setUndoneResult(summary);
      if (lastResult?.id === operationId) {
        setLastResult(summary);
      }
      await loadAll();
      await loadHistoryAndRecovery();
    } catch (err) {
      setError(toSpotError(err));
    } finally {
      setUndoingId(null);
    }
  };

  const handleRecover = async (action: 'undo' | 'dismiss') => {
    if (!interrupted) return;
    try {
      await smartSortCommands.recover(interrupted.id, action);
      setInterrupted(null);
      await loadAll();
      await loadHistoryAndRecovery();
    } catch (err) {
      setError(toSpotError(err));
    }
  };

  const selectedCount = plan ? plan.items.filter((i) => i.selected).length : 0;

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-[var(--accent)]">
          <Layers className="w-4 h-4" />
          <span className="text-xs font-semibold uppercase tracking-wider">
            Optional File Organization
          </span>
        </div>
        <h2 className="font-display text-2xl font-bold">Smart Sort</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Organizes files into <span className="font-mono-tech">Artist / Album / Track</span>{' '}
          folders only after you preview and confirm every move. Normal scanning never moves files.
        </p>
      </div>

      {error && <ErrorBanner error={error} onDismiss={() => setError(null)} />}

      {interrupted && (
        <section className="rounded-[var(--radius-lg)] border border-[var(--warning)]/50 bg-[var(--warning-soft)] p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--warning)]">
            <AlertTriangle className="w-4 h-4" />
            <span>Interrupted Smart Sort Detected</span>
          </div>
          <p className="text-xs text-[var(--text-primary)]">
            An earlier Smart Sort into <span className="font-mono-tech">{interrupted.targetRoot}</span>{' '}
            was interrupted ({interrupted.completedFiles} of {interrupted.totalFiles} completed).
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleRecover('undo')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo Completed Moves</span>
            </button>
            <button
              type="button"
              onClick={() => void handleRecover('dismiss')}
              className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] text-xs cursor-pointer"
            >
              Keep Current State
            </button>
          </div>
        </section>
      )}

      {/* Step 1: Plan & Validate */}
      <section className="glass-card p-5 space-y-4">
        <h3 className="font-display text-base font-bold">1. Choose Destination & Scope</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Destination Root Folder
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={targetRoot}
                placeholder="Select destination folder..."
                className="flex-1 px-3 py-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-base)] text-xs font-mono-tech"
              />
              <button
                type="button"
                onClick={() => void pickTargetRoot()}
                className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--radius-pill)] text-xs font-medium cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Browse</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Source Scope
            </label>
            <GlideSelect
              ariaLabel="Smart Sort source scope"
              className="w-full"
              value={sourceFilterId}
              onChange={(val) => {
                setSourceFilterId(val);
                scheduleUpdateSettings({ smartSortSourceFilterId: val }, 50);
              }}
              options={[
                { value: '', label: 'All Song Space folders' },
                ...sources.map((s) => ({
                  value: s.id,
                  label: `${s.label} (${s.trackCount} tracks)`,
                })),
              ]}
            />
          </div>
        </div>

        <button
          type="button"
          disabled={!targetRoot || executing}
          onClick={() => void handlePlan()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-xs font-semibold disabled:opacity-40 cursor-pointer transition-transform active:scale-[0.97]"
        >
          {executing && <LatticeLoader size="sm" />}
          <span>Analyze & Preview Changes</span>
        </button>
      </section>

      {lastResult && (
        <section className="glass-card border-[var(--accent)]/40 bg-[var(--accent-soft)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <div>
              {lastResult.status === 'undone' ? (
                <>
                  <strong>Smart Sort undone:</strong> Restored {lastResult.completedFiles} verified
                  files to their original locations. Library index updated.
                </>
              ) : (
                <>
                  <strong>Smart Sort complete:</strong> {lastResult.completedFiles} moved &amp;
                  verified, {lastResult.failedFiles} failed. Library index updated.
                </>
              )}
            </div>
          </div>

          {lastResult.status === 'completed' && lastResult.completedFiles > 0 && (
            <button
              type="button"
              disabled={undoingId !== null}
              onClick={() => void handleUndoOperation(lastResult.id)}
              className="glass-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{undoingId === lastResult.id ? 'Undoing…' : 'Undo Smart Sort'}</span>
            </button>
          )}
        </section>
      )}

      {undoneResult && undoneResult.id !== lastResult?.id && (
        <section className="glass-card border-[var(--accent)]/40 bg-[var(--accent-soft)] p-4 flex items-center gap-3 text-xs">
          <RotateCcw className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>
            <strong>Smart Sort undone:</strong> Moved {undoneResult.completedFiles} verified tracks
            back to their original paths and restored Spot&apos;s index.
          </span>
        </section>
      )}

      {/* Step 2: Preview & Confirm */}
      {plan && (
        <section className="glass-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold">
                2. Preview Plan ({plan.items.length} proposed moves)
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {plan.safeCount} high confidence • {plan.reviewCount} review recommended •{' '}
                {plan.collisionCount} collisions detected
              </p>
            </div>
            <button
              type="button"
              disabled={selectedCount === 0 || executing}
              onClick={() => setConfirming(true)}
              className="px-4 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Organize {selectedCount} Selected
            </button>
          </div>

          {confirming && (
            <div className="rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>
                  Ready to move <strong>{selectedCount}</strong> files and verify each destination
                  before updating the index.
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="px-3 py-1.5 rounded border border-[var(--border-default)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleExecute()}
                  className="px-4 py-1.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold cursor-pointer"
                >
                  Confirm &amp; Execute
                </button>
              </div>
            </div>
          )}

          {executing && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--accent)] font-medium">
              <CallChip
                icon="terminal"
                name="smart-sort"
                argument={`${selectedCount} files`}
                status="running"
                size={30}
              />
              <LatticeLoader size="sm" label="Moving and verifying files" />
              <span>Moving and verifying files...</span>
            </div>
          )}

          {plan.items.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-4">
              All tracks are already organized at their target paths.
            </p>
          ) : (
            <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-[var(--radius-md)]">
              {plan.items.map((item, idx) => (
                <div key={item.trackId} className="p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <SpotCheckbox
                      checked={item.selected}
                      onChange={() => toggleItem(idx)}
                      ariaLabel={`Include ${item.title}`}
                      label={item.title}
                      className="font-semibold"
                    />
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-[var(--radius-pill)] text-[10px] font-medium ${
                          item.confidence === 'high_confidence'
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : item.confidence === 'review_recommended'
                              ? 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                              : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                        }`}
                      >
                        {item.confidence.replace('_', ' ')}
                      </span>
                      {item.hasCollision && (
                        <GlideSelect<ConflictResolution>
                          ariaLabel={`Collision handling for ${item.title}`}
                          value={item.resolution}
                          onChange={(val) => setResolution(idx, val)}
                          options={[
                            { value: 'skip', label: 'Skip (safe)' },
                            { value: 'keep_both', label: 'Keep both' },
                            { value: 'replace', label: 'Replace existing' },
                          ]}
                        />
                      )}
                    </div>
                  </div>
                  <div className="font-mono-tech text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-1.5 pl-5">
                    <span className="truncate max-w-md">{item.sourcePath}</span>
                    <ArrowRight className="w-3 h-3 shrink-0" />
                    <span className="truncate max-w-md text-[var(--text-primary)]">
                      {item.destinationPath}
                    </span>
                  </div>
                  {item.warning && (
                    <p className="text-[11px] text-[var(--warning)] pl-5">{item.warning}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* History */}
      {history.length > 0 && (
        <section className="glass-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--text-secondary)]" />
            <h3 className="font-display text-base font-bold">Operation History</h3>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {history.map((op) => {
              const canUndo = op.status === 'completed' && op.completedFiles > 0;
              return (
                <div key={op.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono-tech truncate">{op.targetRoot}</div>
                    <div className="text-[var(--text-secondary)]">
                      {op.completedFiles}/{op.totalFiles} verified • Status:{' '}
                      <span
                        className={
                          op.status === 'undone'
                            ? 'text-[var(--text-muted)] font-medium'
                            : 'text-[var(--accent)] font-medium'
                        }
                      >
                        {op.status}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {canUndo && (
                      <button
                        type="button"
                        disabled={undoingId !== null}
                        onClick={() => void handleUndoOperation(op.id)}
                        className="glass-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer disabled:opacity-45"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{undoingId === op.id ? 'Undoing…' : 'Undo'}</span>
                      </button>
                    )}
                    <span className="font-mono-tech text-[var(--text-muted)] shrink-0">
                      {op.createdAt}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
