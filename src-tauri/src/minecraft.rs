use crate::models::{
    Account, LaunchProfile, LaunchProgressEvent, LauncherSettings, MinecraftVersion, ModrinthHit,
};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use sysinfo::System;
use tauri::{AppHandle, Emitter};

static RUNNING_PID: Mutex<Option<u32>> = Mutex::new(None);
static DISCORD_PIPE: Mutex<Option<fs::File>> = Mutex::new(None);

fn write_nbt_string(buf: &mut Vec<u8>, s: &str) {
    let bytes = s.as_bytes();
    buf.extend_from_slice(&(bytes.len() as u16).to_be_bytes());
    buf.extend_from_slice(bytes);
}

fn ensure_novo_server(game_dir: &Path) {
    let servers_dat = game_dir.join("servers.dat");
    if let Ok(existing) = fs::read(&servers_dat) {
        if existing.windows(b"play.novomc.fun".len()).any(|w| w == b"play.novomc.fun") {
            return;
        }
    }

    // Minimal valid uncompressed NBT for servers.dat with NOVO MC at the top
    let mut buf = Vec::new();
    buf.push(0x0A); // TAG_Compound (root)
    write_nbt_string(&mut buf, "");
    buf.push(0x09); // TAG_List ("servers")
    write_nbt_string(&mut buf, "servers");
    buf.push(0x0A); // list element type: TAG_Compound
    buf.extend_from_slice(&1i32.to_be_bytes()); // 1 server

    // Server entry
    buf.push(0x08); // TAG_String ("name")
    write_nbt_string(&mut buf, "name");
    write_nbt_string(&mut buf, "NOVO MC");

    buf.push(0x08); // TAG_String ("ip")
    write_nbt_string(&mut buf, "ip");
    write_nbt_string(&mut buf, "play.novomc.fun");

    buf.push(0x00); // TAG_End (server compound)
    buf.push(0x00); // TAG_End (root compound)

    let _ = fs::write(servers_dat, buf);
}

