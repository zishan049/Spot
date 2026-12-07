import React, { useState } from 'react';
import { CheckCircle2, FolderOpen, FolderPlus, Mic, ShieldCheck, User } from 'lucide-react';
import { motion } from 'motion/react';
import { useLibraryStore } from '../../stores/useLibraryStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUpdaterStore } from '../../stores/useUpdaterStore';
import { normalizeVersionInput } from '../../data/bundledReleaseNotes';
import { ErrorBanner } from '../../components/feedback/ErrorBanner';
import { JellyToggle } from '../../components/ui/JellyRadio';
import { SpotLogo } from '../../components/ui/SpotLogo';
import { LatticeLoader } from '../../components/ui/LatticeLoader';

export const FirstLaunchWizard: React.FC = () => {
  const { settings, updateSettings } = useSettingsStore();
  const {
    sources,
    isScanning,
    scanProgress,
    lastScanSummary,
    error,
    pickAndAddFolders,
    clearError,
  } = useLibraryStore();

  const [step, setStep] = useState<'welcome' | 'profile' | 'song-space'>('welcome');
  const [nameInput, setNameInput] = useState(settings.profileName ?? '');
  const [autoTranscribeOptIn, setAutoTranscribeOptIn] = useState(settings.autoTranscribeLyrics);

  if (settings.onboardingCompleted) return null;

  const finishOnboarding = async () => {
    const runningVersion = normalizeVersionInput(useUpdaterStore.getState().currentVersion) || '0.1.5';
    await updateSettings({
      profileName: nameInput.trim() || null,
      autoTranscribeLyrics: autoTranscribeOptIn,
      onboardingCompleted: true,
      lastSeenVersion: runningVersion,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Spot First Launch Setup"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="w-full max-w-xl glass-panel rounded-[24px] text-[var(--text-primary)] p-7 space-y-6"
      >
        {/* Progress Dots */}
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <span className="font-mono-tech uppercase tracking-wider flex items-center gap-2">
            <SpotLogo size={18} animateOnHover={false} />
            <span>Spot Setup</span>
          </span>
          <div className="flex items-center gap-1.5">
            {(['welcome', 'profile', 'song-space'] as const).map((s) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  step === s ? 'w-6 bg-[var(--accent)]' : 'w-2 bg-[var(--border-strong)]'
                }`}
              />
            ))}
          </div>
        </div>

        {error && <ErrorBanner error={error} onDismiss={clearError} />}

        {step === 'welcome' && (
          <div className="space-y-4">
            <SpotLogo size={48} />
            <h2 className="font-display text-3xl font-bold tracking-tight">
              Your music. Your device. Nothing else.
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Spot is an offline-first desktop music player and library manager. No account, no
              cloud sync, and no subscription required.
            </p>
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 text-xs text-[var(--text-secondary)] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
              <span>
                Spot finds your music right where it is and never moves, renames, or deletes your
                song files.
              </span>
            </div>
            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={() => void finishOnboarding()}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Skip setup
              </button>
              <button
                type="button"
                onClick={() => setStep('profile')}
                className="px-5 py-2.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
              >
                Get started
              </button>
            </div>
          </div>
        )}

        {step === 'profile' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[var(--accent)]">
              <User className="w-5 h-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Local Personalization
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold">Choose a local profile name</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Stored only on this device for your Home greeting. You can skip or change it anytime.
            </p>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Your name (optional)"
              aria-label="Local profile name"
              className="w-full px-3.5 py-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-base)] text-sm text-[var(--text-primary)]"
            />
            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setStep('welcome')}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Back
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNameInput('');
                    setStep('song-space');
                  }}
                  className="px-4 py-2 rounded-[var(--radius-pill)] border border-[var(--border-default)] text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => setStep('song-space')}
                  className="px-5 py-2 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 'song-space' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[var(--accent)]">
              <FolderOpen className="w-5 h-5" />
              <span className="text-xs font-semibold uppercase tracking-wider">Song Space</span>
            </div>
            <h2 className="font-display text-2xl font-bold">Select your music folders</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Choose one or more folders on your PC. Spot reads song info and cover art without
              copying or moving files.
            </p>

            <button
              type="button"
              onClick={() => void pickAndAddFolders()}
              disabled={isScanning}
              className="w-full py-3.5 px-4 rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
            >
              <FolderPlus className="w-4 h-4 text-[var(--accent)]" />
              <span>Add Music Folder</span>
            </button>

            {sources.length > 0 && (
              <ul className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                {sources.map((src) => (
                  <li
                    key={src.id}
                    className="px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--bg-base)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                  >
                    <span className="font-mono-tech truncate">{src.path}</span>
                    <span className="text-[var(--text-secondary)] shrink-0">
                      {src.trackCount} tracks
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {isScanning && (
              <div className="rounded-[var(--radius-md)] bg-[var(--bg-elevated)] p-3 text-xs space-y-1.5">
                <div className="flex items-center gap-2.5 font-medium">
                  <LatticeLoader size="sm" label="Scanning folders" />
                  <span>
                    Scanning{' '}
                    {scanProgress
                      ? `${scanProgress.processed} / ${scanProgress.total}`
                      : 'folders...'}
                  </span>
                </div>
                {scanProgress?.currentFile && (
                  <p className="text-[var(--text-secondary)] truncate font-mono-tech">
                    {scanProgress.currentFile}
                  </p>
                )}
              </div>
            )}

            {!isScanning && lastScanSummary && (
              <div className="rounded-[var(--radius-md)] bg-[var(--accent-soft)] p-3 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span>
                  Added {lastScanSummary.added} new songs ({lastScanSummary.totalDiscovered} found).
                </span>
              </div>
            )}

            <label className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5 flex items-center justify-between gap-3 cursor-pointer">
              <div className="flex items-start gap-2.5 min-w-0">
                <Mic className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Auto Lyrics (local transcription models)
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] leading-snug">
                    Opt in to automatically download offline Whisper models and generate synced
                    lyrics. When off, Spot won&apos;t download models automatically.
                  </div>
                </div>
              </div>
              <JellyToggle
                ariaLabel="Opt in to local transcription models"
                checked={autoTranscribeOptIn}
                onChange={setAutoTranscribeOptIn}
              />
            </label>

            <div className="pt-2 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setStep('profile')}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => void finishOnboarding()}
                className="px-5 py-2.5 rounded-[var(--radius-pill)] bg-[var(--accent)] text-[var(--accent-foreground)] spot-cta-primary text-sm font-semibold hover:bg-[var(--accent-hover)] cursor-pointer transition-transform active:scale-[0.97]"
              >
                {sources.length > 0 ? 'Enter Spot' : 'Continue with empty library'}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
