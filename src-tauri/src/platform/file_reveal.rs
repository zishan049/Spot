use crate::errors::{SpotError, SpotErrorCode};
use std::path::Path;

pub fn reveal_path_in_file_manager(path: &Path) -> Result<(), SpotError> {
    if !path.exists() {
        return Err(SpotError::new(
            SpotErrorCode::PathNotFound,
            "Spot cannot reveal this file because it is currently missing.",
            format!("File does not exist at {}", path.display()),
            "Check if the drive is connected or rescan your Song Space folder.",
            true,
        ));
    }

    #[cfg(target_os = "windows")]
    {
        let clean = path.to_string_lossy().replace('/', "\\");
        std::process::Command::new("explorer")
            .arg(format!("/select,{}", clean))
            .spawn()
            .map_err(|e| {
                SpotError::new(
                    SpotErrorCode::IoError,
                    "Spot could not open Windows Explorer.",
                    e.to_string(),
                    "Try opening the folder manually.",
                    true,
                )
            })?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(path)
            .spawn()
            .map_err(|e| {
                SpotError::new(
                    SpotErrorCode::IoError,
                    "Spot could not open Finder.",
                    e.to_string(),
                    "Try opening the folder manually.",
                    true,
                )
            })?;
    }

    #[cfg(target_os = "linux")]
    {
        if let Some(parent) = path.parent() {
            std::process::Command::new("xdg-open")
                .arg(parent)
                .spawn()
                .map_err(|e| {
                    SpotError::new(
                        SpotErrorCode::IoError,
                        "Spot could not open the file manager.",
                        e.to_string(),
                        "Try opening the folder manually.",
                        true,
                    )
                })?;
        }
    }

    Ok(())
}