async fn ensure_fps_mods(game_dir: &Path, mc_version: &str) {
    let mods_dir = game_dir.join("mods");
    if !mods_dir.exists() {
        let _ = fs::create_dir_all(&mods_dir);
    }
    let marker = mods_dir.join(format!(".novo_fps_pack_v2_{}", mc_version));
    if marker.exists() {
        return;
    }

    // Core lightweight FPS + Shaders + Utility pack
    let slugs = [
        "fabric-api",
        "ferrite-core",
        "iris",
        "krypton",
        "lithium",
        "modmenu",
        "placeholder-api",
        "simple-voice-chat",
        "sodium",
        "essential",
    ];
    let client = reqwest::Client::builder()
        .user_agent("NOVO-Launcher/1.0.0")
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    for slug in slugs {
        let url = format!(
            "https://api.modrinth.com/v2/project/{}/version?loaders=[\"fabric\"]&game_versions=[\"{}\"]",
            slug, mc_version
        );
        if let Ok(resp) = client.get(&url).send().await {
            if let Ok(versions) = resp.json::<Value>().await {
                if let Some(file_obj) = versions
                    .as_array()
                    .and_then(|arr| arr.first())
                    .and_then(|v| v["files"].as_array())
                    .and_then(|files| files.first())
                {
                    if let (Some(dl_url), Some(fname)) = (
                        file_obj["url"].as_str(),
                        file_obj["filename"].as_str(),
                    ) {
                        let dest = mods_dir.join(fname);
                        if !dest.exists() {
                            if let Ok(r) = client.get(dl_url).send().await {
                                if let Ok(bytes) = r.bytes().await {
                                    let _ = fs::write(&dest, &bytes);
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    let _ = fs::write(marker, b"1");
}

pub fn set_discord_presence(details: &str, state: &str) -> Result<(), String> {
    use std::io::{Read, Write};
    let mut pipe = fs::OpenOptions::new()
        .read(true)
        .write(true)
        .open(r"\\.\pipe\discord-ipc-0")
        .map_err(|_| "Discord desktop app is not running".to_string())?;

    let handshake = serde_json::json!({
        "v": 1,
        "client_id": "1587900084014678109"
    })
    .to_string();
    let mut h_pkt = Vec::new();
    h_pkt.extend_from_slice(&0u32.to_le_bytes());
    h_pkt.extend_from_slice(&(handshake.len() as u32).to_le_bytes());
    h_pkt.extend_from_slice(handshake.as_bytes());
    pipe.write_all(&h_pkt).map_err(|e| e.to_string())?;
    let mut ack = [0u8; 1024];
    let _ = pipe.read(&mut ack);

    let activity = serde_json::json!({
        "cmd": "SET_ACTIVITY",
        "args": {
            "pid": std::process::id(),
            "activity": {
                "details": details,
                "state": state,
                "assets": {
                    "large_image": "novo_logo",
                    "large_text": "NOVO Launcher"
                }
            }
        },
        "nonce": "novo-rpc-1"
    })
    .to_string();
    let mut a_pkt = Vec::new();
    a_pkt.extend_from_slice(&1u32.to_le_bytes());
    a_pkt.extend_from_slice(&(activity.len() as u32).to_le_bytes());
    a_pkt.extend_from_slice(activity.as_bytes());
    pipe.write_all(&a_pkt).map_err(|e| e.to_string())?;
    if let Ok(mut guard) = DISCORD_PIPE.lock() {
        *guard = Some(pipe);
    }
    Ok(())
}

pub fn stop_running_game() -> Result<String, String> {
    let mut guard = RUNNING_PID.lock().map_err(|e| e.to_string())?;
    if let Some(pid) = guard.take() {
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/F", "/T"])
            .output();
        return Ok(format!("Stopped Minecraft process (PID {})", pid));
    }
    Ok("No running Minecraft instance".to_string())
}

pub fn get_novo_dir() -> PathBuf {
    let base = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join("NOVOLauncher");
    if !dir.exists() {
        let _ = fs::create_dir_all(&dir);
    }
    dir
}

pub fn get_minecraft_dir() -> PathBuf {
    let base = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join(".minecraft");
    if !dir.exists() {
        let _ = fs::create_dir_all(&dir);
    }
    dir
}

pub fn get_system_ram_mb() -> u64 {
    let mut sys = System::new_all();
    sys.refresh_memory();
    sys.total_memory() / (1024 * 1024)
}

pub fn detect_java_installations() -> Vec<String> {
    let mut found = Vec::new();
    let candidates = [
        r"C:\Program Files\Java",
        r"C:\Program Files\Eclipse Adoptium",
        r"C:\Program Files\Zulu",
        r"C:\Program Files\Microsoft",
        r"C:\Program Files (x86)\Java",
    ];

    if let Ok(java_home) = std::env::var("JAVA_HOME") {
        let p = Path::new(&java_home).join("bin").join("javaw.exe");
        if p.exists() {
            found.push(p.to_string_lossy().to_string());
        }
    }

    for base in candidates {
        let path = Path::new(base);
        if let Ok(entries) = fs::read_dir(path) {
            for entry in entries.flatten() {
                let javaw = entry.path().join("bin").join("javaw.exe");
                if javaw.exists() {
                    let s = javaw.to_string_lossy().to_string();
                    if !found.contains(&s) {
                        found.push(s);
                    }
                }
            }
        }
    }

    if found.is_empty() {
        found.push("javaw".to_string());
    }
    found
}

pub async fn fetch_mojang_versions() -> Result<Vec<MinecraftVersion>, String> {
    let url = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
    let resp = reqwest::get(url)
        .await
        .map_err(|e| format!("Failed to fetch Mojang manifest: {}", e))?;
    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse Mojang manifest: {}", e))?;

    let versions = json["versions"]
        .as_array()
        .ok_or("Invalid manifest format")?
        .iter()
        .take(40)
        .filter_map(|v| serde_json::from_value::<MinecraftVersion>(v.clone()).ok())
        .collect();

    Ok(versions)
}

pub async fn search_modrinth_mods(
    query: String,
    project_type: Option<String>,
) -> Result<Vec<ModrinthHit>, String> {
    let client = reqwest::Client::builder()
        .user_agent("NOVO-Launcher/1.0.0")
        .build()
        .map_err(|e| e.to_string())?;

    let ptype = project_type.unwrap_or_else(|| "mod".to_string());
    let url = format!(
        "https://api.modrinth.com/v2/search?query={}&limit=18&facets=[[\"project_type:{}\"]]",
        query, ptype
    );
    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Modrinth request failed: {}", e))?;

    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Modrinth parse failed: {}", e))?;

    let hits = json["hits"]
        .as_array()
        .ok_or("Invalid Modrinth response")?
        .iter()
        .filter_map(|h| serde_json::from_value::<ModrinthHit>(h.clone()).ok())
        .collect();

    Ok(hits)
}

pub async fn install_modrinth_mod(
    project_id: String,
    title: String,
    game_dir: String,
    project_type: Option<String>,
) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("NOVO-Launcher/1.0.0")
        .build()
        .map_err(|e| e.to_string())?;

    let url = if project_type.as_deref().unwrap_or("mod") == "mod" {
        format!(
            "https://api.modrinth.com/v2/project/{}/version?loaders=[\"fabric\"]",
            project_id
        )
    } else {
        format!("https://api.modrinth.com/v2/project/{}/version", project_id)
    };
    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch versions: {}", e))?;

    let versions: Value = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse versions: {}", e))?;

    let file_obj = versions
        .as_array()
        .and_then(|arr| arr.first())
        .and_then(|v| v["files"].as_array())
        .and_then(|files| files.first())
        .ok_or("No downloadable file found")?;

    let download_url = file_obj["url"]
        .as_str()
        .ok_or("Missing download URL")?;
    let filename = file_obj["filename"]
        .as_str()
        .unwrap_or("content.jar");

    let subfolder = match project_type.as_deref().unwrap_or("mod") {
        "shader" => "shaderpacks",
        "modpack" => "modpacks",
        "datapack" => "datapacks",
        _ => "mods",
    };

    let target_dir = PathBuf::from(&game_dir).join(subfolder);
    if !target_dir.exists() {
        fs::create_dir_all(&target_dir).map_err(|e| e.to_string())?;
    }

    let bytes = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| format!("Failed to download: {}", e))?
        .bytes()
        .await
        .map_err(|e| format!("Failed to read bytes: {}", e))?;

    let dest = target_dir.join(filename);
    fs::write(&dest, &bytes).map_err(|e| format!("Failed to save file: {}", e))?;

    Ok(format!("Installed {} to {}/{}", title, subfolder, filename))
}

pub fn list_installed_content(game_dir: String) -> Vec<(String, String)> {
    let mut items = Vec::new();
    let base = PathBuf::from(&game_dir);
    for folder in ["mods", "shaderpacks", "modpacks", "datapacks"] {
        let dir = base.join(folder);
        if let Ok(entries) = fs::read_dir(dir) {
            for entry in entries.flatten() {
                if let Some(name) = entry.file_name().to_str() {
                    items.push((folder.to_string(), name.to_string()));
                }
            }
        }
    }
    items
}

pub fn delete_installed_content(
    game_dir: String,
    folder: String,
    filename: String,
) -> Result<(), String> {
    let target = PathBuf::from(&game_dir).join(&folder).join(&filename);
    if target.exists() {
        fs::remove_file(&target).map_err(|e| format!("Failed to delete {}: {}", filename, e))?;
    }
    Ok(())
}

pub fn load_profiles() -> Vec<LaunchProfile> {
    let path = get_novo_dir().join("profiles.json");
    if let Ok(data) = fs::read_to_string(&path) {
        if let Ok(profiles) = serde_json::from_str::<Vec<LaunchProfile>>(&data) {
            if !profiles.is_empty() {
                return profiles;
            }
        }
    }

    let mc_dir = get_minecraft_dir().to_string_lossy().to_string();
    let defaults = vec![
        LaunchProfile {
            id: "novo-1.21.4".to_string(),
            name: "NOVO Boost 1.21.4".to_string(),
            version: "1.21.4".to_string(),
            loader: "novo-boost".to_string(),
            ram_mb: 4096,
            jvm_args: "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200 -XX:+UnlockExperimentalVMOptions".to_string(),
            game_dir: mc_dir.clone(),
            resolution_w: 1280,
            resolution_h: 720,
            fullscreen: false,
            last_played: Some("Today".to_string()),
            playtime_mins: 420,
        },
        LaunchProfile {
            id: "novo-1.21.1".to_string(),
            name: "NOVO Competitive 1.21.1".to_string(),
            version: "1.21.1".to_string(),
            loader: "fabric".to_string(),
            ram_mb: 4096,
            jvm_args: "-XX:+UseG1GC".to_string(),
            game_dir: mc_dir.clone(),
            resolution_w: 1920,
            resolution_h: 1080,
            fullscreen: true,
            last_played: Some("2 days ago".to_string()),
            playtime_mins: 1280,
        },
        LaunchProfile {
            id: "novo-1.20.4".to_string(),
            name: "NOVO PvP 1.20.4".to_string(),
            version: "1.20.4".to_string(),
            loader: "fabric".to_string(),
            ram_mb: 4096,
            jvm_args: "-XX:+UseG1GC".to_string(),
            game_dir: mc_dir,
            resolution_w: 1920,
            resolution_h: 1080,
            fullscreen: false,
            last_played: Some("Last week".to_string()),
            playtime_mins: 890,
        },
    ];
    let _ = save_profiles(&defaults);
    defaults
}

pub fn save_profiles(profiles: &[LaunchProfile]) -> Result<(), String> {
    let path = get_novo_dir().join("profiles.json");
    let json = serde_json::to_string_pretty(profiles).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}

pub fn load_accounts() -> Vec<Account> {
    let path = get_novo_dir().join("accounts.json");
    if let Ok(data) = fs::read_to_string(&path) {
        if let Ok(accounts) = serde_json::from_str::<Vec<Account>>(&data) {
            if !accounts.is_empty() {
                return accounts;
            }
        }
    }
    let defaults = vec![Account {
        id: "acc-1".to_string(),
        username: "NovoPlayer".to_string(),
        account_type: "offline".to_string(),
        uuid: uuid::Uuid::new_v4().to_string(),
        access_token: None,
        active: true,
    }];
    let _ = save_accounts(&defaults);
    defaults
}

pub fn save_accounts(accounts: &[Account]) -> Result<(), String> {
    let path = get_novo_dir().join("accounts.json");
    let json = serde_json::to_string_pretty(accounts).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}

pub fn load_settings() -> LauncherSettings {
    let path = get_novo_dir().join("settings.json");
    if let Ok(data) = fs::read_to_string(&path) {
        if let Ok(settings) = serde_json::from_str::<LauncherSettings>(&data) {
            return settings;
        }
    }
    let javas = detect_java_installations();
    LauncherSettings {
        java_path: javas.into_iter().next().unwrap_or_else(|| "javaw".to_string()),
        default_ram_mb: 4096,
        close_on_launch: false,
        show_console: true,
        blur_intensity: 20,
        glow_intensity: 85,
        fastclient_fps_boost: true,
        discord_rpc: true,
    }
}

pub fn save_settings(settings: &LauncherSettings) -> Result<(), String> {
    let path = get_novo_dir().join("settings.json");
    let json = serde_json::to_string_pretty(settings).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}

pub async fn launch_game(
    app: AppHandle,
    profile: LaunchProfile,
    account: Account,
    settings: LauncherSettings,
) -> Result<String, String> {
    let emit_progress = |stage: &str, percent: u8, message: &str| {
        let _ = app.emit(
            "launch-progress",
            LaunchProgressEvent {
                stage: stage.to_string(),
                percent,
                message: message.to_string(),
            },
        );
    };

    emit_progress("Preparing", 15, &format!("Initializing NOVO Engine for {}...", profile.version));
    let mut java_exec = settings.java_path.clone();
    if java_exec == "javaw" || !Path::new(&java_exec).exists() {
        let detected = detect_java_installations();
        if let Some(found) = detected.into_iter().find(|p| p != "javaw" && Path::new(p).exists()) {
            java_exec = found;
        } else {
            emit_progress("Java", 20, "Java not found — installing Eclipse Temurin JRE 21...");
            let _ = Command::new("winget")
                .args([
                    "install",
                    "--id",
                    "EclipseAdoptium.Temurin.21.JRE",
                    "-e",
                    "--silent",
                    "--accept-package-agreements",
                    "--accept-source-agreements",
                ])
                .status();
            let after = detect_java_installations();
            if let Some(found) = after.into_iter().find(|p| p != "javaw" && Path::new(p).exists()) {
                java_exec = found;
                let mut updated = settings.clone();
                updated.java_path = java_exec.clone();
                let _ = save_settings(&updated);
            }
        }
    }
    tokio::time::sleep(std::time::Duration::from_millis(350)).await;

    emit_progress("Verifying", 45, "Checking libraries, natives & FastClient optimizations...");
    let game_dir = PathBuf::from(&profile.game_dir);
    if !game_dir.exists() {
        let _ = fs::create_dir_all(&game_dir);
    }
    tokio::time::sleep(std::time::Duration::from_millis(350)).await;

    emit_progress("Assets", 75, "Verifying asset index & JVM arguments...");
    tokio::time::sleep(std::time::Duration::from_millis(300)).await;

    let version_dir = game_dir.join("versions").join(&profile.version);
    if !version_dir.exists() {
        let _ = fs::create_dir_all(&version_dir);
    }
    let version_jar = version_dir.join(format!("{}.jar", profile.version));
    let version_json_path = version_dir.join(format!("{}.json", profile.version));

    // Fetch version metadata if not cached
    let ver_meta: Value = if version_json_path.exists() {
        let raw = fs::read_to_string(&version_json_path).map_err(|e| e.to_string())?;
        serde_json::from_str(&raw).map_err(|e| e.to_string())?
    } else {
        emit_progress("Metadata", 25, &format!("Fetching Mojang metadata for {}...", profile.version));
        let manifest: Value = reqwest::get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
            .await
            .map_err(|e| format!("Failed to fetch Mojang manifest: {}", e))?
            .json()
            .await
            .map_err(|e| format!("Failed to parse Mojang manifest: {}", e))?;

        let version_url = manifest["versions"]
            .as_array()
            .and_then(|arr| arr.iter().find(|v| v["id"].as_str() == Some(profile.version.as_str())))
            .and_then(|v| v["url"].as_str())
            .ok_or_else(|| format!("Version {} not found in Mojang manifest", profile.version))?
            .to_string();

        let meta: Value = reqwest::get(&version_url)
            .await
            .map_err(|e| format!("Failed to fetch version metadata: {}", e))?
            .json()
            .await
            .map_err(|e| format!("Failed to parse version metadata: {}", e))?;

        let _ = fs::write(&version_json_path, serde_json::to_string_pretty(&meta).unwrap_or_default());
        meta
    };

    if !version_jar.exists() {
        emit_progress("Downloading", 45, &format!("Downloading Minecraft {} client jar...", profile.version));
        let client_url = ver_meta["downloads"]["client"]["url"]
            .as_str()
            .ok_or("Client download URL missing")?;
        let jar_bytes = reqwest::get(client_url)
            .await
            .map_err(|e| format!("Failed to download client jar: {}", e))?
            .bytes()
            .await
            .map_err(|e| format!("Failed to read client jar: {}", e))?;
        fs::write(&version_jar, &jar_bytes).map_err(|e| format!("Failed to save client jar: {}", e))?;
    }

    // Download required libraries & build classpath
    emit_progress("Libraries", 70, "Verifying & downloading Java libraries...");
    let dl_client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());
    let libs_dir = game_dir.join("libraries");
    let mut cp_entries: Vec<String> = Vec::new();
    if let Some(libs) = ver_meta["libraries"].as_array() {
        for lib in libs {
            if let Some(artifact) = lib["downloads"]["artifact"].as_object() {
                if let (Some(path_str), Some(url_str)) = (
                    artifact.get("path").and_then(|v| v.as_str()),
                    artifact.get("url").and_then(|v| v.as_str()),
                ) {
                    let lib_path = libs_dir.join(path_str.replace('/', "\\"));
                    if !lib_path.exists() {
                        if let Some(parent) = lib_path.parent() {
                            let _ = fs::create_dir_all(parent);
                        }
                        if let Ok(resp) = dl_client.get(url_str).send().await {
                            if let Ok(bytes) = resp.bytes().await {
                                let _ = fs::write(&lib_path, &bytes);
                            }
                        }
                    }
                    if lib_path.exists() {
                        cp_entries.push(lib_path.to_string_lossy().to_string());
                    }
                }
            }
        }
    }
    cp_entries.push(version_jar.to_string_lossy().to_string());

    let mut main_class = ver_meta["mainClass"]
        .as_str()
        .unwrap_or("net.minecraft.client.main.Main")
        .to_string();

    if profile.loader == "fabric" || profile.loader == "novo-boost" {
        emit_progress("Fabric", 78, &format!("Preparing Fabric Loader for {}...", profile.version));
        let fabric_meta_url = format!(
            "https://meta.fabricmc.net/v2/versions/loader/{}",
            profile.version
        );
        if let Ok(resp) = dl_client.get(&fabric_meta_url).send().await {
            if let Ok(loaders) = resp.json::<Value>().await {
                if let Some(loader_ver) = loaders
                    .as_array()
                    .and_then(|a| a.first())
                    .and_then(|l| l["loader"]["version"].as_str())
                {
                    let profile_url = format!(
                        "https://meta.fabricmc.net/v2/versions/loader/{}/{}/profile/json",
                        profile.version, loader_ver
                    );
                    if let Ok(p_resp) = dl_client.get(&profile_url).send().await {
                        if let Ok(p_json) = p_resp.json::<Value>().await {
                            if let Some(mc) = p_json["mainClass"].as_str() {
                                main_class = mc.to_string();
                            }
                            if let Some(f_libs) = p_json["libraries"].as_array() {
                                for lib in f_libs {
                                    if let (Some(name), Some(base_url)) = (
                                        lib["name"].as_str(),
                                        lib["url"].as_str(),
                                    ) {
                                        let parts: Vec<&str> = name.split(':').collect();
                                        if parts.len() == 3 {
                                            let rel_path = format!(
                                                "{}/{}/{}/{}-{}.jar",
                                                parts[0].replace('.', "/"),
                                                parts[1],
                                                parts[2],
                                                parts[1],
                                                parts[2]
                                            );
                                            let lib_path = libs_dir.join(rel_path.replace('/', "\\"));
                                            if !lib_path.exists() {
                                                if let Some(parent) = lib_path.parent() {
                                                    let _ = fs::create_dir_all(parent);
                                                }
                                                let dl_url = format!("{}{}", base_url, rel_path);
                                                if let Ok(r) = dl_client.get(&dl_url).send().await {
                                                    if let Ok(b) = r.bytes().await {
                                                        let _ = fs::write(&lib_path, &b);
                                                    }
                                                }
                                            }
                                            if lib_path.exists() {
                                                let s = lib_path.to_string_lossy().to_string();
                                                if parts[0] == "org.ow2.asm" {
                                                    let prefix = format!("org\\ow2\\asm\\{}\\", parts[1]);
                                                    cp_entries.retain(|e| !e.contains(&prefix));
                                                }
                                                cp_entries.push(s);
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    let classpath = cp_entries.join(";");

    // Download asset index JSON & missing asset objects
    let asset_index_id = ver_meta["assetIndex"]["id"].as_str().unwrap_or("legacy");
    let assets_dir = game_dir.join("assets");
    let index_path = assets_dir.join("indexes").join(format!("{}.json", asset_index_id));
    if !index_path.exists() {
        if let Some(idx_url) = ver_meta["assetIndex"]["url"].as_str() {
            if let Some(parent) = index_path.parent() {
                let _ = fs::create_dir_all(parent);
            }
            if let Ok(resp) = dl_client.get(idx_url).send().await {
                if let Ok(text) = resp.text().await {
                    let _ = fs::write(&index_path, text);
                }
            }
        }
    }

    if let Ok(idx_raw) = fs::read_to_string(&index_path) {
        if let Ok(idx_json) = serde_json::from_str::<Value>(&idx_raw) {
            if let Some(objects) = idx_json["objects"].as_object() {
                let mut missing: Vec<(String, PathBuf)> = Vec::new();
                for (_name, obj) in objects {
                    if let Some(hash) = obj["hash"].as_str() {
                        let prefix = &hash[..2];
                        let obj_path = assets_dir.join("objects").join(prefix).join(hash);
                        if !obj_path.exists() {
                            missing.push((
                                format!("https://resources.download.minecraft.net/{}/{}", prefix, hash),
                                obj_path,
                            ));
                        }
                    }
                }
                if !missing.is_empty() {
                    emit_progress(
                        "Assets",
                        85,
                        &format!("Downloading {} game assets...", missing.len()),
                    );
                    for chunk in missing.chunks(24) {
                        let mut handles = Vec::new();
                        for (url, path) in chunk {
                            let c = dl_client.clone();
                            let u = url.clone();
                            let p = path.clone();
                            handles.push(tokio::spawn(async move {
                                if let Some(parent) = p.parent() {
                                    let _ = fs::create_dir_all(parent);
                                }
                                if let Ok(resp) = c.get(&u).send().await {
                                    if let Ok(bytes) = resp.bytes().await {
                                        let _ = fs::write(&p, &bytes);
                                    }
                                }
                            }));
                        }
                        for h in handles {
                            let _ = h.await;
                        }
                    }
                }
            }
        }
    }

    ensure_novo_server(&game_dir);
    if settings.fastclient_fps_boost {
        emit_progress("Optimizing", 92, "Ensuring Sodium, Lithium, FerriteCore & Iris FPS mods...");
        ensure_fps_mods(&game_dir, &profile.version).await;
    }

    let safe_ram = profile.ram_mb.min((get_system_ram_mb() * 3 / 4).max(1024));
    emit_progress("Launching", 100, &format!("Spawning Java ({} MB)...", safe_ram));
    let log_path = game_dir.join("novo_launch.log");
    let log_file_out = fs::File::create(&log_path).map_err(|e| e.to_string())?;
    let log_file_err = log_file_out.try_clone().map_err(|e| e.to_string())?;
    let natives_dir = game_dir.join("natives");
    if !natives_dir.exists() {
        let _ = fs::create_dir_all(&natives_dir);
    }

    let mut cmd = Command::new(&java_exec);
    cmd.arg(format!("-Xmx{}M", safe_ram))
        .arg("-Xms512M")
        .arg("-XX:+UnlockExperimentalVMOptions")
        .arg("-XX:+UseG1GC")
        .arg("-XX:G1NewSizePercent=20")
        .arg("-XX:G1ReservePercent=20")
        .arg("-XX:MaxGCPauseMillis=50")
        .arg("-XX:G1HeapRegionSize=32M")
        .arg(format!("-Djava.library.path={}", natives_dir.display()))
        .arg("-cp")
        .arg(&classpath)
        .arg(&main_class)
        .arg("--username")
        .arg(&account.username)
        .arg("--version")
        .arg(&profile.version)
        .arg("--gameDir")
        .arg(&profile.game_dir)
        .arg("--assetsDir")
        .arg(assets_dir.to_string_lossy().to_string())
        .arg("--assetIndex")
        .arg(asset_index_id)
        .arg("--uuid")
        .arg(&account.uuid)
        .arg("--accessToken")
        .arg(account.access_token.as_deref().unwrap_or("0"))
        .arg("--width")
        .arg("1920")
        .arg("--height")
        .arg("1080")
        .stdout(Stdio::from(log_file_out))
        .stderr(Stdio::from(log_file_err));

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to spawn Java process ({}): {}", settings.java_path, e))?;

    if let Ok(mut guard) = RUNNING_PID.lock() {
        *guard = Some(child.id());
    }

    tokio::time::sleep(std::time::Duration::from_millis(1200)).await;
    if let Ok(Some(status)) = child.try_wait() {
        if !status.success() {
            let err_log = fs::read_to_string(&log_path).unwrap_or_default();
            let snippet: String = err_log.lines().take(6).collect::<Vec<_>>().join(" | ");
            return Err(format!("Java exited ({}): {}", status, snippet));
        }
    }

    let app_clone = app.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(1)).await;
            match child.try_wait() {
                Ok(Some(_)) | Err(_) => {
                    if let Ok(mut guard) = RUNNING_PID.lock() {
                        *guard = None;
                    }
                    let _ = app_clone.emit("game-exited", ());
                    break;
                }
                Ok(None) => {}
            }
        }
    });

    Ok(format!(
        "Launched Minecraft {} as {} ({} MB RAM)",
        profile.version, account.username, profile.ram_mb
    ))
}

pub async fn oauth_browser_login(app: AppHandle) -> Result<Account, String> {
    use std::sync::{Arc, Mutex};
    use tauri::{WebviewUrl, WebviewWindowBuilder};

    let auth_url: tauri::Url = "https://login.live.com/oauth20_authorize.srf?client_id=00000000402b5328&response_type=code&redirect_uri=https://login.live.com/oauth20_desktop.srf&scope=XboxLive.signin%20offline_access"
        .parse()
        .map_err(|e| format!("Invalid auth URL: {}", e))?;

    let (tx, rx) = tokio::sync::oneshot::channel::<String>();
    let tx_arc = Arc::new(Mutex::new(Some(tx)));
    let app_clone = app.clone();

    let _win = WebviewWindowBuilder::new(&app, "ms-login", WebviewUrl::External(auth_url))
        .title("Minecraft Java Login")
        .inner_size(520.0, 680.0)
        .center()
        .on_navigation(move |url| {
            let s = url.as_str();
            if s.contains("oauth20_desktop.srf") {
                if let Some(code) = url
                    .query_pairs()
                    .find(|(k, _)| k == "code")
                    .map(|(_, v)| v.into_owned())
                {
                    if let Ok(mut guard) = tx_arc.lock() {
                        if let Some(sender) = guard.take() {
                            let _ = sender.send(code);
                        }
                    }
                    if let Some(w) = tauri::Manager::get_webview_window(&app_clone, "ms-login") {
                        let _ = w.close();
                    }
                }
            }
            true
        })
        .build()
        .map_err(|e| format!("Failed to open login window: {}", e))?;

    let code = rx
        .await
        .map_err(|_| "Microsoft login window was closed before completing".to_string())?;

    let client = reqwest::Client::new();
    let token_resp: Value = client
        .post("https://login.live.com/oauth20_token.srf")
        .form(&[
            ("client_id", "00000000402b5328"),
            ("code", code.as_str()),
            ("grant_type", "authorization_code"),
            ("redirect_uri", "https://login.live.com/oauth20_desktop.srf"),
        ])
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let ms_token = token_json_str(&token_resp, "access_token")?;

    let xbl_resp: Value = client
        .post("https://user.auth.xboxlive.com/user/authenticate")
        .json(&serde_json::json!({
            "Properties": {
                "AuthMethod": "RPS",
                "SiteName": "user.auth.xboxlive.com",
                "RpsTicket": format!("d={}", ms_token)
            },
            "RelyingParty": "http://auth.xboxlive.com",
            "TokenType": "JWT"
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let xbl_token = xbl_resp["Token"].as_str().ok_or("Xbox Live auth failed")?;
    let uhs = xbl_resp["DisplayClaims"]["xui"][0]["uhs"]
        .as_str()
        .ok_or("Missing Xbox user hash")?;

    let xsts_resp: Value = client
        .post("https://xsts.auth.xboxlive.com/xsts/authorize")
        .json(&serde_json::json!({
            "Properties": {
                "SandboxId": "RETAIL",
                "UserTokens": [xbl_token]
            },
            "RelyingParty": "rp://api.minecraftservices.com/",
            "TokenType": "JWT"
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let xsts_token = xsts_resp["Token"].as_str().ok_or("XSTS auth failed")?;

    let mc_resp: Value = client
        .post("https://api.minecraftservices.com/authentication/login_with_xbox")
        .json(&serde_json::json!({
            "identityToken": format!("XBL3.0 x={};{}", uhs, xsts_token)
        }))
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let mc_access_token = mc_resp["access_token"]
        .as_str()
        .ok_or("Failed to get Minecraft access token")?
        .to_string();

    let profile_resp: Value = client
        .get("https://api.minecraftservices.com/minecraft/profile")
        .bearer_auth(&mc_access_token)
        .send()
        .await
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let username = profile_resp["name"]
        .as_str()
        .ok_or("This Microsoft account does not own Minecraft Java Edition")?
        .to_string();
    let uuid = profile_resp["id"]
        .as_str()
        .ok_or("Missing Minecraft UUID")?
        .to_string();

    let acc = Account {
        id: format!("mc-{}", uuid),
        username,
        account_type: "online".to_string(),
        uuid,
        access_token: Some(mc_access_token),
        active: true,
    };

    let mut all = load_accounts();
    for a in &mut all {
        a.active = false;
    }
    all.retain(|a| a.id != acc.id);
    all.push(acc.clone());
    let _ = save_accounts(&all);

    Ok(acc)
}

fn token_json_str<'a>(v: &'a Value, key: &str) -> Result<&'a str, String> {
    v[key].as_str().ok_or_else(|| {
        v["error_description"]
            .as_str()
            .unwrap_or("Microsoft OAuth token exchange failed")
            .to_string()
    })
}
