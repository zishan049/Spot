use crate::app_state::AppState;
use crate::errors::{SpotError, SpotErrorCode};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::State;

const GITHUB_RELEASES_LIST_URL: &str =
    "https://api.github.com/repos/zishan049/Spot/releases?per_page=30";
const GITHUB_RELEASES_TAG_BASE_URL: &str =
    "https://api.github.com/repos/zishan049/Spot/releases/tags";
const CACHE_FILE_NAME: &str = "release-notes.json";
const CACHE_TTL_SECS: i64 = 15 * 60;
const BUNDLED_RELEASES_JSON: &str = include_str!("../domain/releases_fallback.json");

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppReleaseNote {
    pub version: String,
    pub tag: String,
    pub title: String,
    pub published_at: Option<String>,
    pub body: String,
    pub source: String,
    pub html_url: Option<String>,
    pub is_prerelease: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseNotesCatalog {
    pub current_version: String,
    pub releases: Vec<AppReleaseNote>,
    pub fetched_at: Option<String>,
    pub from_cache: bool,
    pub is_offline_fallback: bool,
    pub sync_warning: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BundledReleaseEntry {
    version: String,
    tag: String,
    title: String,
    published_at: Option<String>,
    body: String,
    html_url: Option<String>,
    #[serde(default)]
    is_prerelease: bool,
}

#[derive(Debug, Clone, Deserialize)]
struct GitHubReleaseDto {
    tag_name: String,
    name: Option<String>,
    body: Option<String>,
    draft: Option<bool>,
    prerelease: Option<bool>,
    published_at: Option<String>,
    created_at: Option<String>,
    html_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CachedReleasesFile {
    fetched_at: String,
    releases: Vec<AppReleaseNote>,
}

pub fn normalize_version_str(raw: &str) -> Result<String, SpotError> {
    let trimmed = raw.trim();
    let stripped = trimmed
        .strip_prefix('v')
        .or_else(|| trimmed.strip_prefix('V'))
        .unwrap_or(trimmed);

    if stripped.is_empty() || stripped.len() > 64 {
        return Err(SpotError::new(
            SpotErrorCode::ValidationError,
            "Invalid Spot release version format.",
            "Release version cannot be empty or longer than 64 characters.",
            "Enter a version like 0.1.4 or v0.1.4.",
            true,
        ));
    }

    if stripped.contains("..")
        || !stripped
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-' | b'_'))
    {
        return Err(SpotError::new(
            SpotErrorCode::ValidationError,
            format!("Unsupported Spot version identifier: {}", trimmed),
            "Version tags may only contain letters, digits, dots, underscores, or hyphens.",
            "Enter a standard semantic version such as 0.1.4.",
            true,
        ));
    }

    Ok(stripped.to_string())
}

fn semver_sort_key(version: &str) -> (u64, u64, u64, bool, String) {
    let core_and_pre = version.split('+').next().unwrap_or(version);
    let (core, pre) = match core_and_pre.split_once('-') {
        Some((c, p)) => (c, Some(p)),
        None => (core_and_pre, None),
    };
    let mut parts = core.split('.');
    let major = parts
        .next()
        .and_then(|p| p.parse::<u64>().ok())
        .unwrap_or(0);
    let minor = parts
        .next()
        .and_then(|p| p.parse::<u64>().ok())
        .unwrap_or(0);
    let patch = parts
        .next()
        .and_then(|p| p.parse::<u64>().ok())
        .unwrap_or(0);
    let is_stable = pre.is_none();
    (
        major,
        minor,
        patch,
        is_stable,
        pre.unwrap_or("").to_lowercase(),
    )
}

pub fn compare_versions_desc(a: &AppReleaseNote, b: &AppReleaseNote) -> Ordering {
    let ka = semver_sort_key(&a.version);
    let kb = semver_sort_key(&b.version);
    kb.0.cmp(&ka.0)
        .then_with(|| kb.1.cmp(&ka.1))
        .then_with(|| kb.2.cmp(&ka.2))
        .then_with(|| kb.3.cmp(&ka.3))
        .then_with(|| kb.4.cmp(&ka.4))
        .then_with(|| b.published_at.cmp(&a.published_at))
}

fn load_bundled_release_notes() -> Vec<AppReleaseNote> {
    let parsed: Vec<BundledReleaseEntry> =
        serde_json::from_str(BUNDLED_RELEASES_JSON).unwrap_or_default();

    parsed
        .into_iter()
        .filter_map(|entry| {
            let version = normalize_version_str(&entry.version).ok()?;
            Some(AppReleaseNote {
                version,
                tag: entry.tag,
                title: entry.title,
                published_at: entry.published_at,
                body: entry.body,
                source: "bundled".to_string(),
                html_url: entry.html_url,
                is_prerelease: entry.is_prerelease,
            })
        })
        .collect()
}

fn cache_file_path(cache_dir: &Path) -> PathBuf {
    cache_dir.join(CACHE_FILE_NAME)
}

fn read_disk_cache(cache_dir: &Path) -> Option<CachedReleasesFile> {
    let path = cache_file_path(cache_dir);
    let raw = fs::read_to_string(path).ok()?;
    let parsed = serde_json::from_str::<CachedReleasesFile>(&raw).ok()?;
    Some(parsed)
}

fn write_disk_cache(cache_dir: &Path, releases: &[AppReleaseNote]) -> Result<String, SpotError> {
    fs::create_dir_all(cache_dir).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Spot could not create cache directory for release notes.",
            e.to_string(),
            "Check cache directory permissions and try again.",
            true,
        )
    })?;

    let fetched_at = Utc::now().to_rfc3339();
    let payload = CachedReleasesFile {
        fetched_at: fetched_at.clone(),
        releases: releases.to_vec(),
    };
    let json = serde_json::to_string_pretty(&payload).map_err(|e| {
        SpotError::new(
            SpotErrorCode::InternalError,
            "Spot could not serialize release notes cache.",
            e.to_string(),
            "Try refreshing release notes again.",
            true,
        )
    })?;

    let final_path = cache_file_path(cache_dir);
    let temp_path = cache_dir.join(format!("{CACHE_FILE_NAME}.tmp"));
    fs::write(&temp_path, json).map_err(|e| {
        SpotError::new(
            SpotErrorCode::IoError,
            "Spot could not write release notes cache.",
            e.to_string(),
            "Check available disk space in Spot's cache directory.",
            true,
        )
    })?;
    if fs::rename(&temp_path, &final_path).is_err() {
        let _ = fs::copy(&temp_path, &final_path);
        let _ = fs::remove_file(&temp_path);
    }

    Ok(fetched_at)
}

