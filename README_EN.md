# Decky-Galgame-cuNNy

[简体中文](README.md) | [日本語](README_JA.md) | English

Magpie-like neural network upscaling on SteamOS, making it easy to enable super-resolution when playing Visual Novels (Galgames)

Through the Decky Loader plugin and a custom gamescope build with the CuNNy-4x16-NVL shader, low-resolution Visual Novels (720p / 1080p) are upscaled in real time and automatically adapted to your current display resolution (supporting 4K / 2K / 1080p external monitors and Steam Deck)

---

# Features

- Read-Only Filesystem Friendly: All runtime files are installed in the user directory (~/.local/bin), requiring no unlocking of the read-only partition and remaining unaffected by SteamOS system updates
- Gaming Mode and Non-Steam Game Support: The launch script automatically handles nested gamescope environment variables and xprop window tags, resolving black screen or missing audio issues for Non-Steam games in Gaming Mode
- Automatic Output Resolution Adaptation: Dynamically detects the active display resolution on launch (prioritizing external displays and automatically adapting to 1280x800 in handheld mode) with no manual script edits required
- Built-in Detection for 40+ Visual Novel Engines and Graphics APIs: Automatically scans the game directory to identify the engine and DirectX version (DDraw / D3D8 / D3D9 / D3D11, etc.), recommending whether to enable PROTON_USE_WINED3D
- In-Plugin Import and Cleanup: No terminal commands needed. Import the runtime package, clean up the archive, and uninstall injected files directly inside Gaming Mode
- Safe Backup and Restore: Automatically backs up original game launch options for one-click restoration at any time; interface supports Simplified Chinese, Japanese, and English

---

# Installation

Make sure Decky Loader is already installed on your SteamOS device

1. Go to the [Releases](https://github.com/Azuuuma/Decky-Galgame-cuNNy/releases) page of this repository and download the following two files:
   - Decky-Galgame-cuNNy.zip (Decky plugin)
   - cuNNy-4x16-NVL.tar.gz (Upscaling runtime package, ~2MB)
2. Keep cuNNy-4x16-NVL.tar.gz in your ~/Downloads/ directory (do not extract it manually)
3. Switch back to SteamOS Gaming Mode:
   - Open Decky Settings and enable Developer Mode
   - Select Install Plugin from ZIP and choose Decky-Galgame-cuNNy.zip to install
4. Open the CuNNy-4x16-NVL plugin in the Decky sidebar and click the Import cuNNy button at the top
5. Once imported, you can click Delete Archive as prompted to free up space in your Downloads folder

---

# Usage

1. Select the Steam or Non-Steam game you want to configure in the plugin
2. Choose the native resolution of the game (most Visual Novels use 1280x720 or 1920x1080)
3. Optionally enable Locale settings or MangoHud (only enable this if you want to view FPS and power metrics, as the built-in FPS counter becomes inaccurate when using the upscaling wrapper), and refer to the auto-detection result to decide whether to enable PROTON_USE_WINED3D=1
4. Click Apply to write the launch options and start the game; to revert changes, click Restore

---

# Uninstallation

- Remove Upscaling Runtime Files: Click Delete CuNNy at the bottom of the plugin (click twice to confirm) to completely remove the injected runtime files under ~/.local/bin/
- Remove Plugin: Uninstall Decky-Galgame-cuNNy from the Decky Loader plugin management list

---

# Compatibility Notes

- The prebuilt cuNNy-4x16-NVL.tar.gz is compiled for recent versions of SteamOS and runs directly on the same or similar SteamOS versions without local compilation
- If a future major SteamOS update breaks underlying system shared library compatibility, refer to the upstream source code to recompile and replace ~/.local/bin/gamescope-cunny

---

# License and Credits

This repository follows the GPL-3.0 open-source license as well as the licenses of upstream projects, providing both prebuilt runtime packages and documentation

Thanks to the following open-source projects:
- [Gamescope](https://github.com/ValveSoftware/gamescope)
- [Gamescope PR #2072](https://github.com/ValveSoftware/gamescope/pull/2072)
- [CuNNy](https://github.com/funnyplanter/CuNNy)
- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader)
