import React, { useEffect, useState } from "react";
import {
  Play,
  Layers,
  Sparkles,
  User,
  Settings,
  Terminal,
  Minus,
  Square,
  X,
  Zap,
  Cpu,
  HardDrive,
  Search,
  Plus,
  Trash2,
  Check,
  Download,
  Shield,
  Sliders,
  RefreshCw,
} from "lucide-react";
import { api } from "./api";
import { SkinViewer3D } from "./SkinViewer3D";
import {
  Account,
  LaunchProfile,
  LauncherSettings,
  LogEntry,
  ModrinthHit,
  NavTab,
} from "./types";

const COSMETICS = [
  { id: "cape-novo", name: "NOVO Cyber Cape", category: "Cape", enabled: true },
  { id: "wings-ice", name: "Crystal Ice Wings", category: "Wings", enabled: true },
  { id: "aura-blue", name: "Electric Blue Aura", category: "Particles", enabled: false },
  { id: "bandana-hzn", name: "Horizon Visor", category: "Hat", enabled: true },
];

const FEATURED_VERSIONS = [
  { id: "26.4", title: "Deep Freeze", bg: "linear-gradient(135deg, #061a3a 0%, #0ea5e9 55%, #020617 100%)" },
  { id: "26.3", title: "Wilderness Bound", bg: "linear-gradient(135deg, #1c1008 0%, #b45309 50%, #020617 100%)" },
  { id: "26.2", title: "Chaos Cubed", bg: "linear-gradient(135deg, #0c2d48 0%, #38bdf8 50%, #7c2d12 100%)" },
  { id: "26.1", title: "Tiny Takeover", bg: "linear-gradient(135deg, #14532d 0%, #ec4899 55%, #020617 100%)" },
  { id: "1.21", title: "Tricky Trials", bg: "linear-gradient(135deg, #431407 0%, #0f766e 55%, #020617 100%)" },
  { id: "1.8", title: "The Bountiful Update", bg: "linear-gradient(135deg, #082f49 0%, #06b6d4 55%, #020617 100%)" },
];

const NOVO_MODS = [
  { id: "fps-boost", name: "NOVO FPS Engine", desc: "Chunk & entity culling + memory optimizer", enabled: true },
  { id: "toggle-sprint", name: "ToggleSprint / Sneak", desc: "Persistent sprint state with HUD indicator", enabled: true },
  { id: "keystrokes", name: "Keystrokes HUD", desc: "Sharp boxy CPS & WASD overlay", enabled: true },
  { id: "freelook", name: "360° Freelook", desc: "Smooth camera rotation without turning", enabled: false },
  { id: "zoom", name: "OptiZoom Smooth", desc: "Cinematic scroll-adjustable zoom", enabled: true },
  { id: "hitboxes", name: "Custom Hitboxes", desc: "Neon cyan entity hitbox outlines", enabled: false },
];

