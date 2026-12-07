# Decky-Galgame-cuNNy
所有内容均由 AI 生成制作

简体中文 | [日本語](README_JA.md) | [English](README_EN.md)

类似 Windows 下 Magpie 的超分辨率功能，在 SteamOS 游玩 Galgame 也能轻松开启神经网络超分

通过 Decky Loader 插件与定制版 gamescope 挂载 CuNNy-4x16-NVL 着色器，将低分辨率 Galgame（720p / 1080p）实时超分并自动适配当前显示器分辨率输出（支持 4K / 2K / 1080p 外接显示器及 Steam Deck）

<img width="3838" height="2158" alt="スクリーンショット_20261203_184840cunny" src="https://github.com/user-attachments/assets/9ae73d3b-2cc8-48d5-bde6-68a550e0f8ee" />
<img width="3838" height="2158" alt="スクリーンショット_20261203_184928original" src="https://github.com/user-attachments/assets/1c5b628f-0934-4b58-9195-b491df4beede" />

---

# 特性

- 不破坏 SteamOS 只读系统：所有运行文件均安装在用户目录（~/.local/bin），无需解锁只读分区，不受 SteamOS 系统更新影响
- 支持游戏模式与非 Steam 游戏：启动脚本自动处理嵌套 gamescope 环境变量与 xprop 窗口标记，解决非 Steam 游戏在游戏模式下黑屏或无声音的问题
- 自动适配输出分辨率：启动时自动识别当前活跃显示器分辨率（外接显示器优先，掌机模式自动适配 1280x800），无需手动修改脚本
- 内置 40+ Galgame 引擎与图形接口检测：自动扫描游戏目录识别引擎及 DirectX 版本（DDraw / D3D8 / D3D9 / D3D11 等），智能推荐是否开启 PROTON_USE_WINED3D
- 插件内一键导入与清理：无需敲命令行，在游戏模式下即可导入运行包、清理安装包，以及一键卸载已注入文件
- 安全备份与还原：自动备份游戏原有的启动项，随时可一键还原；界面支持简体中文 / 日本語 / English

---

# 安装方式

请先确保你的 SteamOS 已安装 Decky Loader

1. 前往本仓库的 [Releases](https://github.com/Azuuuma/Decky-Galgame-cuNNy/releases) 页面，下载以下两个文件：
   - Decky-Galgame-cuNNy.zip（Decky 插件本体）
   - cuNNy-4x16-NVL.tar.gz（超分运行包，约 2MB）
2. 将 cuNNy-4x16-NVL.tar.gz 保留在下载目录 ~/Downloads/ 中（无需手动解压）
3. 切回 SteamOS 游戏模式：
   - 打开 Decky 设置，开启开发者模式（Developer Mode）
   - 选择从 ZIP 安装插件（Install Plugin from ZIP），选中 Decky-Galgame-cuNNy.zip 完成安装
4. 在 Decky 侧边栏打开 CuNNy-4x16-NVL 插件，点击顶部的「导入cuNNy」按钮
5. 导入完成后，可按页面提示直接点击「删除压缩包」释放下载目录空间

---

# 使用方法

1. 在插件中选择要配置的 Steam 游戏或非 Steam 游戏
2. 选择游戏的原生分辨率（大多数 Galgame 使用 1280x720 或 1920x1080）
3. 根据需要勾选区域设置、MangoHud（需要查看帧数功耗信息再打开，使用超分命令后自带的监测帧数会不准确），参考自动检测结果决定是否开启 PROTON_USE_WINED3D=1
4. 点击「应用」写入启动项，直接启动游戏即可生效；如需恢复原状，点击「还原」即可

---

# 卸载

- 卸载超分运行文件：在插件最底部点击「删除CuNNy」（二次确认），即可彻底清理 ~/.local/bin/ 下注入的运行文件
- 卸载插件本体：在 Decky Loader 插件管理列表中卸载 Decky-Galgame-cuNNy 即可

---

# 兼容性说明

- 预编译的 cuNNy-4x16-NVL.tar.gz 面向较新版本的 SteamOS 构建，同版本或相近版本的 SteamOS 可直接运行，无需本地编译
- 若未来 SteamOS 大版本更新导致底层系统动态库不兼容，可参考上游源码重新编译替换 ~/.local/bin/gamescope-cunny

---

# 开源协议与致谢

本仓库遵循 GPL-3.0 开源协议，并遵循上游项目开源协议，同时提供编译好的运行包与对应说明

感谢以下开源项目：
- [Gamescope](https://github.com/ValveSoftware/gamescope)
- [Gamescope PR #2072](https://github.com/ValveSoftware/gamescope/pull/2072)
- [CuNNy](https://github.com/funnyplanter/CuNNy)
- [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader)
