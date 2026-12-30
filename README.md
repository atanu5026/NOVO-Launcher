<div align="center">
  <img src="public/novo-logo.png" alt="NOVO Launcher Logo" width="110" />
  <h1>⚡ NOVO LAUNCHER</h1>
  <p><strong>Next-Gen Rust-Powered Minecraft Launcher • Black & Lightning Blue Glassmorphic UI</strong></p>

  ![Rust](https://img.shields.io/badge/Backend-Rust%20%2B%20Tauri%20v2-00d4ff?style=for-the-badge&logo=rust&logoColor=white)
  ![React](https://img.shields.io/badge/UI-React%20%2B%20TypeScript-000000?style=for-the-badge&logo=react&logoColor=00d4ff)
  ![Minecraft](https://img.shields.io/badge/Minecraft-1.20.1%20--%201.21.11-00d4ff?style=for-the-badge)
</div>

---

## ✨ Features

- **⚡ Rust Core Engine**: Built with Tauri v2 & Rust for instant startup, low memory footprint, and fast downloads.
- **🪟 Sharp Boxy Glassmorphism**: Pure black (`#000000`) & lightning blue (`#00d4ff`) frosted-glass UI with smooth hover glows and animations.
- **🚀 200+ FPS Optimization Pack**: Automatically installs **Fabric Loader** + **Fabric API, Sodium, Lithium, FerriteCore, Krypton, Iris Shaders, Mod Menu, Simple Voice Chat, Placeholder API, and Essential** matched to your exact Minecraft version.
- **🧊 3D Rotatable Skin Viewer**: Interactive 3D Minecraft character preview in the sidebar—drag with your mouse to rotate.
- **🔐 Official Minecraft Java Login**: Secure Microsoft OAuth2 → Xbox Live → XSTS → Minecraft Services authentication (no passwords stored) + Offline account support.
- **📦 Modrinth & CurseForge Browser**: Search and install **Mods, Shaders, Modpacks, and Datapacks** directly into their proper folders (`mods/`, `shaderpacks/`, `modpacks/`, `datapacks/`).
- **🌐 NOVO MC Network Built-In**: Automatically keeps `play.novomc.fun` (Bedrock Port `25597`) at the top of Multiplayer.
- **🎮 Discord Rich Presence**: Displays **NOVO Launcher** activity on your Discord profile when Discord is open.

---

## 🚀 How to Use

1. **Download & Install**: Run the `NOVO Launcher` `.exe` or `.msi` installer.
2. **Sign In**: Open the **Accounts** tab and click **MINECRAFT JAVA LOGIN** to sign in with your official Microsoft account (or add an offline profile).
3. **Pick or Create an Instance**: Choose **NOVO Boost 1.21.4**, **NOVO Competitive 1.21.1**, **NOVO PvP 1.20.4**, or create your own in **Instances**.
4. **Click `LAUNCH GAME`**:
   - Automatically detects or installs **Java 21** if missing.
   - Downloads Minecraft libraries, assets, Fabric Loader, and the 10-mod FPS pack.
   - Launches Minecraft at `1920x1080` with optimized G1GC flags.

---

## 🛠️ Build From Source

```powershell
# 1. Install frontend dependencies
npm.cmd install

# 2. Run in development mode
npm.cmd run tauri dev

# 3. Build release .exe & .msi installers
npm.cmd run tauri build
```

---

<div align="center">
  <strong>NOVO MC Network</strong> • Java IP: <code>play.novomc.fun</code> • Bedrock Port: <code>25597</code><br/>
  <a href="https://dsc.gg/novomcindia/">Discord Server</a> • <a href="https://store.novomc.fun/">Store</a>
</div>
