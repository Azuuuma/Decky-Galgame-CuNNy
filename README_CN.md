# Decky-Galgame-CuNNy
所有内容均由 AI 生成制作

简体中文 | [日本語](README_JA.md) | [English](README_EN.md)

类似 Windows 下 Magpie 的超分辨率功能，在 SteamOS 游玩 Galgame 也能轻松开启超分

通过 Decky Loader 插件与定制版 gamescope 挂载 CuNNy-4x16-NVL 着色器，将低分辨率 Galgame（720p / 1080p）实时超分并自动适配当前显示器分辨率输出（支持 4K / 2K / 1080p 外接显示器及 Steam Deck）

---

# 特性

- 不破坏 SteamOS 只读系统：所有运行文件均安装在用户目录（~/.local/bin），无需解锁只读分区，不受 SteamOS 系统更新影响
- 支持游戏模式与非 Steam 游戏：启动脚本自动处理嵌套 gamescope 环境变量与 xprop 窗口标记，解决非 Steam 游戏在游戏模式下黑屏或无声音的问题
- 尽量做到无闪烁超分输出：定制版 gamescope 采用 4 槽位环形纹理缓冲并配合帧同步设置，消除部分引擎游戏超分时的偶发闪屏问题（可能还会有部分游戏存在问题）
- 自动适配输出分辨率：启动时自动识别当前活跃显示器分辨率（外接显示器优先，掌机模式自动适配 1280x800），无需手动修改脚本
- 完整游戏库识别与记忆选择：同时扫描本地 Steam 游戏库（含内置存储与 SD 卡/外接存储）及非 Steam 快捷方式，支持自动与手动刷新，并记住上次选择的游戏方便微调参数
- 内置 40+ Galgame 引擎与图形接口检测：自动扫描游戏目录识别引擎及 DirectX 版本（DDraw / D3D8 / D3D9 / D3D11 等），智能推荐是否开启 PROTON_USE_WINED3D=1
- 插件内一键导入、清理与联合更新：无需敲命令行，在游戏模式下即可导入运行包、清理安装包与卸载文件；打开插件时静默检查更新，支持一键按顺序更新 CuNNy 超分环境与插件本体并自动重载 Decky
- 安全备份与还原：自动备份游戏原有的启动项，随时可一键还原；界面支持简体中文 / 日本語 / English

---

# 安装方式

请先确保你的 SteamOS 已安装 Decky Loader

1. 前往本仓库的 [Releases](https://github.com/Azuuuma/Decky-Galgame-CuNNy/releases) 页面，下载以下两个文件：
   - Decky-Galgame-CuNNy.zip（Decky 插件本体）
   - CuNNy-4x16-NVL.tar.gz（超分运行包，约 2MB）
2. 将 CuNNy-4x16-NVL.tar.gz 保留在下载目录 ~/Downloads/ 中（无需手动解压）
3. 切回 SteamOS 游戏模式：
   - 打开 Decky 设置，开启开发者模式（Developer Mode）
   - 选择从 ZIP 安装插件（Install Plugin from ZIP），选中 Decky-Galgame-CuNNy.zip 完成安装
4. 在 Decky 侧边栏打开 CuNNy-4x16-NVL 插件，点击顶部的「导入CuNNy」按钮（若未提前下载运行包，提示未找到安装包后，该按钮会自动切换为「下载CuNNy」，再次点击即可在线下载并安装）
5. 导入完成后，可按页面提示直接点击「删除压缩包」释放下载目录空间

---

# 使用方法

1. 在插件中选择要配置的 Steam 游戏或非 Steam 游戏（若刚下载的游戏未显示，可在游戏列表顶部点击「刷新游戏列表」；选定后插件会记住上次选择的游戏）
2. 选择游戏的原生分辨率（大多数Galgame使用 1280x720 或 1920x1080，需要自行查找游戏对应的分辨率，选择的分辨率和游戏不符会导致超分无效果）
3. 根据需要勾选区域设置、MangoHud（需要查看帧数功耗信息再打开，使用超分命令后自带的监测帧数会不准确），参考自动检测结果决定是否开启 PROTON_USE_WINED3D=1
4. 点击「应用」写入启动项，直接启动游戏即可生效；如需恢复原状，点击「还原」即可
5. 后续如需升级，可在底部的「插件更新」区域直接一键更新（会先更新 CuNNy 超分环境，再更新插件并自动重载 Decky）

---

# 已知问题

- 部分游戏使用超分后可能存在闪烁的问题
- 会导致自带的性能监测帧数不准确，需要看正确帧数请把MangoHud=1打开
- 《白色相簿2》（WHITE ALBUM2）及使用同款 Leaf / Aquaplus 引擎（DirectDraw 7 + WMV/WMA 过场动画）的旧作：
  - 常见问题：在游戏模式下开启超分并使用较新的 Proton 11 兼容层（如 GE-Proton11-12 及之后版本、proton-cachyos-11.0-20261005-slr 及之后版本）时，游戏以全屏冷启动可能出现黑屏卡死；早期 GE-Proton11-1~11-3 虽可启动但画面显示异常；使用 Proton 8（如 GE-Proton8-32）虽可全屏启动但 OP/ED 动画无声音；另外此类游戏通常需要在游戏内开启全屏才能正常触发超分
  - 推荐兼容层：建议使用以下实测可正常全屏启动、超分生效且 OP/ED 音画正常的兼容层（播放 OP/ED 开头可能会短暂卡顿一声并立即恢复，属正常现象）：
    - GE-Proton10-34
    - proton-cachyos-10.0-sunset-slr
    - proton-cachyos-11.0-20260703-slr 或 proton-cachyos-11.0-20260602-slr

---

# 卸载

- 卸载超分运行文件：在插件中点击「删除CuNNy」（二次确认），即可彻底清理 ~/.local/bin/ 下注入的运行文件
- 卸载插件本体：在 Decky Loader 插件管理列表中卸载 Decky-Galgame-CuNNy 即可

---

# 兼容性说明

- 预编译的 CuNNy-4x16-NVL.tar.gz 面向较新版本的 SteamOS 构建，同版本或相近版本的 SteamOS 可直接运行，无需本地编译
- 若未来 SteamOS 大版本更新导致底层系统动态库不兼容，可参考上游源码重新编译替换 ~/.local/bin/gamescope-cunny

---

# 开源协议与致谢

本仓库遵循 GPL-3.0 开源协议，并遵循上游项目开源协议，同时提供编译好的运行包与对应说明

感谢以下开源项目：
- [Gamescope](https://github.com/ValveSoftware/gamescope)
- [Gamescope PR #2072](https://github.com/ValveSoftware/gamescope/pull/2072)
- [CuNNy](https://github.com/funnyplanter/CuNNy)
- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader)
