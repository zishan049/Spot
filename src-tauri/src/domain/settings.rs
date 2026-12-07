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

fn default_library_view() -> String {
    "tracks".to_string()
}

fn default_active_route() -> String {
    "home".to_string()
}

fn default_library_layout() -> String {
    "list".to_string()
}

fn default_library_sort_by() -> String {
    "title".to_string()
}

fn default_library_sort_order() -> String {
    "asc".to_string()
}

fn default_sidebar_width() -> u32 {
    236
}

fn default_right_panel() -> String {
    "closed".to_string()
}

fn default_right_panel_width() -> u32 {
    340
}

fn default_mini_player_override() -> String {
    "auto".to_string()
}

fn default_full_player_tab() -> String {
    "queue".to_string()
}

fn default_true() -> bool {
    true
}

fn default_transcribe_language() -> String {
    "auto".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default)]
    pub theme: SpotTheme,
    #[serde(default)]
    pub density: DensityMode,
    #[serde(default)]
    pub nav_layout: NavLayout,
    #[serde(default)]
    pub reduced_motion: bool,
    #[serde(default = "default_true")]
    pub artwork_ambience: bool,
    #[serde(default = "default_true")]
    pub resume_playback_on_launch: bool,
    #[serde(default = "default_true")]
    pub watch_sources: bool,
    #[serde(default = "default_library_view")]
    pub default_library_view: String,
    #[serde(default)]
    pub profile_name: Option<String>,
    #[serde(default)]
    pub profile_avatar_path: Option<String>,
    #[serde(default)]
    pub onboarding_completed: bool,
    #[serde(default = "default_active_route")]
    pub active_route: String,
    #[serde(default = "default_library_layout")]
    pub library_layout: String,
    #[serde(default = "default_library_sort_by")]
    pub library_sort_by: String,
    #[serde(default = "default_library_sort_order")]
    pub library_sort_order: String,
    #[serde(default)]
    pub library_format_filter: String,
    #[serde(default = "default_sidebar_width")]
    pub sidebar_width: u32,
    #[serde(default)]
    pub sidebar_collapsed: bool,
    #[serde(default = "default_right_panel")]
    pub right_panel: String,
    #[serde(default = "default_right_panel_width")]
    pub right_panel_width: u32,
    #[serde(default = "default_mini_player_override")]
    pub mini_player_override: String,
    #[serde(default)]
    pub selected_playcard_id: Option<String>,
    #[serde(default = "default_full_player_tab")]
    pub full_player_tab: String,
    #[serde(default)]
    pub smart_sort_target_root: String,
    #[serde(default)]
    pub smart_sort_source_filter_id: String,
    #[serde(default)]
    pub auto_check_updates: bool,
    #[serde(default)]
    pub auto_transcribe_lyrics: bool,
    #[serde(default = "default_true")]
    pub gpu_only_transcription: bool,
    #[serde(default = "default_transcribe_language")]
    pub transcribe_language: String,
    #[serde(default)]
    pub transcribe_model: Option<String>,
    #[serde(default)]
    pub last_seen_version: Option<String>,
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
            default_library_view: default_library_view(),
            profile_name: None,
            profile_avatar_path: None,
            onboarding_completed: false,
            active_route: default_active_route(),
            library_layout: default_library_layout(),
            library_sort_by: default_library_sort_by(),
            library_sort_order: default_library_sort_order(),
            library_format_filter: String::new(),
            sidebar_width: default_sidebar_width(),
            sidebar_collapsed: false,
            right_panel: default_right_panel(),
            right_panel_width: default_right_panel_width(),
            mini_player_override: default_mini_player_override(),
            selected_playcard_id: None,
            full_player_tab: default_full_player_tab(),
            smart_sort_target_root: String::new(),
            smart_sort_source_filter_id: String::new(),
            auto_check_updates: false,
            auto_transcribe_lyrics: false,
            gpu_only_transcription: true,
            transcribe_language: default_transcribe_language(),
            transcribe_model: None,
            last_seen_version: None,
        }
    }
}
