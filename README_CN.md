# Decky-Galgame-CuNNy
所有内容均由 AI 生成制作

简体中文 | [日本語](README_JA.md) | [English](README_EN.md)

类似 Windows 下 Magpie 的超分辨率功能，在 SteamOS 游玩 Galgame 也能轻松一键开启超分

通过 Decky Loader 插件与定制版 gamescope 挂载 CuNNy NVL 系列着色器（内置 `4x16-NVL`、`8x32-NVL`、`Fast-NVL` 三个模型，默认 `4x16-NVL`，可在首页顶部自由切换）与二阶段 Lanczos-2 AR 重采样，在**掌机屏幕（1280x800 / 1080p）与外接显示器（1080p / 2K / 4K / 带鱼屏）**以及**桌面模式 / 游戏模式**下均开箱即用，默认已预选 `4x16-NVL`、`720P` 与 60 帧上限，选定游戏点击「应用」即可直接开启超分

# 特性

- **简洁易用，开箱即享高质量超分（最高支持 2K 输入）**
  - 默认已选好 `4x16-NVL` 着色器、`720P` 分辨率与 60 帧上限，绝大多数 720p 及以下 Galgame 选定游戏后直接点击「应用」即可使用，针对 1080p / 2K 或 4:3 高分作品可按需一键切换 `1080P` / `1440P` 挡位
  - 定制版 `gamescope-cunny` 结合 CuNNy 2x 神经网络超分与二阶段 Lanczos-2 AR（抗振铃）高质量缩放，兼顾线条锐度与文字清晰度，同时支持放大超分与 1:1 原生 2x 超采（Steam Deck 1280x800 屏同样生效）
  - `8x32-NVL` 在支持 WMMA 的显卡（如 AMD RDNA 3 / RDNA 4、NVIDIA RTX）上自动启用 FP16 协作矩阵硬件加速，在 Steam Deck（RDNA 2）及其他不支持 WMMA 的显卡上自动回退至优化后的 Winograd 路径，不支持 Vulkan FP16 的老旧显卡则自动安全回退普通画面输出
  - **使用提示** 在 Steam Deck 内置屏（`1280x800`）下游戏全屏/窗口均可直接生效，接 `1080p / 2K / 4K` 外接显示器或 `1080p` 掌机时，与 Windows 下 Magpie 一样，请将**游戏内画面设为窗口模式（100% 缩放）**，外层 gamescope 会自动超分并铺满全屏

- **桌面模式与游戏模式全适配**
  - 自动适配 KDE Wayland / X11 桌面模式（优先读取当前实际生效的显示模式，并修复高 DPI 缩放屏下 Wayland 输出分辨率计算问题）与 SteamOS 游戏模式（自动处理嵌套 gamescope 环境变量、非 Steam 游戏 `STEAM_GAME` 窗口标记与 `mangoapp` 消息隔离，游戏模式自带性能监控可直接显示准确的真实帧率）

- **不破坏 SteamOS 只读系统**
  - 所有运行文件均内置在 Decky 插件目录中（无需安装到 `~/.local/bin`），无需解锁只读分区，不受 SteamOS 系统更新影响

- **流畅稳定、尽量做到无闪烁超分输出**
  - 定制版 gamescope 采用 3 槽位环形纹理缓冲、低延迟帧节奏调度、无撕裂交换链与精确居中缩放几何计算，消除部分引擎超分时的偶发闪屏、帧数偏移与非等比裁切问题（极少数引擎可能仍需配合特定兼容层）

- **完整游戏库识别与记忆选择**
  - 同时扫描本地 Steam 游戏库（含内置存储与 SD 卡/外接存储）及非 Steam 快捷方式
  - 自动响应 Steam 游戏库变更，记住上次选择的游戏，并支持按手柄 `X` 键将非游戏条目移入「隐藏」二级菜单

- **内置常见 Galgame 引擎与图形接口检测**
  - 自动扫描游戏目录与配置识别 79 种常见引擎及 DirectX 版本（DDraw / D3D8 / D3D9 / D3D11 等），自动为旧引擎开启/推荐 `PROTON_USE_WINED3D=1`

- **单包即用与防限流一键更新**
  - 超分运行文件已内置于插件包中，安装插件即可直接使用，无需额外下载或导入第二份压缩包
  - 打开插件时通过极轻量 HEAD 请求静默检查更新（绕开 GitHub API 限流并带跨重启 3 小时缓存冷却），支持插件内一键更新与自动重载

- **安全备份与还原**
  - 自动备份游戏原有的启动项，随时可单个「还原」或「全部还原」

# 安装方式

请先确保你的 SteamOS 已安装 Decky Loader

