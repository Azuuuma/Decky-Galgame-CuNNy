# Decky-Galgame-CuNNy
所有内容均由 AI 生成制作

简体中文 | [日本語](README_JA.md) | [English](README_EN.md)

类似 Windows 下 Magpie 的超分辨率功能，在 SteamOS 游玩 Galgame 也能轻松开启超分

通过 Decky Loader 插件与定制版 gamescope 挂载 CuNNy NVL 系列着色器（内置 `4x16-NVL`、`8x32-NVL`、`Fast-NVL` 三个模型，可在首页顶部自由切换），将低分辨率 Galgame（720p / 1080p）实时超分并自动适配当前显示器分辨率输出（支持 4K / 2K / 1080p 外接显示器及 Steam Deck）

---

# 特性

- **不破坏 SteamOS 只读系统**
  - 所有运行文件均内置在 Decky 插件目录中（无需安装到 `~/.local/bin`），无需解锁只读分区，不受 SteamOS 系统更新影响

- **支持游戏模式与非 Steam 游戏**
  - 启动脚本自动处理嵌套 gamescope 环境变量与 xprop 窗口标记，解决非 Steam 游戏在游戏模式下黑屏或无声音的问题

- **尽量做到无闪烁超分输出**
  - 定制版 gamescope 采用 4 槽位环形纹理缓冲并配合帧同步设置，消除部分引擎游戏超分时的偶发闪屏问题（可能还会有部分游戏存在问题）

- **自动适配输出分辨率**
  - 启动时自动识别当前活跃显示器分辨率（外接显示器优先，掌机模式自动适配 1280x800），无需手动修改脚本

- **完整游戏库识别与记忆选择**
  - 同时扫描本地 Steam 游戏库（含内置存储与 SD 卡/外接存储）及非 Steam 快捷方式
  - 支持自动与手动刷新，并记住上次选择的游戏方便微调参数

- **内置常见 Galgame 引擎与图形接口检测**
  - 自动扫描游戏目录识别引擎及 DirectX 版本（DDraw / D3D8 / D3D9 / D3D11 等），智能推荐是否开启 PROTON_USE_WINED3D=1

- **单包即用与一键更新**
  - 超分运行文件已内置于插件包中，安装插件即可直接使用，无需额外下载或导入第二份压缩包
  - 打开插件时静默检查更新，支持插件内一键更新

- **安全备份与还原**
  - 自动备份游戏原有的启动项，随时可一键还原

---

# 安装方式

请先确保你的 SteamOS 已安装 Decky Loader

1. 前往本仓库的 [Releases](https://github.com/Azuuuma/Decky-Galgame-CuNNy/releases) 页面下载插件包：
   - Decky-Galgame-CuNNy.zip（已内置超分运行文件，仅需下载这一个包）

2. 切回 SteamOS 游戏模式安装插件
   - 打开 Decky 设置，开启开发者模式（Developer Mode）
   - 选择从 ZIP 安装插件（Install Plugin from ZIP），选中 Decky-Galgame-CuNNy.zip 完成安装

3. 安装完成后，直接在 Decky 侧边栏打开 Galgame-CuNNy 插件即可使用，无需再手动导入或下载 CuNNy

---

# 使用方法

1. **选择着色器与游戏**
   - 在首页顶部「着色器」中可按需切换内置的 `4x16-NVL`（均衡）、`8x32-NVL`（高画质）、`Fast-NVL`（轻量高速）模型
   - 在插件中选择要配置的 Steam 游戏或非 Steam 游戏
   - 若刚下载的游戏未显示，可在游戏列表顶部点击「刷新游戏列表」，选定后插件会记住上次选择的游戏
   - 在游戏列表中按手柄 `X` 键可将不需要显示的条目移入底部固定的「隐藏」二级菜单；进入「隐藏」后按 `X` 键可随时取消隐藏移回游戏列表

2. **选择原生分辨率和帧率**
   - 大多数 Galgame 使用 1280x720 或 1920x1080，需要自行查找游戏对应的分辨率（选择的分辨率和游戏不符会导致超分无效果）
   - 帧率大多是 60 帧，当前已默认使用 60 帧，如果遇到支持高帧率的游戏再自行选择

3. **按需配置附加选项**
   - 根据需要勾选区域设置与 MangoHud（需要查看帧数功耗信息再打开，使用超分命令后自带的监测帧数会不准确）
   - 参考自动检测结果决定是否开启 PROTON_USE_WINED3D=1

4. **应用与还原**
   - 点击「应用」写入启动项，直接启动游戏即可生效
   - 如需恢复单个游戏原状，点击「还原」即可；如需一次性清除所有使用本插件配置过的启动项，点击「全部还原」（二次确认，不会影响其他游戏的启动项）

5. **插件更新**
   - 后续如需升级，可在底部的「插件更新」区域直接一键更新插件（可能需要手动重启 Steam 客户端才能生效）

---

# 已知问题

- **自带性能监测帧数不准确**
  - 超分后会导致自带的性能监测帧数不准确，需要看正确帧数请把 MangoHud=1 打开

- **部分游戏存在闪烁或黑屏问题**
  - 部分游戏使用超分后可能存在闪烁或者黑屏的问题，请多尝试不同版本的兼容层

**举例**  
WHITE ALBUM2 及使用同款 Leaf / Aquaplus 引擎（DirectDraw 7 + WMV/WMA 过场动画）的旧作  
在桌面模式是正常启动，但在游戏模式下使用较新的 Proton 11 兼容层以全屏冷启动可能出现黑屏卡死，需要以窗口模式才能正常启动  
但窗口启动无法正常超分，可以窗口启动后在游戏里面切换全屏模式让超分生效，或者使用特定兼容层

实测 GE-Proton10-34、proton-cachyos-10.0-sunset-slr、proton-cachyos-11.0-20260703-slr 都是可以正常启动并有超分效果的，唯一的缺点可能是在进入 OP/ED 的一瞬间会爆音，OP/ED 播放过程是正常的

所以如果你遇到某一款 Galgame 出问题了，建议多尝试不同版本的兼容层，或者干脆就在桌面模式玩这款游戏了

---

# 卸载

- 在卸载前建议先点击「全部还原」，一键恢复所有使用本插件配置过的游戏启动项
- 在 Decky Loader 插件管理列表中卸载 Galgame-CuNNy 即可（内置超分运行文件会随插件一并移除）

---

# 兼容性说明

- 插件内预编译的 `bin/gamescope-cunny` 面向较新版本的 SteamOS 构建，同版本或相近版本的 SteamOS 可直接运行，无需本地编译
- 若未来 SteamOS 大版本更新导致底层系统动态库不兼容，可参考上游源码重新编译替换插件目录中的 `bin/gamescope-cunny`

---

# 开源协议与致谢

本仓库遵循 GPL-3.0 开源协议，并遵循上游项目开源协议，同时提供编译好的运行包与对应说明

感谢以下开源项目
- [Gamescope](https://github.com/ValveSoftware/gamescope)
- [Gamescope PR #2072](https://github.com/ValveSoftware/gamescope/pull/2072)
- [CuNNy](https://github.com/funnyplanter/CuNNy)
- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader)
