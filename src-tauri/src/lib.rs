mod minecraft;
mod models;

use models::{Account, LaunchProfile, LauncherSettings, MinecraftVersion, ModrinthHit};
use tauri::AppHandle;

#[tauri::command]
fn get_system_ram() -> u64 {
    minecraft::get_system_ram_mb()
}

#[tauri::command]
fn detect_java() -> Vec<String> {
    minecraft::detect_java_installations()
}

#[tauri::command]
async fn get_versions() -> Result<Vec<MinecraftVersion>, String> {
    minecraft::fetch_mojang_versions().await
}

#[tauri::command]
async fn search_mods(query: String, project_type: Option<String>) -> Result<Vec<ModrinthHit>, String> {
    minecraft::search_modrinth_mods(query, project_type).await
}

#[tauri::command]
fn open_external(url: String) -> Result<(), String> {
    std::process::Command::new("cmd")
        .args(["/C", "start", "", &url])
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_profiles() -> Vec<LaunchProfile> {
    minecraft::load_profiles()
}

#[tauri::command]
fn save_profiles(profiles: Vec<LaunchProfile>) -> Result<(), String> {
    minecraft::save_profiles(&profiles)
}

#[tauri::command]
fn get_accounts() -> Vec<Account> {
    minecraft::load_accounts()
}

#[tauri::command]
fn save_accounts(accounts: Vec<Account>) -> Result<(), String> {
    minecraft::save_accounts(&accounts)
}

#[tauri::command]
fn get_settings() -> LauncherSettings {
    minecraft::load_settings()
}

#[tauri::command]
fn save_settings(settings: LauncherSettings) -> Result<(), String> {
    minecraft::save_settings(&settings)
}

#[tauri::command]
async fn launch_minecraft(
    app: AppHandle,
    profile: LaunchProfile,
    account: Account,
    settings: LauncherSettings,
) -> Result<String, String> {
    minecraft::launch_game(app, profile, account, settings).await
}

#[tauri::command]
fn stop_minecraft() -> Result<String, String> {
    minecraft::stop_running_game()
}

#[tauri::command]
async fn login_minecraft_java(app: AppHandle) -> Result<Account, String> {
    minecraft::oauth_browser_login(app).await
}

#[tauri::command]
fn set_discord_rpc(details: String, state: String) -> Result<(), String> {
    minecraft::set_discord_presence(&details, &state)
}

#[tauri::command]
fn exit_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
async fn install_mod(
    project_id: String,
    title: String,
    game_dir: String,
    project_type: Option<String>,
) -> Result<String, String> {
    minecraft::install_modrinth_mod(project_id, title, game_dir, project_type).await
}

#[tauri::command]
fn list_installed(game_dir: String) -> Vec<(String, String)> {
    minecraft::list_installed_content(game_dir)
}

#[tauri::command]
fn delete_installed(game_dir: String, folder: String, filename: String) -> Result<(), String> {
    minecraft::delete_installed_content(game_dir, folder, filename)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_system_ram,
            detect_java,
            get_versions,
            search_mods,
            install_mod,
            list_installed,
            delete_installed,
            open_external,
            get_profiles,
            save_profiles,
            get_accounts,
            save_accounts,
            get_settings,
            save_settings,
            launch_minecraft,
            stop_minecraft,
            login_minecraft_java,
            set_discord_rpc,
            exit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running NOVO Launcher");
}