export default function App() {
  const [tab, setTab] = useState<NavTab>("play");
  const [profiles, setProfiles] = useState<LaunchProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("novo-1.21.4");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [settings, setSettings] = useState<LauncherSettings | null>(null);
  const [systemRam, setSystemRam] = useState<number>(16384);
  const [javaList, setJavaList] = useState<string[]>([]);

  const [isLaunching, setIsLaunching] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [launchPercent, setLaunchPercent] = useState(0);
  const [launchStatus, setLaunchStatus] = useState("Ready to launch");

  const [modQuery, setModQuery] = useState("sodium");
  const [modSource, setModSource] = useState<"modrinth" | "curseforge">("modrinth");
  const [modType, setModType] = useState<"mod" | "shader" | "modpack" | "datapack">("mod");
  const [modResults, setModResults] = useState<ModrinthHit[]>([]);
  const [searchingMods, setSearchingMods] = useState(false);
  const [installedMods, setInstalledMods] = useState<Record<string, boolean>>({});
  const [installedFiles, setInstalledFiles] = useState<[string, string][]>([]);
  const [showInstalledMods, setShowInstalledMods] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [editingAccName, setEditingAccName] = useState("");
  const [deviceLogin, setDeviceLogin] = useState<{
    user_code: string;
    verification_uri: string;
    device_code: string;
  } | null>(null);
  const [copiedIp, setCopiedIp] = useState(false);
  const [mcVersions, setMcVersions] = useState<string[]>([
    "26.4",
    "26.3",
    "26.2",
    "26.1",
    "1.21.11",
    "1.21.4",
    "1.21.1",
    "1.21",
    "1.20.4",
    "1.20.3",
    "1.20.2",
    "1.20.1",
    "1.8",
  ]);

  const [fcMods, setFcMods] = useState(() => {
    try {
      const saved = localStorage.getItem("novo_fc_mods");
      return saved ? JSON.parse(saved) : NOVO_MODS;
    } catch {
      return NOVO_MODS;
    }
  });
  const [cosmetics, setCosmetics] = useState(() => {
    try {
      const saved = localStorage.getItem("novo_cosmetics");
      return saved ? JSON.parse(saved) : COSMETICS;
    } catch {
      return COSMETICS;
    }
  });

  const [newAccName, setNewAccName] = useState("");
  const [newInstName, setNewInstName] = useState("");
  const [newInstVer, setNewInstVer] = useState("1.21.4");
  const [newInstLoader, setNewInstLoader] = useState("novo-boost");
  const [showNewInst, setShowNewInst] = useState(false);

  const [logs, setLogs] = useState<LogEntry[]>([
    { id: "1", time: "12:20:01", level: "NOVO", text: "NOVO Launcher v1.0.0 initialized (Rust Core)" },
    { id: "2", time: "12:20:02", level: "INFO", text: "Loaded NOVO Boost & Competitive profiles" },
  ]);

  const addLog = (level: LogEntry["level"], text: string) => {
    const now = new Date().toTimeString().slice(0, 8);
    setLogs((prev) => [...prev.slice(-150), { id: String(Date.now() + Math.random()), time: now, level, text }]);
  };

  useEffect(() => {
    (async () => {
      const [p, a, s, ram, javas] = await Promise.all([
        api.getProfiles(),
        api.getAccounts(),
        api.getSettings(),
        api.getSystemRam(),
        api.detectJava(),
      ]);
      setProfiles(p);
      if (p.length > 0) setSelectedProfileId(p[0].id);
      setAccounts(a);
      setSettings(s);
      setSystemRam(ram);
      setJavaList(javas);
      if (s.discord_rpc) {
        api.setDiscordRpc("NOVO Launcher", "In Launcher Menu").catch(() => {});
      }
      api.getVersions().then((vs) => {
        const releases = vs.filter((v) => v.type === "release").map((v) => v.id);
        const featured = FEATURED_VERSIONS.map((f) => f.id);
        const merged = Array.from(new Set([...featured, ...releases, "1.21.1", "1.20.1"]));
        if (merged.length > 0) setMcVersions(merged);
      }).catch(() => {});
    })();

    let unlistenProgress: (() => void) | undefined;
    let unlistenExit: (() => void) | undefined;
    import("@tauri-apps/api/event").then(({ listen }) => {
      listen<{ stage: string; percent: number; message: string }>("launch-progress", (e) => {
        setLaunchPercent(e.payload.percent);
        setLaunchStatus(e.payload.message);
      }).then((fn) => {
        unlistenProgress = fn;
      });
      listen("game-exited", () => {
        setIsRunning(false);
        setLaunchStatus("Ready to launch");
      }).then((fn) => {
        unlistenExit = fn;
      });
    }).catch(() => {});

    return () => {
      if (unlistenProgress) unlistenProgress();
      if (unlistenExit) unlistenExit();
    };
  }, []);

  const activeProfile = profiles.find((p) => p.id === selectedProfileId) || profiles[0];
  const activeAccount = accounts.find((a) => a.active) || accounts[0];

  const handleWindowAction = async (action: "minimize" | "maximize" | "close") => {
    if (action === "close") {
      await api.exitApp();
      return;
    }
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      if (action === "minimize") await win.minimize();
      else if (action === "maximize") await win.toggleMaximize();
    } catch {
      // browser preview fallback
    }
  };

  const handleStartDrag = async (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      await getCurrentWindow().startDragging();
    } catch {
      // browser preview fallback
    }
  };

  const handleLaunch = async () => {
    if (!activeProfile || !activeAccount || !settings || isLaunching) return;
    setIsLaunching(true);
    setLaunchPercent(15);
    setLaunchStatus(`Preparing ${activeProfile.name}...`);
    addLog("NOVO", `Launching ${activeProfile.name} (${activeProfile.version}) as ${activeAccount.username}`);

    const steps = [
      { p: 40, msg: "Verifying libraries & FastClient natives..." },
      { p: 72, msg: "Applying JVM flags & allocating RAM..." },
      { p: 95, msg: "Booting Minecraft client..." },
    ];
    for (const st of steps) {
      await new Promise((r) => setTimeout(r, 280));
      setLaunchPercent(st.p);
      setLaunchStatus(st.msg);
    }

    try {
      const res = await api.launchMinecraft(activeProfile, activeAccount, settings);
      setLaunchPercent(100);
      setLaunchStatus(res);
      setIsRunning(true);
      addLog("INFO", res);
    } catch (err) {
      setLaunchStatus(`Launch error: ${String(err)}`);
      addLog("ERROR", String(err));
    } finally {
      setTimeout(() => {
        setIsLaunching(false);
        setLaunchPercent(0);
      }, 2200);
    }
  };

  const handleSearchMods = async (overrideType?: "mod" | "shader" | "modpack" | "datapack") => {
    if (!modQuery.trim()) return;
    setSearchingMods(true);
    const activeType = overrideType || modType;
    try {
      const hits = await api.searchMods(modQuery, activeType);
      setModResults(hits);
      addLog("INFO", `Modrinth ${activeType} search "${modQuery}" returned ${hits.length} results`);
    } catch (e) {
      addLog("ERROR", `Modrinth search failed: ${String(e)}`);
    } finally {
      setSearchingMods(false);
    }
  };

  const handleCreateInstance = async () => {
    if (!newInstName.trim()) return;
    const created: LaunchProfile = {
      id: `inst-${Date.now()}`,
      name: newInstName.trim(),
      version: newInstVer,
      loader: newInstLoader,
      ram_mb: settings?.default_ram_mb || 4096,
      jvm_args: "-XX:+UseG1GC -XX:+ParallelRefProcEnabled",
      game_dir: activeProfile?.game_dir || "C:\\Users\\Player\\AppData\\Roaming\\.minecraft",
      resolution_w: 1280,
      resolution_h: 720,
      fullscreen: false,
      last_played: "Never",
      playtime_mins: 0,
    };
    const next = [created, ...profiles];
    setProfiles(next);
    setSelectedProfileId(created.id);
    setNewInstName("");
    setShowNewInst(false);
    await api.saveProfiles(next);
    addLog("NOVO", `Created instance "${created.name}" (${created.version})`);
  };

  const handleDeleteInstance = async (id: string) => {
    if (profiles.length <= 1) return;
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    if (selectedProfileId === id) setSelectedProfileId(next[0].id);
    await api.saveProfiles(next);
  };

  const handleAddAccount = async () => {
    if (!newAccName.trim()) return;
    const next = accounts.map((a) => ({ ...a, active: false }));
    next.push({
      id: `acc-${Date.now()}`,
      username: newAccName.trim(),
      account_type: "offline",
      uuid: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      active: true,
    });
    setAccounts(next);
    setNewAccName("");
    await api.saveAccounts(next);
    addLog("INFO", `Switched active account to ${next[next.length - 1].username}`);
  };

  const handleSelectAccount = async (id: string) => {
    const next = accounts.map((a) => ({ ...a, active: a.id === id }));
    setAccounts(next);
    await api.saveAccounts(next);
  };

  const updateSettings = async (patch: Partial<LauncherSettings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    await api.saveSettings(next);
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "play", label: "PLAY", icon: <Play size={16} /> },
    { id: "instances", label: "INSTANCES", icon: <Layers size={16} /> },
    { id: "mods", label: "MODS & HUD", icon: <Sparkles size={16} /> },
    { id: "accounts", label: "ACCOUNTS", icon: <User size={16} /> },
    { id: "settings", label: "SETTINGS", icon: <Settings size={16} /> },
    { id: "console", label: "CONSOLE", icon: <Terminal size={16} /> },
  ];

  return (
    <div className="novo-shell" onContextMenu={(e) => e.preventDefault()}>
      <div className="novo-grid-bg" />

      {/* Custom Frameless Titlebar */}
      <header
        data-tauri-drag-region
        onMouseDown={handleStartDrag}
        className="relative z-10 h-11 px-4 flex items-center justify-between border-b border-sky-400/20 bg-slate-950/75 backdrop-blur-md cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-3 pointer-events-none">
          <img
            src="/novo-logo.png"
            alt="NOVO"
            className="w-6 h-6 object-contain drop-shadow-[0_0_10px_rgba(56,189,248,0.8)]"
          />
          <span className="font-display text-sm font-bold tracking-[0.22em] text-sky-100">
            NOVO <span className="text-sky-400">LAUNCHER</span>
          </span>
          <span className="text-[10px] font-mono-code px-2 py-0.5 bg-sky-500/15 border border-sky-400/30 text-sky-300 rounded-[2px]">
            RUST CORE v1.0
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => handleWindowAction("minimize")}
            className="w-8 h-7 flex items-center justify-center text-sky-200/70 hover:text-white hover:bg-sky-500/20 rounded-[2px] transition"
            title="Minimize"
          >
            <Minus size={14} />
          </button>
          <button
            onClick={() => handleWindowAction("maximize")}
            className="w-8 h-7 flex items-center justify-center text-sky-200/70 hover:text-white hover:bg-sky-500/20 rounded-[2px] transition"
            title="Maximize"
          >
            <Square size={12} />
          </button>
          <button
            onClick={() => handleWindowAction("close")}
            className="w-8 h-7 flex items-center justify-center text-sky-200/70 hover:text-white hover:bg-red-500/70 rounded-[2px] transition"
            title="Close"
          >
            <X size={14} />
          </button>
        </div>
      </header>

      {/* Main Body */}
      <div className="relative z-10 flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-56 border-r border-sky-400/20 bg-slate-950/60 backdrop-blur-xl flex flex-col justify-between p-3">
          <nav className="flex flex-col gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`nav-item flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold tracking-wider text-left ${
                  tab === item.id ? "active" : "text-slate-400"
                }`}
              >
                <span className={tab === item.id ? "text-sky-400" : "text-slate-400"}>
                  {item.icon}
                </span>
                {item.label}
              </button>
            ))}
          </nav>

          {/* 3D Skin Viewer + Active Account Mini Card */}
          <div className="flex flex-col gap-2">
            <SkinViewer3D username={activeAccount?.username || "Steve"} />
            <div
              onClick={() => setTab("accounts")}
              className="glass-card-interactive p-2.5 flex items-center gap-3 cursor-pointer"
            >
            <img
              src={`https://mc-heads.net/avatar/${activeAccount?.username || "Steve"}/36`}
              alt="avatar"
              className="w-9 h-9 rounded-[2px] border border-sky-400/40"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-sky-50 truncate">
                {activeAccount?.username || "Guest"}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-sky-300/80 uppercase font-mono-code">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 status-dot-glow" />
                {activeAccount?.account_type || "offline"}
              </div>
            </div>
          </div>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-6">
          {/* PLAY TAB */}
          {tab === "play" && (
            <div className="max-w-5xl mx-auto flex flex-col gap-5">
              {/* Hero Banner */}
              <div className="glass-box p-7 relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-72 bg-gradient-to-l from-sky-500/15 to-transparent pointer-events-none" />
                <div className="flex items-center justify-between gap-6">
                  <div>
                    <h1 className="font-display text-3xl font-extrabold tracking-wide text-white mb-2">
                      {activeProfile?.name || "NOVO Boost 1.21.4"}
                    </h1>
                    <p className="text-sm text-slate-300 max-w-xl">
                      Optimized Rust-powered Minecraft runtime with low-latency JVM flags, built-in
                      FPS booster, and sharp glassmorphic HUD.
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <div className="flex items-center gap-2">
                      {isRunning && (
                        <button
                          onClick={async () => {
                            const msg = await api.stopMinecraft();
                            setIsRunning(false);
                            setLaunchStatus(msg);
                            addLog("NOVO", msg);
                          }}
                          className="px-5 py-4 text-xs font-display font-bold bg-red-500/20 border border-red-400/60 text-red-300 hover:bg-red-500/40 rounded-[2px] transition"
                        >
                          STOP
                        </button>
                      )}
                      <button
                        onClick={handleLaunch}
                        disabled={isLaunching || isRunning}
                        className="btn-launch px-10 py-4 text-sm font-display flex items-center gap-3"
                      >
                        <Play size={18} className="fill-slate-950" />
                        {isRunning ? "PLAYING" : isLaunching ? "LAUNCHING..." : "LAUNCH GAME"}
                      </button>
                    </div>
                    <span className="text-[11px] font-mono-code text-sky-300/80">
                      {launchStatus}
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                {isLaunching && (
                  <div className="mt-5 w-full h-1.5 bg-slate-900/90 border border-sky-400/20 rounded-[1px] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-300 shadow-[0_0_12px_#38bdf8] transition-all duration-300"
                      style={{ width: `${launchPercent}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Quick Stats Row */}
              <div className="grid grid-cols-3 gap-4">
                <div className="glass-card-interactive p-4 flex items-center gap-4">
                  <div className="w-10 h-10 bg-sky-500/15 border border-sky-400/30 rounded-[2px] flex items-center justify-center text-sky-400">
                    <Layers size={20} />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono-code text-slate-400">VERSION & LOADER</div>
                    <div className="text-sm font-bold text-white">
                      {activeProfile?.version} • {activeProfile?.loader.toUpperCase()}
                    </div>
                  </div>
                </div>

                <div className="glass-card-interactive p-4 flex items-center gap-4">
                  <div className="w-10 h-10 bg-sky-500/15 border border-sky-400/30 rounded-[2px] flex items-center justify-center text-sky-400">
                    <Cpu size={20} />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono-code text-slate-400">ALLOCATED RAM</div>
                    <div className="text-sm font-bold text-white">
                      {activeProfile?.ram_mb} MB / {systemRam} MB
                    </div>
                  </div>
                </div>

                <div className="glass-card-interactive p-4 flex items-center gap-4">
                  <div className="w-10 h-10 bg-sky-500/15 border border-sky-400/30 rounded-[2px] flex items-center justify-center text-sky-400">
                    <Shield size={20} />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono-code text-slate-400">FPS BOOST</div>
                    <div className="text-sm font-bold text-sky-300">
                      {settings?.fastclient_fps_boost ? "ACTIVE (HIGH)" : "STANDARD"}
                    </div>
                  </div>
                </div>
              </div>

              {/* NOVO MC Server Promotion */}
              <div className="glass-box p-5 flex items-center justify-between gap-4 border-sky-400/40">
                <div className="flex items-center gap-4">
                  <img
                    src="/novo-logo.png"
                    alt="NOVO MC"
                    className="w-12 h-12 object-contain drop-shadow-[0_0_14px_rgba(56,189,248,0.75)]"
                  />
                  <div>
                    <div className="text-[10px] font-mono-code text-sky-300 uppercase tracking-widest">
                      OFFICIAL PARTNER SERVER
                    </div>
                    <h2 className="font-display text-lg font-bold text-white">NOVO MC NETWORK</h2>
                    <div className="flex items-center gap-3 mt-1 text-xs font-mono-code text-sky-200">
                      <span>JAVA IP: <strong className="text-sky-400">play.novomc.fun</strong></span>
                      <span className="text-slate-500">|</span>
                      <span>BEDROCK PORT: <strong className="text-sky-400">25597</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText("play.novomc.fun");
                      setCopiedIp(true);
                      setTimeout(() => setCopiedIp(false), 1800);
                    }}
                    className="btn-glass px-3.5 py-2 text-xs font-bold"
                  >
                    {copiedIp ? "COPIED IP!" : "COPY IP"}
                  </button>
                  <button
                    onClick={() => api.openExternal("https://dsc.gg/novomcindia/")}
                    className="btn-glass px-3.5 py-2 text-xs font-bold"
                  >
                    DISCORD
                  </button>
                  <button
                    onClick={() => api.openExternal("https://store.novomc.fun/")}
                    className="btn-launch px-4 py-2 text-xs font-display"
                  >
                    STORE
                  </button>
                </div>
              </div>

              {/* Quick Profile Switcher */}
              <div className="glass-box p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-xs font-bold tracking-widest text-sky-300">
                    QUICK LAUNCH PROFILES
                  </h2>
                  <button
                    onClick={() => setTab("instances")}
                    className="btn-glass px-3 py-1.5 text-xs font-semibold"
                  >
                    Manage All
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {profiles.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => setSelectedProfileId(p.id)}
                      className={`glass-card-interactive p-3.5 cursor-pointer ${
                        p.id === selectedProfileId
                          ? "border-sky-400 bg-sky-500/15 shadow-[0_0_18px_rgba(56,189,248,0.22)]"
                          : ""
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-white truncate">{p.name}</span>
                        {p.id === selectedProfileId && (
                          <Check size={14} className="text-sky-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] font-mono-code text-sky-300/80">
                        {p.version} • {p.loader}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* INSTANCES TAB */}
          {tab === "instances" && (
            <div className="max-w-5xl mx-auto flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display text-xl font-bold tracking-wider text-white">
                    INSTANCES & PROFILES
                  </h1>
                  <p className="text-xs text-slate-400">
                    Create, configure, and launch isolated Minecraft environments.
                  </p>
                </div>
                <button
                  onClick={() => setShowNewInst(!showNewInst)}
                  className="btn-launch px-4 py-2 text-xs flex items-center gap-2"
                >
                  <Plus size={15} /> NEW INSTANCE
                </button>
              </div>

              {showNewInst && (
                <div className="glass-box p-4 grid grid-cols-4 gap-3 items-end">
                  <div>
                    <label className="block text-[10px] font-mono-code text-sky-300 mb-1">NAME</label>
                    <input
                      value={newInstName}
                      onChange={(e) => setNewInstName(e.target.value)}
                      placeholder="e.g. Bedwars 1.8.9"
                      className="novo-input w-full px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono-code text-sky-300 mb-1">VERSION</label>
                    <select
                      value={newInstVer}
                      onChange={(e) => setNewInstVer(e.target.value)}
                      className="novo-input w-full px-3 py-2 text-xs"
                    >
                      {mcVersions.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono-code text-sky-300 mb-1">LOADER</label>
                    <select
                      value={newInstLoader}
                      onChange={(e) => setNewInstLoader(e.target.value)}
                      className="novo-input w-full px-3 py-2 text-xs"
                    >
                      <option value="novo-boost">NOVO Boost</option>
                      <option value="fabric">Fabric</option>
                      <option value="forge">Forge</option>
                      <option value="optifine">OptiFine</option>
                      <option value="vanilla">Vanilla</option>
                    </select>
                  </div>
                  <button onClick={handleCreateInstance} className="btn-glass py-2 text-xs font-bold">
                    CREATE
                  </button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                {FEATURED_VERSIONS.map((fv) => (
                  <div
                    key={fv.id}
                    onClick={() => {
                      setNewInstVer(fv.id);
                      setNewInstName(`NOVO ${fv.title}`);
                      setShowNewInst(true);
                    }}
                    style={{ background: fv.bg }}
                    className="glass-card-interactive h-28 p-4 flex flex-col justify-end cursor-pointer relative overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none" />
                    <div className="relative z-10">
                      <div className="font-display text-lg font-extrabold text-white leading-tight">
                        {fv.id}
                      </div>
                      <div className="text-xs text-sky-200/90 font-medium">{fv.title}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4">
                {profiles.map((p) => (
                  <div key={p.id} className="glass-card-interactive p-4 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="inline-block text-[10px] font-mono-code px-2 py-0.5 bg-sky-500/15 border border-sky-400/30 text-sky-300 rounded-[2px] mb-2">
                          {p.loader.toUpperCase()} • {p.version}
                        </span>
                        <h3 className="text-base font-bold text-white">{p.name}</h3>
                        <p className="text-[11px] font-mono-code text-slate-400 mt-1">
                          RAM: {p.ram_mb} MB • {p.resolution_w}x{p.resolution_h}
                        </p>
                      </div>
                      <button
                        onClick={() => handleDeleteInstance(p.id)}
                        className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-[2px] transition"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-sky-400/15">
                      <span className="text-[11px] text-slate-400">
                        Last played: {p.last_played || "Never"}
                      </span>
                      <button
                        onClick={() => {
                          setSelectedProfileId(p.id);
                          setTab("play");
                        }}
                        className="btn-glass px-4 py-1.5 text-xs font-semibold"
                      >
                        Select
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODS & HUD TAB */}
          {tab === "mods" && (
            <div className="max-w-5xl mx-auto flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display text-xl font-bold tracking-wider text-white">
                    NOVO MODS & COSMETICS
                  </h1>
                  <p className="text-xs text-slate-400">
                    Toggle built-in client modules, cosmetics, or install from Modrinth & CurseForge.
                  </p>
                </div>
                <button
                  onClick={() => api.openExternal(`${activeProfile?.game_dir || ""}\\mods`)}
                  className="btn-glass px-4 py-2 text-xs font-semibold"
                >
                  OPEN MODS FOLDER
                </button>
              </div>

              {/* Built-in FastClient Modules */}
              <div className="glass-box p-5">
                <h2 className="font-display text-xs font-bold tracking-widest text-sky-300 mb-3">
                  BUILT-IN CLIENT MODULES
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  {fcMods.map((m: typeof NOVO_MODS[number]) => (
                    <div
                      key={m.id}
                      onClick={() =>
                        setFcMods((prev: typeof NOVO_MODS) => {
                          const next = prev.map((x) =>
                            x.id === m.id ? { ...x, enabled: !x.enabled } : x
                          );
                          localStorage.setItem("novo_fc_mods", JSON.stringify(next));
                          addLog("NOVO", `${m.name}: ${!m.enabled ? "ENABLED" : "DISABLED"}`);
                          return next;
                        })
                      }
                      className={`glass-card-interactive p-3.5 cursor-pointer flex flex-col justify-between gap-2 ${
                        m.enabled ? "border-sky-400/60 bg-sky-500/10" : "opacity-70"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{m.name}</span>
                        <span
                          className={`text-[10px] font-mono-code px-1.5 py-0.5 rounded-[2px] ${
                            m.enabled
                              ? "bg-sky-400 text-slate-950 font-bold"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {m.enabled ? "ON" : "OFF"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{m.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Cosmetics */}
              <div className="glass-box p-5">
                <h2 className="font-display text-xs font-bold tracking-widest text-sky-300 mb-3">
                  NOVO COSMETICS
                </h2>
                <div className="grid grid-cols-4 gap-3">
                  {cosmetics.map((c: typeof COSMETICS[number]) => (
                    <div
                      key={c.id}
                      onClick={() =>
                        setCosmetics((prev: typeof COSMETICS) => {
                          const next = prev.map((x) =>
                            x.id === c.id ? { ...x, enabled: !x.enabled } : x
                          );
                          localStorage.setItem("novo_cosmetics", JSON.stringify(next));
                          addLog("NOVO", `Cosmetic ${c.name}: ${!c.enabled ? "EQUIPPED" : "UNEQUIPPED"}`);
                          return next;
                        })
                      }
                      className={`glass-card-interactive p-3 cursor-pointer ${
                        c.enabled ? "border-sky-400/60 bg-sky-500/10" : "opacity-70"
                      }`}
                    >
                      <div className="text-[10px] font-mono-code text-sky-300">{c.category}</div>
                      <div className="text-xs font-bold text-white mt-0.5">{c.name}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modrinth & CurseForge Browser */}
              <div className="glass-box p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <h2 className="font-display text-xs font-bold tracking-widest text-sky-300">
                      MOD BROWSER
                    </h2>
                    <div className="flex gap-1">
                      {(["modrinth", "curseforge"] as const).map((src) => (
                        <button
                          key={src}
                          onClick={() => setModSource(src)}
                          className={`px-2 py-0.5 text-[10px] font-mono-code uppercase rounded-[2px] border transition ${
                            modSource === src
                              ? "bg-sky-500/30 text-sky-200 border-sky-400 font-bold"
                              : "bg-slate-900/60 text-slate-400 border-sky-400/15"
                          }`}
                        >
                          {src}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {(["mod", "shader", "modpack", "datapack"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          setShowInstalledMods(false);
                          setModType(t);
                          handleSearchMods(t);
                        }}
                        className={`px-2.5 py-1 text-[10px] font-mono-code uppercase rounded-[2px] border transition ${
                          !showInstalledMods && modType === t
                            ? "bg-sky-400 text-slate-950 border-sky-300 font-bold"
                            : "bg-slate-900/60 text-slate-300 border-sky-400/20 hover:border-sky-400/50"
                        }`}
                      >
                        {t}s
                      </button>
                    ))}
                    <button
                      onClick={async () => {
                        setShowInstalledMods(true);
                        const list = await api.listInstalled(activeProfile?.game_dir || "");
                        setInstalledFiles(list);
                      }}
                      className={`px-2.5 py-1 text-[10px] font-mono-code uppercase rounded-[2px] border transition ${
                        showInstalledMods
                          ? "bg-emerald-400 text-slate-950 border-emerald-300 font-bold"
                          : "bg-slate-900/60 text-emerald-300 border-emerald-400/30 hover:border-emerald-400/60"
                      }`}
                    >
                      INSTALLED
                    </button>
                  </div>
                </div>
                <div className="flex gap-2 mb-4">
                  <input
                    value={modQuery}
                    onChange={(e) => setModQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearchMods()}
                    placeholder={`Search Modrinth ${modType}s...`}
                    className="novo-input flex-1 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => {
                      if (modSource === "curseforge") {
                        api.openExternal(
                          `https://www.curseforge.com/minecraft/search?search=${encodeURIComponent(modQuery)}`
                        );
                        addLog("NOVO", `Opened CurseForge search for "${modQuery}"`);
                      } else {
                        handleSearchMods();
                      }
                    }}
                    disabled={searchingMods}
                    className="btn-launch px-5 py-2 text-xs flex items-center gap-2"
                  >
                    <Search size={14} /> {searchingMods ? "SEARCHING..." : "SEARCH"}
                  </button>
                </div>

                {showInstalledMods ? (
                  <div className="grid grid-cols-2 gap-3">
                    {installedFiles.length === 0 ? (
                      <div className="col-span-2 text-xs text-slate-400 py-4 text-center">
                        No installed mods, shaders, modpacks, or datapacks found in {activeProfile?.game_dir}.
                      </div>
                    ) : (
                      installedFiles.map(([folder, file], i) => (
                        <div key={i} className="glass-card-interactive p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-mono-code uppercase text-sky-400">{folder}</span>
                            <div className="text-xs font-bold text-white truncate">{file}</div>
                          </div>
                          <button
                            onClick={async () => {
                              await api.deleteInstalled(activeProfile?.game_dir || "", folder, file);
                              setInstalledFiles((prev) => prev.filter((_, idx) => idx !== i));
                              addLog("NOVO", `Deleted ${folder}/${file}`);
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-[2px] transition shrink-0"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {modResults.map((hit) => (
                      <div key={hit.project_id} className="glass-card-interactive p-3 flex items-center gap-3">
                        <img
                          src={hit.icon_url || "https://modrinth.com/favicon.ico"}
                          alt={hit.title}
                          className="w-10 h-10 rounded-[2px] border border-sky-400/30 object-cover bg-slate-900"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-white truncate">{hit.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">{hit.description}</div>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              const msg = await api.installMod(
                                hit.project_id,
                                hit.title,
                                activeProfile?.game_dir || "",
                                modType
                              );
                              setInstalledMods((prev) => ({ ...prev, [hit.project_id]: true }));
                              addLog("NOVO", msg);
                            } catch (err) {
                              addLog("ERROR", String(err));
                            }
                          }}
                          className="btn-glass px-2.5 py-2 text-[11px] font-bold flex items-center gap-1"
                          title="Install"
                        >
                          {installedMods[hit.project_id] ? (
                            <>
                              <Check size={14} className="text-emerald-400" /> INSTALLED
                            </>
                          ) : (
                            <Download size={14} />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACCOUNTS TAB */}
          {tab === "accounts" && (
            <div className="max-w-4xl mx-auto flex flex-col gap-5">
              <div>
                <h1 className="font-display text-xl font-bold tracking-wider text-white">
                  ACCOUNTS
                </h1>
                <p className="text-xs text-slate-400">
                  Manage Microsoft & Offline accounts with instant switching.
                </p>
              </div>

              <div className="glass-box p-4 flex gap-3">
                <input
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddAccount()}
                  placeholder="Enter offline username..."
                  className="novo-input flex-1 px-3 py-2 text-xs"
                />
                <button onClick={handleAddAccount} className="btn-launch px-5 py-2 text-xs">
                  ADD OFFLINE
                </button>
                <button
                  onClick={async () => {
                    try {
                      addLog("NOVO", "Opening Microsoft login window...");
                      const acc = await api.loginMinecraftJava();
                      const updated = await api.getAccounts();
                      setAccounts(updated);
                      addLog("NOVO", `Signed in with official Minecraft account: ${acc.username}`);
                    } catch (err) {
                      addLog("ERROR", String(err));
                      alert(`Minecraft Login Error: ${String(err)}`);
                    }
                  }}
                  className="btn-glass px-4 py-2 text-xs font-semibold"
                >
                  MINECRAFT JAVA LOGIN
                </button>
                <button
                  onClick={() => {
                    api.openExternal("https://dsc.gg/novomcindia/");
                    api.setDiscordRpc("NOVO Launcher", "Playing on NOVO MC").catch(() => {});
                    addLog("NOVO", "Opened NOVO MC Discord invite & synced Discord Rich Presence");
                  }}
                  className="btn-glass px-4 py-2 text-xs font-semibold"
                >
                  DISCORD LOGIN
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {FEATURED_VERSIONS.map((fv) => (
                  <div
                    key={fv.id}
                    onClick={() => {
                      setNewInstVer(fv.id);
                      setNewInstName(`NOVO ${fv.title}`);
                      setShowNewInst(true);
                    }}
                    style={{ background: fv.bg }}
                    className="glass-card-interactive h-28 p-4 flex flex-col justify-end cursor-pointer relative overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none" />
                    <div className="relative z-10">
                      <div className="font-display text-lg font-extrabold text-white leading-tight">
                        {fv.id}
                      </div>
                      <div className="text-xs text-sky-200/90 font-medium">{fv.title}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    onClick={() => handleSelectAccount(acc.id)}
                    className={`glass-card-interactive p-4 flex items-center gap-4 cursor-pointer ${
                      acc.active ? "border-sky-400 bg-sky-500/15" : ""
                    }`}
                  >
                    <img
                      src={`https://mc-heads.net/avatar/${acc.username}/48`}
                      alt={acc.username}
                      className="w-12 h-12 rounded-[2px] border border-sky-400/40"
                    />
                    <div className="flex-1 min-w-0">
                      {editingAccId === acc.id ? (
                        <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            value={editingAccName}
                            onChange={(e) => setEditingAccName(e.target.value)}
                            className="novo-input px-2 py-1 text-xs w-full"
                          />
                          <button
                            onClick={async () => {
                              if (!editingAccName.trim()) return;
                              const next = accounts.map((a) =>
                                a.id === acc.id ? { ...a, username: editingAccName.trim() } : a
                              );
                              setAccounts(next);
                              setEditingAccId(null);
                              await api.saveAccounts(next);
                            }}
                            className="btn-glass px-2 py-1 text-[10px] font-bold"
                          >
                            SAVE
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="text-sm font-bold text-white truncate">{acc.username}</div>
                          <div className="text-[11px] font-mono-code text-sky-300 uppercase">
                            {acc.account_type}
                          </div>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {acc.active && (
                        <span className="text-[10px] font-mono-code px-2 py-1 bg-sky-400 text-slate-950 font-bold rounded-[2px]">
                          ACTIVE
                        </span>
                      )}
                      {acc.account_type === "offline" && (
                        <button
                          onClick={() => {
                            setEditingAccId(acc.id);
                            setEditingAccName(acc.username);
                          }}
                          className="btn-glass px-2 py-1 text-[10px] font-bold"
                        >
                          EDIT
                        </button>
                      )}
                      {accounts.length > 1 && (
                        <button
                          onClick={async () => {
                            const next = accounts.filter((a) => a.id !== acc.id);
                            if (acc.active && next.length > 0) next[0].active = true;
                            setAccounts(next);
                            await api.saveAccounts(next);
                          }}
                          className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-[2px] transition"
                          title="Delete Account"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS TAB */}
          {tab === "settings" && settings && (
            <div className="max-w-4xl mx-auto flex flex-col gap-5">
              <div>
                <h1 className="font-display text-xl font-bold tracking-wider text-white">
                  LAUNCHER SETTINGS
                </h1>
                <p className="text-xs text-slate-400">
                  Configure Java runtime, memory allocation, and glassmorphism appearance.
                </p>
              </div>

              <div className="glass-box p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-sky-300">
                  <HardDrive size={15} /> JAVA & MEMORY
                </div>

                <div className="glass-card-interactive p-3 flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-mono-code text-slate-400">JAVA RUNTIME (AUTO-DETECTED)</div>
                    <div className="text-xs font-mono-code text-sky-300 truncate max-w-xl">
                      {settings.java_path}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-code px-2 py-1 bg-sky-500/15 border border-sky-400/30 text-sky-300 rounded-[2px]">
                    AUTO
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-mono-code text-slate-400">DEFAULT RAM ALLOCATION</span>
                    <span className="font-mono-code text-sky-300 font-bold">
                      {settings.default_ram_mb} MB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1024}
                    max={Math.min(systemRam, 16384)}
                    step={512}
                    value={settings.default_ram_mb}
                    onChange={(e) => updateSettings({ default_ram_mb: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </div>
              </div>

              <div className="glass-box p-5 flex flex-col gap-3">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-sky-300">
                  <Sliders size={15} /> CLIENT & PERFORMANCE
                </div>

                {[
                  {
                    key: "fastclient_fps_boost" as const,
                    label: "FastClient FPS Boost Engine",
                    desc: "Injects optimized JVM GC flags and chunk culling",
                  },
                  {
                    key: "discord_rpc" as const,
                    label: "Discord Rich Presence",
                    desc: "Show active Minecraft version & server in Discord",
                  },
                  {
                    key: "close_on_launch" as const,
                    label: "Close Launcher on Game Start",
                    desc: "Frees background memory while playing",
                  },
                ].map((opt) => (
                  <div
                    key={opt.key}
                    onClick={() => updateSettings({ [opt.key]: !settings[opt.key] })}
                    className="glass-card-interactive p-3.5 flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{opt.label}</div>
                      <div className="text-[11px] text-slate-400">{opt.desc}</div>
                    </div>
                    <span
                      className={`text-[10px] font-mono-code px-2.5 py-1 rounded-[2px] ${
                        settings[opt.key]
                          ? "bg-sky-400 text-slate-950 font-bold"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {settings[opt.key] ? "ENABLED" : "DISABLED"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CONSOLE TAB */}
          {tab === "console" && (
            <div className="max-w-5xl mx-auto h-full flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-xl font-bold tracking-wider text-white">
                  LIVE CONSOLE
                </h1>
                <button
                  onClick={() => setLogs([])}
                  className="btn-glass px-3 py-1.5 text-xs font-semibold"
                >
                  Clear Logs
                </button>
              </div>
              <div className="glass-box flex-1 p-4 font-mono-code text-xs overflow-y-auto flex flex-col gap-1.5">
                {logs.map((l) => (
                  <div key={l.id} className="flex gap-3">
                    <span className="text-slate-500 shrink-0">[{l.time}]</span>
                    <span
                      className={`shrink-0 font-bold ${
                        l.level === "ERROR"
                          ? "text-red-400"
                          : l.level === "WARN"
                          ? "text-amber-300"
                          : l.level === "NOVO"
                          ? "text-sky-400"
                          : "text-emerald-400"
                      }`}
                    >
                      [{l.level}]
                    </span>
                    <span className="text-slate-200 break-all">{l.text}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