1. 前往本仓库的 [Releases](https://github.com/Azuuuma/Decky-Galgame-CuNNy/releases) 页面下载插件包
   - `Decky-Galgame-CuNNy.zip`（已内置超分运行文件，仅需下载这一个包）

2. 切回 SteamOS 游戏模式安装插件
   - 打开 Decky 设置，开启开发者模式（Developer Mode）
   - 选择从 ZIP 安装插件（Install Plugin from ZIP），选中 `Decky-Galgame-CuNNy.zip` 完成安装

3. 安装完成后，直接在 Decky 侧边栏打开 `Galgame-CuNNy` 插件即可使用，无需再手动导入或下载 CuNNy

# 使用方法

1. **选择游戏并一键应用**
   - 在插件中选择要配置的 Steam 游戏或非 Steam 游戏（也可在游戏库菜单中点击「设置CuNNy」直接打开插件并自动选中该游戏）
   - 在游戏列表中按手柄 `X` 键可将不需要显示的条目移入底部固定的「隐藏」二级菜单，进入「隐藏」后按 `X` 键可随时取消隐藏
   - 默认已选好 `4x16-NVL` 着色器、`720P` 分辨率与 60 帧上限，并根据引擎检测自动设置 `PROTON_USE_WINED3D=1`，**直接点击「应用」后启动游戏即可生效**（若外接 `1080p / 2K / 4K` 显示器，在游戏内设为窗口模式且 100% 缩放即可由外层 gamescope 自动超分全屏）
   - 预览区会实时显示当前游戏的实际启动命令，方便一眼分辨是否已点击「应用」

2. **按需微调可选项（非必需）**
   - **着色器** 可在首页顶部自由切换 `4x16-NVL`（均衡，默认）、`8x32-NVL`（高画质，支持 WMMA 矩阵加速）、`Fast-NVL`（轻量高速）
   - **分辨率** 默认 `720P`，若游玩原生 `1080p` / `2K`（`1440p`）或 `1024x768` / `1280x960` 等高分 4:3 游戏遇到显示异常，可按需切换为 `1080P` 或 `1440P`
   - **语言环境 / 帧率限制** 按需调整（选择 `ja_JP.UTF-8` 时会自动附带 `TZ=Asia/Tokyo`）

3. **还原与更新**
   - 如需恢复单个游戏原状，点击「还原」即可，如需一次性清除所有使用本插件配置过的启动项，点击「全部还原」（二次确认，不会影响其他游戏的启动项）
   - 后续如需升级，可在底部的「插件更新」区域直接一键更新插件（具备 `root` 权限时自动重载 Decky，否则手动重载 Decky 或重启 Steam 生效）

# 已知问题

- **部分旧引擎存在闪烁或黑屏问题**
  - 部分游戏开启超分后可能因兼容层差异出现闪烁或黑屏，建议尝试不同版本的 Proton 兼容层

**举例**  
WHITE ALBUM2 及使用同款 Leaf / Aquaplus 引擎（DirectDraw 7 + WMV/WMA 过场动画）的旧作  
在桌面模式通常可直接正常启动，在游戏模式下使用较新的 Proton 11 兼容层以全屏冷启动可能出现黑屏卡死，需要改用窗口模式或更换兼容层

实测 `GE-Proton10-34`、`proton-cachyos-10.0-sunset-slr`、`proton-cachyos-11.0-20260703-slr` 均可在游戏模式下正常启动并触发超分（仅在进入 OP/ED 瞬间可能有轻微爆音，播放过程正常）

# 卸载

- 在卸载前建议先点击「全部还原」，一键恢复所有使用本插件配置过的游戏启动项
- 在 Decky Loader 插件管理列表中卸载 `Galgame-CuNNy` 即可（内置超分运行文件会随插件一并移除）

# 兼容性说明

- 插件内预编译的 `bin/gamescope-cunny` 面向较新版本的 SteamOS 构建，同版本或相近版本的 SteamOS 可直接运行，无需本地编译
- 若未来 SteamOS 大版本更新导致底层系统动态库不兼容，可参考 `runtime/BUILD.md` 与 `runtime/gamescope-cunny.patch` 重新编译并替换插件目录中的 `bin/gamescope-cunny`

# 开源协议与致谢

本仓库遵循 GPL-3.0 开源协议，并遵循上游项目开源协议，同时提供编译好的运行包与对应说明

感谢以下开源项目
- [Gamescope](https://github.com/ValveSoftware/gamescope)
- [Gamescope PR #2072](https://github.com/ValveSoftware/gamescope/pull/2072)
- [CuNNy](https://github.com/funnyplanter/CuNNy)
- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader)
