pub mod models;
pub mod preprocess;
pub mod runner;
pub mod waveform;

use crate::domain::lyrics::{LyricTrack, TranscriberModelId};
use parking_lot::Mutex;
use runner::ERR_TRANSCRIPTION_CANCELLED;
use std::path::Path;

#[derive(Debug, Clone)]
pub enum TranscribeAudioOutcome {
    Lyrics(LyricTrack),
    NoLyrics,
}

#[allow(clippy::too_many_arguments)]
fn execute_whisper_with_fallbacks<F, C>(
    cli_path: &Path,
    models_dir: &Path,
    model_path: &Path,
    wav_path: &Path,
    out_prefix: &Path,
    language: &str,
    backend: &str,
    use_gpu: bool,
    allow_cpu_fallback: bool,
    active_pid: &Mutex<Option<u32>>,
    is_cancelled: &C,
    progress_range: (u8, u8),
    stage_label: &str,
    on_progress: &mut F,
) -> Result<Option<LyricTrack>, String>
where
    F: FnMut(&str, u8, &str),
    C: Fn() -> bool,
{
    let (p_start, p_end) = progress_range;
    let span = u16::from(p_end.saturating_sub(p_start));
    let mut map_prog = |pct: u8| {
        let mapped = p_start + ((u16::from(pct) * span) / 100) as u8;
        on_progress("transcribing", mapped.min(p_end), stage_label);
    };

    match runner::run_whisper_cli(
        cli_path,
        model_path,
        wav_path,
        out_prefix,
        language,
        use_gpu,
        allow_cpu_fallback,
        active_pid,
        is_cancelled,
        &mut map_prog,
    ) {
        Ok(track) => Ok(track),
        Err(err) if err == ERR_TRANSCRIPTION_CANCELLED => Err(err),
        Err(err) if use_gpu && backend == "cuda" => {
            #[cfg(target_os = "windows")]
            {
                if let Ok(vulkan_cli) = models::install_vulkan_gpu_fallback(models_dir) {
                    on_progress("transcribing", p_start, "Retrying on Vulkan GPU...");
                    let mut vk_prog = |pct: u8| {
                        let mapped = p_start + ((u16::from(pct) * span) / 100) as u8;
                        on_progress("transcribing", mapped.min(p_end), "Transcribing on Vulkan GPU...");
                    };
                    runner::run_whisper_cli(
                        &vulkan_cli,
                        model_path,
                        wav_path,
                        out_prefix,
                        language,
                        true,
                        allow_cpu_fallback,
                        active_pid,
                        is_cancelled,
                        &mut vk_prog,
                    )
                } else if allow_cpu_fallback {
                    if let Ok(cpu_cli) = models::install_cpu_fallback_engine(models_dir) {
                        on_progress("transcribing", p_start, "GPU unavailable, retrying on CPU...");
                        let mut cpu_prog = |pct: u8| {
                            let mapped = p_start + ((u16::from(pct) * span) / 100) as u8;
                            on_progress("transcribing", mapped.min(p_end), "Transcribing on CPU...");
                        };
                        runner::run_whisper_cli(
                            &cpu_cli,
                            model_path,
                            wav_path,
                            out_prefix,
                            language,
                            false,
                            false,
                            active_pid,
                            is_cancelled,
                            &mut cpu_prog,
                        )
                    } else {
                        Err(err)
                    }
                } else {
                    Err(err)
                }
            }
            #[cfg(not(target_os = "windows"))]
            {
                Err(err)
            }
        }
        Err(err) => Err(err),
    }
}

