use crate::domain::lyrics::{LyricLine, LyricTrack, SyncType};

/// Normalizes a parsed `LyricTrack`:
/// - Stably sorts synced lines by `start_ms`
/// - Merges bilingual lines sharing the exact same `start_ms` (when neither has word-level timings)
/// - Infers missing `end_ms` from the next line's `start_ms`
/// - Ensures word `end_ms` is bounded by the line's `end_ms`
pub fn normalize_lyric_track(mut track: LyricTrack) -> LyricTrack {
    if track.sync_type != SyncType::Unsynced {
        track
            .lines
            .sort_by_key(|line| line.start_ms.unwrap_or(u64::MAX));

        // Merge consecutive lines sharing identical start_ms (e.g. bilingual dual-line LRC)
        let mut merged: Vec<LyricLine> = Vec::with_capacity(track.lines.len());
        for line in track.lines.drain(..) {
            if let Some(prev) = merged.last_mut() {
                let same_ts = prev.start_ms.is_some() && prev.start_ms == line.start_ms;
                if same_ts
                    && prev.words.is_empty()
                    && line.words.is_empty()
                    && !line.text.trim().is_empty()
                {
                    if prev.text.trim().is_empty() {
                        prev.text = line.text;
                        prev.is_instrumental = false;
                    } else if prev.text != line.text {
                        prev.text.push('\n');
                        prev.text.push_str(&line.text);
                    }
                    if line.end_ms.is_some() {
                        prev.end_ms = prev.end_ms.max(line.end_ms);
                    }
                    continue;
                }
            }
            merged.push(line);
        }
        track.lines = merged;

        let len = track.lines.len();
        for i in 0..len {
            let next_start = track.lines.get(i + 1).and_then(|l| l.start_ms);
            let line = &mut track.lines[i];
            if line.end_ms.is_none() {
                if let (Some(start), Some(next)) = (line.start_ms, next_start) {
                    if next >= start {
                        line.end_ms = Some(next);
                    }
                }
            }

            if !line.words.is_empty() {
                line.words.sort_by_key(|w| w.start_ms);
                let line_end = line.end_ms;
                let wlen = line.words.len();
                for wi in 0..wlen {
                    let next_w_start = line.words.get(wi + 1).map(|w| w.start_ms);
                    let w = &mut line.words[wi];
                    if w.end_ms.is_none() {
                        w.end_ms = next_w_start.or(line_end);
                    }
                }
            }
        }
    }

    track
}
