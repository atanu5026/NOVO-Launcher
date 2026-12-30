export type NavTab = "play" | "instances" | "mods" | "accounts" | "settings" | "console";

export interface LaunchProfile {
  id: string;
  name: string;
  version: string;
  loader: "vanilla" | "fabric" | "forge" | "optifine" | "novo-boost" | string;
  ram_mb: number;
  jvm_args: string;
  game_dir: string;
  resolution_w: number;
  resolution_h: number;
  fullscreen: boolean;
  last_played?: string | null;
  playtime_mins: number;
}

export interface Account {
  id: string;
  username: string;
  account_type: "microsoft" | "offline" | string;
  uuid: string;
  access_token?: string | null;
  active: boolean;
}

export interface LauncherSettings {
  java_path: string;
  default_ram_mb: number;
  close_on_launch: boolean;
  show_console: boolean;
  blur_intensity: number;
  glow_intensity: number;
  fastclient_fps_boost: boolean;
  discord_rpc: boolean;
}

export interface ModrinthHit {
  project_id: string;
  slug: string;
  title: string;
  description: string;
  downloads: number;
  icon_url?: string | null;
  author: string;
  categories: string[];
}

export interface LaunchProgressEvent {
  stage: string;
  percent: number;
  message: string;
}

export interface LogEntry {
  id: string;
  time: string;
  level: "INFO" | "WARN" | "ERROR" | "NOVO";
  text: string;
}