pub fn transcribe_audio_to_lyric_track<F, C>(
    audio_path: &Path,
    models_dir: &Path,
    cache_dir: &Path,
    model_id: TranscriberModelId,
    language: &str,
    gpu_only: bool,
    skip_fast_scan: bool,
    active_pid: &Mutex<Option<u32>>,
    is_cancelled: C,
    mut on_progress: F,
) -> Result<TranscribeAudioOutcome, String>
where
    F: FnMut(&str, u8, &str),
    C: Fn() -> bool,
{
    if is_cancelled() {
        return Err(ERR_TRANSCRIPTION_CANCELLED.to_string());
    }

    let cli_path = models::ensure_whisper_engine(models_dir, gpu_only, |pct, msg| {
        on_progress("downloading_engine", pct, msg);
    })?;

    if is_cancelled() {
        return Err(ERR_TRANSCRIPTION_CANCELLED.to_string());
    }

    let model_path = models::ensure_whisper_model(models_dir, model_id, |pct, msg| {
        on_progress("downloading_model", pct, msg);
    })?;

    let (fast_model_id, fast_model_path) = if skip_fast_scan {
        (model_id, model_path.clone())
    } else if model_id == TranscriberModelId::TinyQ5_1 {
        (TranscriberModelId::TinyQ5_1, model_path.clone())
    } else if models::is_model_installed(models_dir, TranscriberModelId::TinyQ5_1) {
        (
            TranscriberModelId::TinyQ5_1,
            models::whisper_model_path(models_dir, TranscriberModelId::TinyQ5_1),
        )
    } else {
        match models::ensure_whisper_model(
            models_dir,
            TranscriberModelId::TinyQ5_1,
            |pct, _| {
                on_progress(
                    "downloading_model",
                    pct.min(18),
                    "Preparing Fast Light vocal scanner...",
                );
            },
        ) {
            Ok(p) => (TranscriberModelId::TinyQ5_1, p),
            Err(err) => {
                log::warn!(
                    "Could not fetch Fast Light pre-scan model ({}); falling back to active model for fast scan.",
                    err
                );
                (model_id, model_path.clone())
            }
        }
    };

    let _ = models::prune_unused_whisper_models(models_dir, model_id);

    if is_cancelled() {
        return Err(ERR_TRANSCRIPTION_CANCELLED.to_string());
    }

    on_progress("preprocessing", 18, "Preparing song audio...");
    let work_dir = cache_dir.join("transcribe_tmp");
    let _ = std::fs::create_dir_all(&work_dir);
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let wav_path = work_dir.join(format!("spot_tr_{}.wav", stamp));
    let probe_wav_path = work_dir.join(format!("spot_probe_{}.wav", stamp));
    let probe_out_prefix = work_dir.join(format!("spot_probe_{}", stamp));
    let out_prefix = work_dir.join(format!("spot_tr_{}", stamp));

    if let Err(err) = preprocess::prepare_16khz_mono_wav(audio_path, &wav_path) {
        let _ = std::fs::remove_file(&wav_path);
        return Err(err);
    }

    if is_cancelled() {
        let _ = std::fs::remove_file(&wav_path);
        return Err(ERR_TRANSCRIPTION_CANCELLED.to_string());
    }

    let backend = models::installed_engine_backend(models_dir);
    let use_gpu = backend == "cuda" || backend == "vulkan";
    if gpu_only && !use_gpu {
        let _ = std::fs::remove_file(&wav_path);
        return Err("GPU-only transcription is enabled, and no GPU runtime is active.".to_string());
    }

    let allow_cpu_fallback = !gpu_only;

    if !skip_fast_scan {
        on_progress("fast_scanning", 24, "Fast scanning for vocals...");
        let used_probe =
            preprocess::create_fast_scan_probe_wav(&wav_path, &probe_wav_path).unwrap_or(false);
        let scan_input = if used_probe {
            &probe_wav_path
        } else {
            &wav_path
        };

        // Short tracks already using Fast Light only need a single pass
        let single_pass_tiny = !used_probe && fast_model_id == model_id;
        let scan_range = if single_pass_tiny { (28, 96) } else { (26, 48) };
        let fast_res = execute_whisper_with_fallbacks(
            &cli_path,
            models_dir,
            &fast_model_path,
            scan_input,
            &probe_out_prefix,
            language,
            &backend,
            use_gpu,
            allow_cpu_fallback,
            active_pid,
            &is_cancelled,
            scan_range,
            "Fast scanning for vocals...",
            &mut on_progress,
        );
        let _ = std::fs::remove_file(&probe_wav_path);

        let detected = match fast_res {
            Ok(Some(track)) if runner::inspect_vocal_presence(&track) => Some(track),
            Ok(_) => None,
            Err(err) => {
                let _ = std::fs::remove_file(&wav_path);
                return Err(err);
            }
        };

        match detected {
            None => {
                let _ = std::fs::remove_file(&wav_path);
                on_progress("done", 100, "No vocals found — showing waveform.");
                return Ok(TranscribeAudioOutcome::NoLyrics);
            }
            Some(track) if single_pass_tiny => {
                let _ = std::fs::remove_file(&wav_path);
                on_progress("done", 100, "Transcription complete.");
                return Ok(TranscribeAudioOutcome::Lyrics(track));
            }
            Some(_) => {}
        }
    }

    let start_label = if use_gpu {
        "Getting synced lyrics..."
    } else {
        "Listening for lyrics..."
    };
    let full_range = if skip_fast_scan { (25, 98) } else { (50, 98) };
    on_progress("transcribing", full_range.0, start_label);

    let run_res = execute_whisper_with_fallbacks(
        &cli_path,
        models_dir,
        &model_path,
        &wav_path,
        &out_prefix,
        language,
        &backend,
        use_gpu,
        allow_cpu_fallback,
        active_pid,
        &is_cancelled,
        full_range,
        start_label,
        &mut on_progress,
    );
    let _ = std::fs::remove_file(&wav_path);

    match run_res? {
        Some(track) if runner::inspect_vocal_presence(&track) => {
            on_progress("done", 100, "Transcription complete.");
            Ok(TranscribeAudioOutcome::Lyrics(track))
        }
        _ => {
            on_progress("done", 100, "No vocals found — showing waveform.");
            Ok(TranscribeAudioOutcome::NoLyrics)
        }
    }
}

pub fn format_lyric_track_as_lrc(track: &LyricTrack) -> String {
    let mut lines = Vec::new();
    lines.push("[by:Spot Offline Transcriber]".to_string());
    for line in &track.lines {
        if line.text.trim().is_empty() {
            continue;
        }
        let ms = line.start_ms.unwrap_or(0);
        let mins = ms / 60_000;
        let secs = (ms % 60_000) / 1_000;
        let cs = (ms % 1_000) / 10;
        lines.push(format!("[{:02}:{:02}.{:02}]{}", mins, secs, cs, line.text));
    }
    lines.join("\n")
}
