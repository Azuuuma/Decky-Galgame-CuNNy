# gamescope-cunny-steamos
类似magpie的超分功能，在SteamOS玩Galgame也能超分

在 SteamOS（支持游戏模式与桌面模式）上，通过定制版 gamescope 挂载 CuNNy-4x16-NVL
实现类似 Magpie 的超分效果，将低分辨率 Galgame 超分至 4K 输出。

# 特性

- 不破坏 SteamOS 只读系统：所有二进制文件与启动脚本均安装在用户目录（~/.local/bin），无需解锁只读分区，不受 SteamOS 系统更新影响。
- 支持 SteamOS 游戏模式与非 Steam 游戏：启动脚本自动处理嵌套 gamescope 环境变量与 xprop 窗口标记，解决非 Steam 游戏在游戏模式下黑屏或无声音的问题。

## 安装方式

注意：本仓库遵循上游开源协议，同时提供编译好的二进制包与对应的修改补丁/源码。

1. 切换到 SteamOS 桌面模式，打开终端（Konsole）。
2. 下载本项目或 Releases 中的安装包并解压，运行安装脚本：
   git clone [https://github.com/Azuuuma/gamescope-cunny-steamos.git](https://github.com/Azuuuma/gamescope-cunny-steamos.git)
   cd gamescope-cunny-steamos
   chmod +x install.sh
   ./install.sh
