import { Account, LaunchProfile, LauncherSettings, ModrinthHit } from "./types";

const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

const DEFAULT_PROFILES: LaunchProfile[] = [
  {
    id: "novo-1.21.4",
    name: "NOVO Boost 1.21.4",
    version: "1.21.4",
    loader: "novo-boost",
    ram_mb: 4096,
    jvm_args: "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200",
    game_dir: "C:\\Users\\Player\\AppData\\Roaming\\.minecraft",
    resolution_w: 1280,
    resolution_h: 720,
    fullscreen: false,
    last_played: "Today",
    playtime_mins: 420,
  },
  {
    id: "novo-1.21.1",
    name: "NOVO Competitive 1.21.1",
    version: "1.21.1",
    loader: "fabric",
    ram_mb: 4096,
    jvm_args: "-XX:+UseG1GC",
    game_dir: "C:\\Users\\Player\\AppData\\Roaming\\.minecraft",
    resolution_w: 1920,
    resolution_h: 1080,
    fullscreen: true,
    last_played: "2 days ago",
    playtime_mins: 1280,
  },
  {
    id: "novo-1.20.4",
    name: "NOVO PvP 1.20.4",
    version: "1.20.4",
    loader: "fabric",
    ram_mb: 4096,
    jvm_args: "-XX:+UseG1GC",
    game_dir: "C:\\Users\\Player\\AppData\\Roaming\\.minecraft",
    resolution_w: 1920,
    resolution_h: 1080,
    fullscreen: false,
    last_played: "Last week",
    playtime_mins: 890,
  },
];

const DEFAULT_ACCOUNTS: Account[] = [
  {
    id: "acc-1",
    username: "NovoPlayer",
    account_type: "offline",
    uuid: "8f3c2b1a-4d5e-6f7a-8b9c-0d1e2f3a4b5c",
    active: true,
  },
  {
    id: "acc-2",
    username: "SkylinePvP",
    account_type: "microsoft",
    uuid: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6d",
    active: false,
  },
];

const DEFAULT_SETTINGS: LauncherSettings = {
  java_path: "C:\\Program Files\\Eclipse Adoptium\\jdk-21\\bin\\javaw.exe",
  default_ram_mb: 4096,
  close_on_launch: false,
  show_console: true,
  blur_intensity: 20,
  glow_intensity: 85,
  fastclient_fps_boost: true,
  discord_rpc: true,
};

export const api = {
  async getSystemRam(): Promise<number> {
    if (isTauri()) return tauriInvoke<number>("get_system_ram");
    return 16384;
  },

  async detectJava(): Promise<string[]> {
    if (isTauri()) return tauriInvoke<string[]>("detect_java");
    return [
      "C:\\Program Files\\Eclipse Adoptium\\jdk-21\\bin\\javaw.exe",
      "C:\\Program Files\\Java\\jdk-17\\bin\\javaw.exe",
    ];
  },

  async getProfiles(): Promise<LaunchProfile[]> {
    if (isTauri()) return tauriInvoke<LaunchProfile[]>("get_profiles");
    return DEFAULT_PROFILES;
  },

  async saveProfiles(profiles: LaunchProfile[]): Promise<void> {
    if (isTauri()) return tauriInvoke("save_profiles", { profiles });
  },

  async getAccounts(): Promise<Account[]> {
    if (isTauri()) return tauriInvoke<Account[]>("get_accounts");
    return DEFAULT_ACCOUNTS;
  },

  async saveAccounts(accounts: Account[]): Promise<void> {
    if (isTauri()) return tauriInvoke("save_accounts", { accounts });
  },

  async getSettings(): Promise<LauncherSettings> {
    if (isTauri()) return tauriInvoke<LauncherSettings>("get_settings");
    return DEFAULT_SETTINGS;
  },

  async saveSettings(settings: LauncherSettings): Promise<void> {
    if (isTauri()) return tauriInvoke("save_settings", { settings });
  },

  async searchMods(query: string, projectType = "mod"): Promise<ModrinthHit[]> {
    if (isTauri()) return tauriInvoke<ModrinthHit[]>("search_mods", { query, projectType });
    const res = await fetch(
      `https://api.modrinth.com/v2/search?query=${encodeURIComponent(query)}&limit=12&facets=[["project_type:${projectType}"]]`
    );
    const data = await res.json();
    return data.hits || [];
  },

  async getVersions(): Promise<{ id: string; type: string }[]> {
    if (isTauri()) return tauriInvoke<{ id: string; type: string }[]>("get_versions");
    const res = await fetch("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json");
    const data = await res.json();
    return (data.versions || []).slice(0, 30);
  },

  async openExternal(url: string): Promise<void> {
    if (isTauri()) return tauriInvoke("open_external", { url });
    window.open(url, "_blank", "noopener,noreferrer");
  },

  async installMod(
    projectId: string,
    title: string,
    gameDir: string,
    projectType = "mod"
  ): Promise<string> {
    if (isTauri()) {
      return tauriInvoke<string>("install_mod", {
        projectId,
        title,
        gameDir,
        projectType,
      });
    }
    return `Installed ${title} to ${gameDir}\\${projectType}s`;
  },

  async listInstalled(gameDir: string): Promise<[string, string][]> {
    if (isTauri()) return tauriInvoke<[string, string][]>("list_installed", { gameDir });
    return [];
  },

  async deleteInstalled(gameDir: string, folder: string, filename: string): Promise<void> {
    if (isTauri()) return tauriInvoke("delete_installed", { gameDir, folder, filename });
  },

  async stopMinecraft(): Promise<string> {
    if (isTauri()) return tauriInvoke<string>("stop_minecraft");
    return "Stopped Minecraft";
  },

  async loginMinecraftJava(): Promise<Account> {
    return tauriInvoke("login_minecraft_java");
  },

  async setDiscordRpc(details: string, state: string): Promise<void> {
    if (isTauri()) return tauriInvoke("set_discord_rpc", { details, state });
  },

  async exitApp(): Promise<void> {
    if (isTauri()) return tauriInvoke("exit_app");
    window.close();
  },

  async launchMinecraft(
    profile: LaunchProfile,
    account: Account,
    settings: LauncherSettings
  ): Promise<string> {
    if (isTauri()) {
      return tauriInvoke<string>("launch_minecraft", { profile, account, settings });
    }
    return `Prepared launch environment for ${profile.name} (${profile.version}) as ${account.username}`;
  },
};