fn is_cache_fresh(fetched_at: &str) -> bool {
    let Ok(parsed) = DateTime::parse_from_rfc3339(fetched_at) else {
        return false;
    };
    let age = Utc::now().signed_duration_since(parsed.with_timezone(&Utc));
    age.num_seconds() >= 0 && age.num_seconds() < CACHE_TTL_SECS
}

fn sanitize_github_url(raw: Option<String>) -> Option<String> {
    let url = raw?.trim().to_string();
    if url.starts_with("https://github.com/") {
        Some(url)
    } else {
        None
    }
}

fn dto_to_release_note(dto: GitHubReleaseDto, source: &str) -> Option<AppReleaseNote> {
    if dto.draft.unwrap_or(false) {
        return None;
    }
    let version = normalize_version_str(&dto.tag_name).ok()?;
    let tag = if dto.tag_name.trim().is_empty() {
        format!("v{version}")
    } else {
        dto.tag_name.trim().to_string()
    };
    let title = dto
        .name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("Spot {tag}"));
    let body = dto.body.unwrap_or_default();

    Some(AppReleaseNote {
        version,
        tag,
        title,
        published_at: dto.published_at.or(dto.created_at),
        body,
        source: source.to_string(),
        html_url: sanitize_github_url(dto.html_url),
        is_prerelease: dto.prerelease.unwrap_or(false),
    })
}

