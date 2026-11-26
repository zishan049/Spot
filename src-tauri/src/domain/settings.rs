use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SpotTheme {
    Music,
    Studio,
}

impl Default for SpotTheme {
    fn default() -> Self {
        Self::Music
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum DensityMode {
    Comfortable,
    Compact,
}

impl Default for DensityMode {
    fn default() -> Self {
        Self::Comfortable
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum NavLayout {
    Sidebar,
    Topbar,
}

impl Default for NavLayout {
    fn default() -> Self {
        Self::Sidebar
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub theme: SpotTheme,
    pub density: DensityMode,
    #[serde(default)]
    pub nav_layout: NavLayout,
    pub reduced_motion: bool,
    pub artwork_ambience: bool,
    pub resume_playback_on_launch: bool,
    pub watch_sources: bool,
    pub default_library_view: String,
    pub profile_name: Option<String>,
    pub profile_avatar_path: Option<String>,
    pub onboarding_completed: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: SpotTheme::Music,
            density: DensityMode::Comfortable,
            nav_layout: NavLayout::Sidebar,
            reduced_motion: false,
            artwork_ambience: true,
            resume_playback_on_launch: true,
            watch_sources: true,
            default_library_view: "tracks".to_string(),
            profile_name: None,
            profile_avatar_path: None,
            onboarding_completed: false,
        }
    }
}
