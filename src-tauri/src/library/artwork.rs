use lofty::file::TaggedFileExt;
use lofty::picture::MimeType;
use lofty::probe::Probe;
use sha2::{Digest, Sha256};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicUsize, Ordering};

const MAX_CACHE_BYTES: u64 = 256 * 1024 * 1024; // 256 MiB bounded artwork cache
const BUDGET_CHECK_INTERVAL: usize = 24;
static ARTWORK_CACHE_WRITES: AtomicUsize = AtomicUsize::new(0);

fn hash_and_store(data: &[u8], ext: &str, artwork_dir: &Path) -> Result<(String, PathBuf), String> {
    fs::create_dir_all(artwork_dir).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    hasher.update(data);
    let hash = format!("{:x}", hasher.finalize());
    let dest = artwork_dir.join(format!("{}.{}", hash, ext));
    if !dest.exists() {
        fs::write(&dest, data).map_err(|e| e.to_string())?;
        let writes = ARTWORK_CACHE_WRITES.fetch_add(1, Ordering::Relaxed);
        if writes % BUDGET_CHECK_INTERVAL == 0 {
            enforce_cache_budget(artwork_dir);
        }
    }
    Ok((hash, dest))
}

fn enforce_cache_budget(artwork_dir: &Path) {
    let Ok(entries) = fs::read_dir(artwork_dir) else {
        return;
    };
    let mut files: Vec<(PathBuf, u64, std::time::SystemTime)> = Vec::new();
    let mut total_bytes: u64 = 0;

    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Ok(meta) = entry.metadata() {
                let len = meta.len();
                total_bytes = total_bytes.saturating_add(len);
                let modified = meta
                    .modified()
                    .unwrap_or(std::time::SystemTime::UNIX_EPOCH);
                files.push((path, len, modified));
            }
        }
    }

    if total_bytes <= MAX_CACHE_BYTES {
        return;
    }

    files.sort_by_key(|(_, _, modified)| *modified);
    for (path, len, _) in files {
        if total_bytes <= MAX_CACHE_BYTES {
            break;
        }
        if fs::remove_file(&path).is_ok() {
            total_bytes = total_bytes.saturating_sub(len);
        }
    }
}

pub fn resolve_cached_artwork_path(hash: &str, artwork_dir: &Path) -> Option<PathBuf> {
    for ext in ["jpg", "jpeg", "png", "webp"] {
        let candidate = artwork_dir.join(format!("{}.{}", hash, ext));
        if candidate.exists() && candidate.is_file() {
            return Some(candidate);
        }
    }
    None
}

/// Extracts embedded artwork or standard folder cover art (`cover.jpg`, `folder.jpg`)
/// into Spot's deduplicated artwork cache. Never copies or modifies audio files.
pub fn extract_and_cache_artwork(
    audio_path: &Path,
    artwork_dir: &Path,
) -> Result<Option<(String, PathBuf)>, String> {
    let tagged_opt = Probe::open(audio_path)
        .and_then(|p| p.guess_file_type().map_err(lofty::error::LoftyError::from))
        .and_then(|p| p.read())
        .ok()
        .or_else(|| Probe::open(audio_path).and_then(|p| p.read()).ok());

    if let Some(tagged) = tagged_opt {
        if let Some(pic) = tagged.tags().iter().find_map(|t| t.pictures().first()) {
            let data = pic.data();
            if !data.is_empty() {
                let ext = match pic.mime_type() {
                    Some(MimeType::Png) => "png",
                    _ => "jpg",
                };
                return hash_and_store(data, ext, artwork_dir).map(Some);
            }
        }
    }

    if let Some(parent) = audio_path.parent() {
        let candidates = [
            "cover.jpg",
            "cover.jpeg",
            "cover.png",
            "folder.jpg",
            "folder.jpeg",
            "folder.png",
            "album.jpg",
            "album.png",
            "front.jpg",
            "front.png",
        ];
        for name in candidates {
            let candidate = parent.join(name);
            if candidate.exists() && candidate.is_file() {
                if let Ok(bytes) = fs::read(&candidate) {
                    if !bytes.is_empty() {
                        let ext = candidate
                            .extension()
                            .and_then(|e| e.to_str())
                            .map(|e| e.to_lowercase())
                            .unwrap_or_else(|| "jpg".to_string());
                        return hash_and_store(&bytes, &ext, artwork_dir).map(Some);
                    }
                }
            }
        }
    }

    Ok(None)
}

pub fn clear_artwork_cache(artwork_dir: &Path) -> Result<usize, String> {
    if !artwork_dir.exists() {
        return Ok(0);
    }
    let mut removed = 0usize;
    for entry in fs::read_dir(artwork_dir).map_err(|e| e.to_string())?.flatten() {
        let path = entry.path();
        if path.is_file() && fs::remove_file(&path).is_ok() {
            removed += 1;
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_cached_artwork_path_finds_jpeg_and_deduplicates_writes() {
        let dir = std::env::temp_dir().join("spot_artwork_cache_test");
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let bytes = b"fake-jpeg-artwork-bytes";
        let (hash1, path1) = hash_and_store(bytes, "jpeg", &dir).unwrap();
        let (hash2, path2) = hash_and_store(bytes, "jpeg", &dir).unwrap();
        assert_eq!(hash1, hash2);
        assert_eq!(path1, path2);

        let resolved = resolve_cached_artwork_path(&hash1, &dir).unwrap();
        assert_eq!(resolved, path1);

        let _ = fs::remove_dir_all(&dir);
    }
}