fn http_agent() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(4))
        .timeout(Duration::from_secs(8))
        .build()
}

fn user_agent_header(current_version: &str) -> String {
    format!("Spot/{current_version}")
}

fn fetch_github_releases_list(current_version: &str) -> Result<Vec<AppReleaseNote>, String> {
    let agent = http_agent();
    let response = agent
        .get(GITHUB_RELEASES_LIST_URL)
        .set("Accept", "application/vnd.github+json")
        .set("User-Agent", &user_agent_header(current_version))
        .set("X-GitHub-Api-Version", "2022-11-28")
        .call()
        .map_err(|e| format!("Could not reach GitHub Releases: {e}"))?;

    let dtos: Vec<GitHubReleaseDto> = response
        .into_json()
        .map_err(|e| format!("Invalid GitHub Releases response: {e}"))?;

    Ok(dtos
        .into_iter()
        .filter_map(|dto| dto_to_release_note(dto, "github"))
        .collect())
}

fn fetch_github_release_by_tag(
    version: &str,
    current_version: &str,
) -> Result<Option<AppReleaseNote>, String> {
    let agent = http_agent();
    let candidates = [format!("v{version}"), version.to_string()];

    for tag in candidates {
        let url = format!("{GITHUB_RELEASES_TAG_BASE_URL}/{tag}");
        match agent
            .get(&url)
            .set("Accept", "application/vnd.github+json")
            .set("User-Agent", &user_agent_header(current_version))
            .set("X-GitHub-Api-Version", "2022-11-28")
            .call()
        {
            Ok(resp) => {
                let dto: GitHubReleaseDto = resp
                    .into_json()
                    .map_err(|e| format!("Invalid GitHub release payload: {e}"))?;
                if let Some(note) = dto_to_release_note(dto, "github") {
                    return Ok(Some(note));
                }
            }
            Err(ureq::Error::Status(404, _)) => continue,
            Err(e) => return Err(format!("Could not look up release {tag} on GitHub: {e}")),
        }
    }

    Ok(None)
}

pub fn merge_release_notes(
    bundled: Vec<AppReleaseNote>,
    remote_or_cached: Vec<AppReleaseNote>,
    current_version: &str,
    remote_source_override: Option<&str>,
) -> Vec<AppReleaseNote> {
    let mut map: HashMap<String, AppReleaseNote> = HashMap::new();

    for entry in bundled {
        map.insert(entry.version.to_lowercase(), entry);
    }

    for mut entry in remote_or_cached {
        if let Some(src) = remote_source_override {
            entry.source = src.to_string();
        }
        let key = entry.version.to_lowercase();
        if entry.body.trim().is_empty() {
            if let Some(fallback) = map.get(&key) {
                entry.body = fallback.body.clone();
            }
        }
        map.insert(key, entry);
    }

    let current_key = current_version.to_lowercase();
    map.entry(current_key).or_insert_with(|| AppReleaseNote {
        version: current_version.to_string(),
        tag: format!("v{current_version}"),
        title: format!("Spot v{current_version}"),
        published_at: None,
        body: format!(
            "Running **Spot v{current_version}**. Detailed release notes for this build will appear here once published."
        ),
        source: "bundled".to_string(),
        html_url: Some(format!(
            "https://github.com/zishan049/Spot/releases/tag/v{current_version}"
        )),
        is_prerelease: current_version.contains('-'),
    });

    let mut list: Vec<AppReleaseNote> = map.into_values().collect();
    list.sort_by(compare_versions_desc);
    list
}

