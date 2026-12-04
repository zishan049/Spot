import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import {
  AppLoadingScreen,
  BOOT_UPDATE_SKIP_DELAY_MS,
} from './AppLoadingScreen';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUpdaterStore } from '../../stores/useUpdaterStore';

const mockCheck = vi.fn();
const mockRelaunch = vi.fn();

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: () => mockCheck(),
}));

vi.mock('@tauri-apps/plugin-process', () => ({
  relaunch: () => mockRelaunch(),
}));

function resetUpdaterStore() {
  useUpdaterStore.setState({
    status: 'idle',
    currentVersion: '0.1.4',
    newVersion: null,
    releaseDate: null,
    releaseNotes: null,
    downloadProgress: 0,
    downloadedBytes: 0,
    totalBytes: 0,
    errorMessage: null,
    bannerDismissed: false,
    lastCheckedAt: null,
    isReleaseNotesOpen: false,
    isBootAutoUpdateActive: false,
    bootUpdateDismissed: false,
  });
}

describe('AppLoadingScreen boot auto-update progress & orchestration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState((s) => ({
      ...s,
      loaded: true,
      settings: {
        ...s.settings,
        theme: 'music',
        reducedMotion: false,
      },
    }));
    resetUpdaterStore();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  });

  it('does not mount update panel during normal boot when no update is active', () => {
    render(<AppLoadingScreen />);
    expect(screen.queryByTestId('splash-update-panel')).not.toBeInTheDocument();
  });

  it('renders indeterminate native <progress> before byte progress starts', () => {
    useUpdaterStore.setState({
      isBootAutoUpdateActive: true,
      status: 'available',
      newVersion: '0.2.0',
    });

    render(<AppLoadingScreen />);
    const panel = screen.getByTestId('splash-update-panel');
    expect(panel).toHaveTextContent('Preparing Spot v0.2.0...');

    const bar = screen.getByRole('progressbar', {
      name: 'Spot application update progress',
    });
    expect(bar).not.toHaveAttribute('value');
  });

  it('renders determinate native <progress> while downloading and installing', () => {
    useUpdaterStore.setState({
      isBootAutoUpdateActive: true,
      status: 'downloading',
      newVersion: '0.2.0',
      downloadProgress: 64,
      downloadedBytes: 6_400_000,
      totalBytes: 10_000_000,
    });

    const { rerender } = render(<AppLoadingScreen />);
    const bar = screen.getByRole('progressbar', {
      name: 'Spot application update progress',
    }) as HTMLProgressElement;
    expect(bar).toHaveAttribute('value', '64');
    expect(bar).toHaveAttribute('max', '100');
    expect(screen.getByText('Downloading Spot v0.2.0...')).toBeInTheDocument();
    expect(screen.getByText('64%')).toBeInTheDocument();

    useUpdaterStore.setState({ status: 'installing', downloadProgress: 100 });
    rerender(<AppLoadingScreen />);
    expect(screen.getByText('Installing Spot v0.2.0...')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(
      screen.getByText('Restarting Spot with your library intact...')
    ).toBeInTheDocument();
  });

  it('provides Skip fallback after slow download delay and immediately on error', () => {
    vi.useFakeTimers();
    useUpdaterStore.setState({
      isBootAutoUpdateActive: true,
      status: 'downloading',
      newVersion: '0.2.0',
      downloadProgress: 15,
      totalBytes: 10_000_000,
    });

    const { rerender } = render(<AppLoadingScreen />);
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(BOOT_UPDATE_SKIP_DELAY_MS + 50);
    });
    const skipBtn = screen.getByRole('button', { name: 'Skip' });
    fireEvent.click(skipBtn);
    expect(useUpdaterStore.getState().bootUpdateDismissed).toBe(true);
    expect(screen.queryByTestId('splash-update-panel')).not.toBeInTheDocument();

    // Error state shows Retry and Skip & Continue immediately
    useUpdaterStore.setState({
      isBootAutoUpdateActive: true,
      bootUpdateDismissed: false,
      status: 'error',
      errorMessage: 'Connection reset during update download.',
    });
    rerender(<AppLoadingScreen />);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    const skipErrBtn = screen.getByRole('button', { name: 'Skip & Continue' });
    fireEvent.click(skipErrBtn);
    expect(useUpdaterStore.getState().bootUpdateDismissed).toBe(true);
  });

  it('auto-downloads and installs when check() finds an update during boot', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    const mockDownload = vi.fn(async (onEvent: (evt: unknown) => void) => {
      onEvent({ event: 'Started', data: { contentLength: 1000 } });
      onEvent({ event: 'Progress', data: { chunkLength: 1000 } });
      onEvent({ event: 'Finished' });
    });
    const mockInstall = vi.fn().mockResolvedValue(undefined);
    const mockClose = vi.fn().mockResolvedValue(undefined);

    mockCheck.mockResolvedValueOnce({
      version: '0.2.5',
      date: '2026-12-01T00:00:00Z',
      body: '- Improvements',
      download: mockDownload,
      install: mockInstall,
      close: mockClose,
    });

    await useUpdaterStore.getState().runBootAutoUpdate(() => true);

    expect(mockDownload).toHaveBeenCalledTimes(1);
    expect(mockInstall).toHaveBeenCalledWith({ restartAfterInstall: true });
    expect(useUpdaterStore.getState().isBootAutoUpdateActive).toBe(true);
    expect(useUpdaterStore.getState().status).toBe('installing');
  });

  it('does not block splash when offline or when splash already dismissed before check finishes', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    mockCheck.mockRejectedValueOnce(new Error('offline'));

    await useUpdaterStore.getState().runBootAutoUpdate(() => true);
    expect(useUpdaterStore.getState().isBootAutoUpdateActive).toBe(false);
    expect(useUpdaterStore.getState().status).toBe('idle');

    const mockDownload = vi.fn();
    mockCheck.mockResolvedValueOnce({
      version: '0.2.5',
      download: mockDownload,
      install: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    });

    await useUpdaterStore.getState().runBootAutoUpdate(() => false);
    expect(mockDownload).not.toHaveBeenCalled();
    expect(useUpdaterStore.getState().isBootAutoUpdateActive).toBe(false);
    expect(useUpdaterStore.getState().status).toBe('available');
  });
});
