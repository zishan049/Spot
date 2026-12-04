use crate::errors::{SpotError, SpotErrorCode};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Strips the `\\?\` verbatim prefix that Windows `canonicalize()` produces
/// so canonical paths remain comparable with plain user-facing paths.
pub fn normalize_windows_prefix(path: &Path) -> PathBuf {
    let text = path.as_os_str().to_string_lossy();
    if let Some(stripped) = text.strip_prefix(r"\\?\UNC\") {
        PathBuf::from(format!(r"\\{}", stripped))
    } else if let Some(stripped) = text.strip_prefix(r"\\?\") {
        PathBuf::from(stripped)
    } else {
        path.to_path_buf()
    }
}

/// Best-effort canonicalization that falls back to the normalized raw path when missing.
pub fn canonicalize_best_effort(path: &Path) -> PathBuf {
    normalize_windows_prefix(&path.canonicalize().unwrap_or_else(|_| path.to_path_buf()))
}

/// Produces a normalized comparison key for deduplicating overlapping library roots.
pub fn normalize_path_key(path: &Path) -> String {
    let canonical = canonicalize_best_effort(path);
    let unified = canonical.to_string_lossy().replace('\\', "/");
    #[cfg(target_os = "windows")]
    {
        unified.to_lowercase()
    }
    #[cfg(not(target_os = "windows"))]
    {
        unified
    }
}

/// Session-scoped allowlist of paths explicitly selected by the user via native
/// dialogs or drag-and-drop during the current session.
#[derive(Default)]
pub struct SessionPaths(Mutex<HashSet<PathBuf>>);

impl SessionPaths {
    pub fn register(&self, path: &Path) {
        let mut set = self.0.lock().unwrap();
        set.insert(normalize_windows_prefix(path));
        set.insert(canonicalize_best_effort(path));
    }

    pub fn is_allowed(&self, path: &Path) -> bool {
        is_in_allowed_set(&self.0.lock().unwrap(), path)
    }

    pub fn clear(&self) {
        self.0.lock().unwrap().clear();
    }
}

pub fn is_in_allowed_set(allowed: &HashSet<PathBuf>, path: &Path) -> bool {
    for candidate in [normalize_windows_prefix(path), canonicalize_best_effort(path)] {
        let mut current: &Path = &candidate;
        loop {
            if allowed.contains(current) {
                return true;
            }
            match current.parent() {
                Some(parent) => current = parent,
                None => break,
            }
        }
    }
    false
}

/// Validates that `candidate` is either inside an already-configured library source,
/// inside Spot's managed app-data directory, or explicitly picked by the user this session.
pub fn validate_authorized_path(
    candidate: &Path,
    session_paths: &SessionPaths,
    configured_roots: &[PathBuf],
    managed_root: &Path,
) -> Result<PathBuf, SpotError> {
    if candidate.as_os_str().is_empty() {
        return Err(SpotError::new(
            SpotErrorCode::InvalidPath,
            "No file or folder path was provided.",
            "The requested path is empty.",
            "Choose a valid folder or file using the native picker.",
            true,
        ));
    }

    let normalized = canonicalize_best_effort(candidate);

    if session_paths.is_allowed(&normalized) {
        return Ok(normalized);
    }

    let mut allowed_roots: HashSet<PathBuf> = configured_roots
        .iter()
        .map(|r| canonicalize_best_effort(r))
        .collect();
    allowed_roots.insert(canonicalize_best_effort(managed_root));

    if is_in_allowed_set(&allowed_roots, &normalized) {
        return Ok(normalized);
    }

    Err(SpotError::invalid_path(
        &candidate.to_string_lossy(),
        "Path is outside configured Song Space sources and was not chosen via a native dialog in this session.",
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn session_paths_allow_registered_dir_and_children() {
        let session = SessionPaths::default();
        let root = std::env::temp_dir().join("spot_test_session_root");
        session.register(&root);

        assert!(session.is_allowed(&root));
        assert!(session.is_allowed(&root.join("Artist").join("track.flac")));
    }

    #[test]
    fn session_paths_reject_sibling_prefix_attack() {
        let session = SessionPaths::default();
        let root = std::env::temp_dir().join("spot_music");
        session.register(&root);

        let sibling = std::env::temp_dir()
            .join("spot_music_evil")
            .join("secret.mp3");
        assert!(!session.is_allowed(&sibling));
    }

    #[test]
    fn validate_authorized_path_accepts_configured_root_and_rejects_outside() {
        let session = SessionPaths::default();
        let music_root = std::env::temp_dir().join("spot_configured_root");
        let managed_root = std::env::temp_dir().join("spot_managed_root");
        let outside = std::env::temp_dir().join("spot_outside_root").join("a.mp3");

        let ok = validate_authorized_path(
            &music_root.join("song.mp3"),
            &session,
            &[music_root],
            &managed_root,
        );
        assert!(ok.is_ok());

        let err = validate_authorized_path(&outside, &session, &[], &managed_root);
        assert!(err.is_err());
    }
}