fn load_catalog_blocking(cache_dir: &Path, force_refresh: bool) -> ReleaseNotesCatalog {
    let current_version = env!("CARGO_PKG_VERSION").to_string();
    let bundled = load_bundled_release_notes();
    let existing_cache = read_disk_cache(cache_dir);

    if !force_refresh {
        if let Some(ref cached) = existing_cache {
            if is_cache_fresh(&cached.fetched_at) {
                let releases = merge_release_notes(
                    bundled,
                    cached.releases.clone(),
                    &current_version,
                    Some("cache"),
                );
                return ReleaseNotesCatalog {
                    current_version,
                    releases,
                    fetched_at: Some(cached.fetched_at.clone()),
                    from_cache: true,
                    is_offline_fallback: false,
                    sync_warning: None,
                };
            }
        }
    }

    match fetch_github_releases_list(&current_version) {
        Ok(github_releases) => {
            let mut by_ver: HashMap<String, AppReleaseNote> = HashMap::new();
            if let Some(ref cached) = existing_cache {
                for item in &cached.releases {
                    by_ver.insert(item.version.to_lowercase(), item.clone());
                }
            }
            for item in github_releases {
                by_ver.insert(item.version.to_lowercase(), item);
            }
            let mut combined_remote: Vec<AppReleaseNote> = by_ver.into_values().collect();
            combined_remote.sort_by(compare_versions_desc);

            let fetched_at = write_disk_cache(cache_dir, &combined_remote)
                .unwrap_or_else(|_| Utc::now().to_rfc3339());
            let releases =
                merge_release_notes(bundled, combined_remote, &current_version, Some("github"));

            ReleaseNotesCatalog {
                current_version,
                releases,
                fetched_at: Some(fetched_at),
                from_cache: false,
                is_offline_fallback: false,
                sync_warning: None,
            }
        }
        Err(_err) => {
            let (cached_list, fetched_at, from_cache) = match existing_cache {
                Some(c) => (c.releases, Some(c.fetched_at), true),
                None => (Vec::new(), None, false),
            };
            let releases =
                merge_release_notes(bundled, cached_list, &current_version, Some("cache"));
            ReleaseNotesCatalog {
                current_version,
                releases,
                fetched_at,
                from_cache,
                is_offline_fallback: true,
                sync_warning: Some(
                    "Showing offline cached & built-in release notes (GitHub Releases unavailable)."
                        .to_string(),
                ),
            }
        }
    }
}

fn find_release_by_version_blocking(
    cache_dir: &Path,
    version_input: &str,
    force_refresh: bool,
) -> Result<AppReleaseNote, SpotError> {
    let target_version = normalize_version_str(version_input)?;
    let target_key = target_version.to_lowercase();
    let current_version = env!("CARGO_PKG_VERSION").to_string();

    if !force_refresh {
        let local_catalog = merge_release_notes(
            load_bundled_release_notes(),
            read_disk_cache(cache_dir)
                .map(|c| c.releases)
                .unwrap_or_default(),
            &current_version,
            Some("cache"),
        );
        if let Some(found) = local_catalog
            .into_iter()
            .find(|r| r.version.eq_ignore_ascii_case(&target_key))
        {
            if found.source == "cache" || !target_version.eq_ignore_ascii_case(&current_version) {
                return Ok(found);
            }
        }
    }

    match fetch_github_release_by_tag(&target_version, &current_version) {
        Ok(Some(remote_note)) => {
            let mut cached = read_disk_cache(cache_dir)
                .map(|c| c.releases)
                .unwrap_or_default();
            cached.retain(|item| !item.version.eq_ignore_ascii_case(&remote_note.version));
            cached.push(remote_note.clone());
            cached.sort_by(compare_versions_desc);
            let _ = write_disk_cache(cache_dir, &cached);
            return Ok(remote_note);
        }
        Ok(None) => {}
        Err(_) => {}
    }

    let fallback_catalog = merge_release_notes(
        load_bundled_release_notes(),
        read_disk_cache(cache_dir)
            .map(|c| c.releases)
            .unwrap_or_default(),
        &current_version,
        Some("cache"),
    );

    fallback_catalog
        .into_iter()
        .find(|r| r.version.eq_ignore_ascii_case(&target_key))
        .ok_or_else(|| {
            SpotError::not_found(
                format!("No release note found for Spot v{target_version}."),
                "That version does not match a local record or published GitHub release.",
                "Pick another version from the release selector or check your internet connection.",
            )
        })
}

