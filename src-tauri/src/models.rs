use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LaunchProfile {
    pub id: String,
    pub name: String,
    pub version: String,
    pub loader: String, // "vanilla" | "fabric" | "forge" | "optifine" | "novo-boost"
    pub ram_mb: u64,
    pub jvm_args: String,
    pub game_dir: String,
    pub resolution_w: u32,
    pub resolution_h: u32,
    pub fullscreen: bool,
    pub last_played: Option<String>,
    pub playtime_mins: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Account {
    pub id: String,
    pub username: String,
    pub account_type: String, // "microsoft" | "offline"
    pub uuid: String,
    pub access_token: Option<String>,
    pub active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LauncherSettings {
    pub java_path: String,
    pub default_ram_mb: u64,
    pub close_on_launch: bool,
    pub show_console: bool,
    pub blur_intensity: u8,
    pub glow_intensity: u8,
    pub fastclient_fps_boost: bool,
    pub discord_rpc: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MinecraftVersion {
    pub id: String,
    #[serde(rename = "type")]
    pub version_type: String,
    pub url: String,
    #[serde(rename = "releaseTime")]
    pub release_time: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ModrinthHit {
    pub project_id: String,
    pub slug: String,
    pub title: String,
    pub description: String,
    pub downloads: u64,
    pub icon_url: Option<String>,
    pub author: String,
    pub categories: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LaunchProgressEvent {
    pub stage: String,
    pub percent: u8,
    pub message: String,
}