#[tauri::command]
pub async fn list_release_notes(
    state: State<'_, AppState>,
    force_refresh: Option<bool>,
) -> Result<ReleaseNotesCatalog, SpotError> {
    let cache_dir = state.cache_dir.clone();
    let refresh = force_refresh.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || load_catalog_blocking(&cache_dir, refresh))
        .await
        .map_err(|e| {
            SpotError::new(
                SpotErrorCode::InternalError,
                "Release notes worker interrupted.",
                e.to_string(),
                "Try loading release notes again.",
                true,
            )
        })
}

#[tauri::command]
pub async fn get_release_note_for_version(
    state: State<'_, AppState>,
    version: String,
    force_refresh: Option<bool>,
) -> Result<AppReleaseNote, SpotError> {
    let cache_dir = state.cache_dir.clone();
    let refresh = force_refresh.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        find_release_by_version_blocking(&cache_dir, &version, refresh)
    })
    .await
    .map_err(|e| {
        SpotError::new(
            SpotErrorCode::InternalError,
            "Release note lookup interrupted.",
            e.to_string(),
            "Try looking up that version again.",
            true,
        )
    })?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_note(version: &str, source: &str, body: &str) -> AppReleaseNote {
        AppReleaseNote {
            version: version.to_string(),
            tag: format!("v{version}"),
            title: format!("Spot v{version}"),
            published_at: Some("2026-04-01T00:00:00Z".to_string()),
            body: body.to_string(),
            source: source.to_string(),
            html_url: None,
            is_prerelease: version.contains('-'),
        }
    }

    #[test]
    fn normalizes_and_validates_version_inputs() {
        assert_eq!(normalize_version_str("v0.1.4").unwrap(), "0.1.4");
        assert_eq!(normalize_version_str(" V0.2.0-beta.1 ").unwrap(), "0.2.0-beta.1");
        assert!(normalize_version_str("").is_err());
        assert!(normalize_version_str("../etc/passwd").is_err());
        assert!(normalize_version_str("0.1.4?token=abc").is_err());
    }

    #[test]
    fn sorts_versions_newest_first_with_prerelease_handling() {
        let mut items = vec![
            make_note("0.1.2", "bundled", "a"),
            make_note("0.1.4-rc.1", "bundled", "b"),
            make_note("0.1.4", "bundled", "c"),
            make_note("0.2.0", "bundled", "d"),
            make_note("0.1.3", "bundled", "e"),
        ];
        items.sort_by(compare_versions_desc);
        let ordered: Vec<&str> = items.iter().map(|i| i.version.as_str()).collect();
        assert_eq!(
            ordered,
            vec!["0.2.0", "0.1.4", "0.1.4-rc.1", "0.1.3", "0.1.2"]
        );
    }

    #[test]
    fn merges_remote_over_bundled_and_preserves_empty_body_fallback() {
        let bundled = load_bundled_release_notes();
        let remote = vec![
            make_note("0.1.4", "github", ""),
            make_note("0.1.5", "github", "### New\n- Remote note"),
        ];
        let merged = merge_release_notes(bundled, remote, "0.1.4", Some("github"));

        let v015 = merged.iter().find(|r| r.version == "0.1.5").unwrap();
        assert_eq!(v015.source, "github");
        assert!(v015.body.contains("Remote note"));

        let v014 = merged.iter().find(|r| r.version == "0.1.4").unwrap();
        assert_eq!(v014.source, "github");
        assert!(v014.body.contains("Version-Specific Release Notes"));
    }

    #[test]
    fn disk_cache_round_trip_and_freshness_work() {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("spot_releases_test_{unique}"));
        let notes = vec![make_note("0.1.4", "github", "Cached release notes")];

        let ts = write_disk_cache(&dir, &notes).unwrap();
        assert!(is_cache_fresh(&ts));

        let loaded = read_disk_cache(&dir).unwrap();
        assert_eq!(loaded.releases.len(), 1);
        assert_eq!(loaded.releases[0].version, "0.1.4");
        assert_eq!(loaded.releases[0].body, "Cached release notes");

        let _ = fs::remove_dir_all(&dir);
    }
}
