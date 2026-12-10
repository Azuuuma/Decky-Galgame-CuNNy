import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ButtonItem,
  Focusable,
  MenuItem,
  Navigation,
  PanelSection,
  PanelSectionRow,
  TextField,
  ToggleField,
  afterPatch,
  findInReactTree,
  findModuleChild,
  staticClasses,
} from "@decky/ui";
import { callable, definePlugin, routerHook, toaster } from "@decky/api";
import { FaArrowLeft, FaCheck, FaChevronDown, FaSync, FaTv } from "react-icons/fa";

function notify(opts: { title: string; body?: string }) {
  toaster.toast({ title: opts.title, body: opts.body ?? "" });
}

const PRESET_RES_VALUES = new Set(["1920 1080", "1280 720", "1024 768", "800 600"]);
interface EngineDetectResult {
  found: boolean;
  engine: string;
  dx: string;
  recommendWineD3D: boolean;
}
const detectGameEngine = callable<[appid: string], EngineDetectResult>("detect_game_engine");
interface InstallCunnyResult {
  ok: boolean;
  missingArchive?: boolean;
  archivePath: string;
  archiveName: string;
  error: string;
}
interface BasicOpResult {
  ok: boolean;
  error: string;
}
interface BackendInstalledApp {
  appid: number;
  display_name: string;
  source: string;
}
interface PluginUpdateInfo {
  ok: boolean;
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  hasPluginUpdate: boolean;
  downloadUrl: string;
  assetName: string;
  cunnyInstalled: boolean;
  cunnyVersion: string;
  hasCunnyUpdate: boolean;
  cunnyDownloadUrl: string;
  cunnyAssetName: string;
  releaseNotes: string;
  releaseUrl: string;
  error: string;
}
interface PluginUpdateApplyResult {
  ok: boolean;
  version: string;
  error: string;
}
interface ReloadPluginResult {
  ok: boolean;
  restarting: boolean;
  error: string;
}
const installCunny = callable<[], InstallCunnyResult>("install_cunny");
const downloadAndInstallCunny = callable<[], PluginUpdateApplyResult>("download_and_install_cunny");
const deleteArchive = callable<[archive_path: string], BasicOpResult>("delete_archive");
const uninstallCunny = callable<[], BasicOpResult>("uninstall_cunny");
const getInstalledGames = callable<[], BackendInstalledApp[]>("get_installed_games");
const getPluginVersion = callable<[], string>("get_plugin_version");
const checkPluginUpdate = callable<[], PluginUpdateInfo>("check_plugin_update");
const updateCunnyRuntime = callable<[download_url: string, version: string], PluginUpdateApplyResult>("update_cunny_runtime");
const updatePlugin = callable<[download_url: string], PluginUpdateApplyResult>("update_plugin");
const reloadPlugin = callable<[], ReloadPluginResult>("reload_plugin");
const PLUGIN_NAME = "CuNNy-4x16-NVL";
const ROUTE_PATH = "/cunny-4x16-nvl-config";

interface DefaultPrefs {
  resolution: string;
  lang: string;
  useMangoHud: boolean;
  useWineD3D: boolean;
}

interface PersistedSettings {
  selectedAppId: number | null;
  defaults: DefaultPrefs;
}

const FALLBACK_SETTINGS: PersistedSettings = {
  selectedAppId: null,
  defaults: {
    resolution: "1920 1080",
    lang: "",
    useMangoHud: false,
    useWineD3D: false,
  },
};

// Module-level cache to avoid UI reset flicker when reopening QAM
let cachedSettings: PersistedSettings = {
  ...FALLBACK_SETTINGS,
  defaults: { ...FALLBACK_SETTINGS.defaults },
};
let routeTargetAppId: number | null = null;
let cachedUpdateInfo: PluginUpdateInfo | null = null;
let lastAutoCheckAt = 0;
let lastAutoNotifiedVersion = "";
const AUTO_CHECK_COOLDOWN_MS = 3 * 60 * 60 * 1000;

// Backend bindings
const checkCunnyEnv = callable<
[],
{ cunny_run: boolean; gamescope_bin: boolean; cunny_path: string }
>("check_cunny_env");
const loadSettings = callable<[], PersistedSettings>("load_settings");
const saveSettings = callable<[settings: PersistedSettings], boolean>("save_settings");
const saveBackup = callable<[appid: string, original_cmd: string], boolean>("save_backup");
const getBackup = callable<[appid: string], string>("get_backup");
const clearBackup = callable<[appid: string], boolean>("clear_backup");

type UiLang = "en" | "zh" | "ja";
type ActivePicker = "game" | "res" | "lang" | null;

const TRANSLATIONS = {
  en: {
    envWarningTitle: "Environment Warning",
    envWarningBody:
    "cunny-run or gamescope-cunny not found in ~/.local/bin. Please run the install script first.",
    game: "Game",
    noGames: "No installed games found",
    upscalingOptions: "Upscaling Options",
    nativeRes: "Native Resolution",
    locale: "Locale",
    useMangoHudDesc: "Show full performance overlay",
    wineD3DDesc: "Required for some older engine titles",
    previewActions: "Preview",
    current: "Current: ",
    pending: "Pending: ",
    empty: "(empty)",
    apply: "Apply",
    restore: "Restore",
    saveDefault: "Save Current as Default",
    toastDefaultSaved: "Set as default",
    back: "Back",
    toastFailed: "Failed",
    toastNoApi: "SteamClient API not found",
    toastApplied: "Launch Options Applied",
    toastRestored: "Launch Options Restored",
    toastCleared: "Launch options cleared",
    langDefault: "None",
    customRes: "Custom",
    detectPrefix: "Detected",
    detectRecOn: "WineD3D recommended",
    detectRecOff: "Off recommended",
    injectBtn: "Import CuNNy",
    injectBusy: "Injecting...",
    injectHint: "Place CuNNy-4x16-NVL archive in ~/Downloads first",
    missingArchiveHint: "No CuNNy-4x16-NVL archive found in ~/Downloads. Click the button above to download and install CuNNy.",
    downloadCunnyBtn: "Download CuNNy",
    downloadingCunny: "Downloading CuNNy...",
    downloadCunnyDone: "CuNNy downloaded and installed!",
    downloadCunnyFailed: "CuNNy download failed",
    delArchivePrompt: "Injected! Delete archive?",
    delArchiveBtn: "Delete Archive",
    keepArchiveBtn: "Keep",
    uninstallBtn: "Delete CuNNy",
    uninstallConfirm: "Confirm Delete Injected Files?",
    uninstallBusy: "Deleting...",
    uninstallDone: "Injected files removed",
    detectTitle: "Engine Detection",
    detectNone: "Not detected",
    refreshGames: "Refresh Game List",
    refreshingGames: "Refreshing...",
    pluginUpdateTitle: "Plugin Update",
    pluginVersion: "Version",
    checkUpdateBtn: "Check for Updates",
    checkingUpdate: "Checking...",
    upToDate: "Already up to date",
    updateAvailable: "Update available",
    updateNowBtn: "Update to",
    updatingPlugin: "Downloading & Updating...",
    updatingCunny: "Updating CuNNy runtime...",
    cunnyUpdatedNextPlugin: "CuNNy updated. Updating plugin...",
    cunnyUpdateDone: "CuNNy runtime updated!",
    cunnyUpdateFailed: "CuNNy update failed, plugin update aborted",
    updateTagBoth: "CuNNy + Plugin",
    updateTagCunny: "CuNNy",
    updateTagPlugin: "Plugin",
    updateNoAsset: "No plugin .zip found in latest release",
    updateSuccessReload: "Updated! Reloading Decky...",
    updateSuccessManual: "Updated! Please reload Decky.",
    updateFailed: "Update failed",
  },
  zh: {
    envWarningTitle: "环境警告",
    envWarningBody:
    "未在 ~/.local/bin 检测到 cunny-run 或 gamescope-cunny，请先运行安装脚本。",
    game: "选择游戏",
    noGames: "未找到已安装游戏",
    upscalingOptions: "超分参数",
    nativeRes: "原生分辨率",
    locale: "语言环境",
    useMangoHudDesc: "显示完整性能监控",
    wineD3DDesc: "部分旧引擎游戏需要开启",
    previewActions: "预览",
    current: "当前：",
    pending: "将写入：",
    empty: "（空）",
    apply: "应用",
    restore: "还原",
    saveDefault: "将当前参数设为默认",
    toastDefaultSaved: "已设置为默认",
    back: "返回",
    toastFailed: "写入失败",
    toastNoApi: "未检测到 SteamClient 接口",
    toastApplied: "已写入超分启动项",
    toastRestored: "已还原启动项",
    toastCleared: "已清空启动选项",
    langDefault: "不填写",
    customRes: "自定义",
    detectPrefix: "检测",
    detectRecOn: "建议开启",
    detectRecOff: "建议关闭",
    injectBtn: "导入CuNNy",
    injectBusy: "正在解压注入...",
    injectHint: "请先将 CuNNy-4x16-NVL 压缩包下载到 ~/Downloads",
    missingArchiveHint: "未在 ~/Downloads 找到 CuNNy-4x16-NVL 压缩包，点击上方按钮可直接下载并安装 CuNNy",
    downloadCunnyBtn: "下载CuNNy",
    downloadingCunny: "正在下载并安装 CuNNy...",
    downloadCunnyDone: "CuNNy 已下载并安装完成",
    downloadCunnyFailed: "CuNNy 下载失败",
    delArchivePrompt: "注入完成，是否删除压缩包？",
    delArchiveBtn: "删除压缩包",
    keepArchiveBtn: "保留",
    uninstallBtn: "删除CuNNy",
    uninstallConfirm: "再点一次确认删除？",
    uninstallBusy: "正在删除...",
    uninstallDone: "已删除注入文件",
    detectTitle: "引擎检测",
    detectNone: "未检测到特征",
    refreshGames: "刷新游戏列表",
    refreshingGames: "正在刷新...",
    pluginUpdateTitle: "插件更新",
    pluginVersion: "当前版本",
    checkUpdateBtn: "检查插件更新",
    checkingUpdate: "正在检查更新...",
    upToDate: "已是最新版本",
    updateAvailable: "发现新版本",
    updateNowBtn: "更新至",
    updatingPlugin: "正在下载并更新...",
    updatingCunny: "正在更新 CuNNy 超分环境...",
    cunnyUpdatedNextPlugin: "CuNNy 更新完成，正在更新插件...",
    cunnyUpdateDone: "CuNNy 超分环境已更新完成",
    cunnyUpdateFailed: "CuNNy 更新失败，已中止插件更新",
    updateTagBoth: "CuNNy + 插件",
    updateTagCunny: "CuNNy 超分",
    updateTagPlugin: "插件",
    updateNoAsset: "最新 Release 中未找到插件 zip 包",
    updateSuccessReload: "更新完成，正在重载 Decky...",
    updateSuccessManual: "更新完成，请手动重载 Decky",
    updateFailed: "更新失败",
  },
  ja: {
    envWarningTitle: "環境エラー",
    envWarningBody:
    "~/.local/bin に cunny-run または gamescope-cunny が見つかりません。先にインストールスクリプトを実行してください。",
    game: "ゲーム",
    noGames: "インストール済みのゲームがありません",
    upscalingOptions: "アップスケール設定",
    nativeRes: "ネイティブ解像度",
    locale: "ロケール",
    useMangoHudDesc: "パフォーマンスの詳細オーバーレイを表示",
    wineD3DDesc: "一部古いエンジン作品で必要",
    previewActions: "プレビュー",
    current: "現在：",
    pending: "適用後：",
    empty: "（なし）",
    apply: "適用",
    restore: "元に戻す",
    saveDefault: "現在の設定をデフォルトに保存",
    toastDefaultSaved: "デフォルトに設定しました",
    back: "戻る",
    toastFailed: "失敗",
    toastNoApi: "SteamClient API が見つかりません",
    toastApplied: "起動オプションを適用しました",
    toastRestored: "起動オプションを復元しました",
    toastCleared: "起動オプションをクリアしました",
    langDefault: "指定なし",
    customRes: "カスタム",
    detectPrefix: "検出",
    detectRecOn: "オン推奨",
    detectRecOff: "オフ推奨",
    injectBtn: "CuNNyを導入",
    injectBusy: "展開・導入中...",
    injectHint: "~/Downloads に CuNNy-4x16-NVL 圧縮ファイルを配置してください",
    missingArchiveHint: "~/Downloads に CuNNy-4x16-NVL 圧縮ファイルが見つかりません。上のボタンから直接ダウンロードして導入できます",
    downloadCunnyBtn: "CuNNyをダウンロード",
    downloadingCunny: "CuNNy をダウンロード・導入中...",
    downloadCunnyDone: "CuNNy のダウンロードと導入が完了しました",
    downloadCunnyFailed: "CuNNy のダウンロードに失敗しました",
    delArchivePrompt: "導入完了。圧縮ファイルを削除しますか？",
    delArchiveBtn: "圧縮ファイルを削除",
    keepArchiveBtn: "残す",
    uninstallBtn: "CuNNyを削除",
    uninstallConfirm: "もう一度押して削除を確定",
    uninstallBusy: "削除中...",
    uninstallDone: "導入済みファイルを削除しました",
    detectTitle: "エンジン検出",
    detectNone: "未検出",
    refreshGames: "ゲーム一覧を更新",
    refreshingGames: "更新中...",
    pluginUpdateTitle: "プラグイン更新",
    pluginVersion: "バージョン",
    checkUpdateBtn: "アップデートを確認",
    checkingUpdate: "確認中...",
    upToDate: "最新バージョンです",
    updateAvailable: "新しいバージョンがあります",
    updateNowBtn: "更新する",
    updatingPlugin: "ダウンロード・更新中...",
    updatingCunny: "CuNNy ランタイムを更新中...",
    cunnyUpdatedNextPlugin: "CuNNy 更新完了、プラグインを更新中...",
    cunnyUpdateDone: "CuNNy ランタイムを更新しました",
    cunnyUpdateFailed: "CuNNy の更新に失敗したため、プラグイン更新を中止しました",
    updateTagBoth: "CuNNy + プラグイン",
    updateTagCunny: "CuNNy",
    updateTagPlugin: "プラグイン",
    updateNoAsset: "最新リリースにプラグインの zip が見つかりません",
    updateSuccessReload: "更新完了。Decky を再読み込みします...",
    updateSuccessManual: "更新完了。Decky を再読み込みしてください",
    updateFailed: "更新に失敗しました",
  },
} as const;

function normalizeSteamLang(raw?: string): UiLang {
  const val = (raw ?? "").toLowerCase();
  if (val.startsWith("ja") || val.includes("japanese")) return "ja";
  if (val.startsWith("zh") || val.includes("chinese")) return "zh";
  return "en";
}

function detectInitialLang(): UiLang {
  const locMgr = (window as any).LocalizationManager;
  const fromSteam = locMgr?.m_rgLocalesToUse?.[0];
  if (fromSteam) return normalizeSteamLang(fromSteam);
  return normalizeSteamLang(navigator.language);
}

interface PickerOption<T> {
  data: T;
  label: string;
}

interface PickerFieldProps<T> {
  label?: ReactNode;
  options: PickerOption<T>[];
  selectedValue: T;
  onOpen: () => void;
  disabled?: boolean;
}

function PickerField<T>({
  label,
  options,
  selectedValue,
  onOpen,
  disabled,
}: PickerFieldProps<T>) {
  const current = options.find((o) => o.data === selectedValue);
  const displayLabel = current ? current.label : "(none)";

  return (
    <ButtonItem label={label} layout="below" disabled={disabled} onClick={onOpen}>
    <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      width: "100%",
    }}
    >
    <span
    style={{
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      textAlign: "left",
    }}
    >
    {displayLabel}
    </span>
    <FaChevronDown style={{ flexShrink: 0, marginLeft: "8px", opacity: 0.8 }} />
    </div>
    </ButtonItem>
  );
}

interface SimpleApp {
  appid: number;
  display_name: string;
}

function isSupportedGameType(appType: any): boolean {
  return appType === 1 || appType === 8 || appType === 1073741824;
}

function isAppInstalledLocally(a: any): boolean {
  if (!a) return false;
  if (a.app_type === 1073741824) return true;
  if (a.installed === true || a.installed_locally === true) return true;
  if (a.local_per_client_data?.installed === true) return true;
  if (
    Array.isArray(a.per_client_data) &&
    a.per_client_data.some((c: any) => c?.installed === true)
  ) {
    return true;
  }
  return false;
}

// Load all installed Steam games + Non-Steam games from Steam client stores
function loadInstalledAppsFromStore(): SimpleApp[] {
  const store = (window as any).collectionStore;
  const appStore = (window as any).appStore;
  const appMap = new Map<number, SimpleApp>();

  const addApp = (a: any) => {
    if (!a || typeof a.appid !== "number") return;
    const name = a.display_name || `App ${a.appid}`;
    if (!appMap.has(a.appid)) {
      appMap.set(a.appid, { appid: a.appid, display_name: name });
    }
  };

  // 1. Steam's built-in "Installed Locally" collection
  const localGames =
    store?.localGamesCollection?.allApps ??
    store?.GetCollection?.("local-games")?.allApps ??
    [];
  for (const a of localGames) {
    if (isSupportedGameType(a?.app_type)) {
      addApp(a);
    }
  }

  // 2. allAppsCollection with expanded local installation checks
  const allApps = store?.allAppsCollection?.allApps ?? [];
  for (const a of allApps) {
    if (isSupportedGameType(a?.app_type) && isAppInstalledLocally(a)) {
      addApp(a);
    }
  }

  // 3. appStore.m_mapApps fallback (often reflects newly downloaded games earlier than collectionStore)
  const mapApps = appStore?.m_mapApps;
  if (mapApps && typeof mapApps.forEach === "function") {
    mapApps.forEach((a: any) => {
      if (isSupportedGameType(a?.app_type) && isAppInstalledLocally(a)) {
        addApp(a);
      }
    });
  }

  // 4. Non-Steam shortcuts
  const nonSteam = store?.deckDesktopApps?.allApps ?? [];
  for (const a of nonSteam) {
    addApp(a);
  }

  return Array.from(appMap.values()).sort((a, b) =>
    a.display_name.localeCompare(b.display_name)
  );
}

function mergeWithBackendApps(
  storeApps: SimpleApp[],
  backendApps: BackendInstalledApp[]
): SimpleApp[] {
  const appStore = (window as any).appStore;
  const appMap = new Map<number, SimpleApp>();
  for (const a of storeApps) {
    appMap.set(a.appid, a);
  }
  for (const b of backendApps) {
    if (!b || typeof b.appid !== "number" || appMap.has(b.appid)) continue;
    const overview = appStore?.GetAppOverviewByAppID?.(b.appid);
    if (overview && overview.app_type != null && !isSupportedGameType(overview.app_type)) {
      continue;
    }
    appMap.set(b.appid, {
      appid: b.appid,
      display_name: overview?.display_name || b.display_name || `App ${b.appid}`,
    });
  }
  return Array.from(appMap.values()).sort((a, b) =>
    a.display_name.localeCompare(b.display_name)
  );
}

function getAppDisplayName(appid: number): string {
  const appStore = (window as any).appStore;
  const overview = appStore?.GetAppOverviewByAppID?.(appid);
  if (overview?.display_name) return overview.display_name;
  return `App ${appid}`;
}

function fetchCurrentLaunchOptions(appid: number): Promise<string> {
  return new Promise((resolve) => {
    const SteamClient = (window as any).SteamClient;
    if (!SteamClient?.Apps?.RegisterForAppDetails) {
      resolve("");
      return;
    }
    let resolved = false;
    const handle = SteamClient.Apps.RegisterForAppDetails(appid, (details: any) => {
      if (!resolved) {
        resolved = true;
        handle?.unregister?.();
        resolve(details?.strLaunchOptions ?? "");
      }
    });
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        handle?.unregister?.();
        resolve("");
      }
    }, 1000);
  });
}

function parseCunnyOptions(cmd: string): DefaultPrefs | null {
  if (!cmd.includes("cunny-run")) return null;
  const resMatch = cmd.match(/cunny-run\s+(\d+\s+\d+)/);
  const langMatch = cmd.match(/\bLANG=([^\s]+)/);
  return {
    resolution: resMatch ? resMatch[1] : cachedSettings.defaults.resolution,
    lang: langMatch ? langMatch[1] : "",
    useMangoHud: /\bMANGOHUD=1\b/.test(cmd),
    useWineD3D: /\bPROTON_USE_WINED3D=1\b/.test(cmd),
  };
}

interface ContentProps {
  lockedAppId?: number;
}

function Content({ lockedAppId }: ContentProps) {
  const [uiLang, setUiLang] = useState<UiLang>(detectInitialLang);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const lastPickerRef = useRef<string | null>(null);
  const pickerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  useEffect(() => {
    if (activePicker !== null) {
      lastPickerRef.current = activePicker;
    } else if (lastPickerRef.current) {
      const target = lastPickerRef.current;
      lastPickerRef.current = null;
      const timer = setTimeout(() => {
        const box = pickerRefs.current[target];
        if (!box) return;
        const btn = box.querySelector('button, [tabindex]:not([tabindex="-1"])') as HTMLElement | null;
        if (btn) {
          btn.focus();
          btn.scrollIntoView({ block: "nearest" });
        }
      }, 40);
      return () => clearTimeout(timer);
    }
    return;
  }, [activePicker]);
  const [settingsLoaded, setSettingsLoaded] = useState<boolean>(false);

  const [, setEnvReady] = useState<boolean | null>(null);
  const [installedApps, setInstalledApps] = useState<SimpleApp[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(
    lockedAppId ?? cachedSettings.selectedAppId
  );
  const [currentCmd, setCurrentCmd] = useState<string>("");

  const [defaults, setDefaults] = useState<DefaultPrefs>(cachedSettings.defaults);
  const [resolution, setResolution] = useState<string>(cachedSettings.defaults.resolution);
  const [engineInfo, setEngineInfo] = useState<EngineDetectResult | null>(null);
  const [cunnyInstalled, setCunnyInstalled] = useState<boolean>(true);
  const [injecting, setInjecting] = useState<boolean>(false);
  const [downloadingCunny, setDownloadingCunny] = useState<boolean>(false);
  const [needDownloadCunny, setNeedDownloadCunny] = useState<boolean>(false);
  const [injectMsg, setInjectMsg] = useState<string>("");
  const [pendingArchive, setPendingArchive] = useState<{ path: string; name: string } | null>(null);
  const [confirmUninstall, setConfirmUninstall] = useState<boolean>(false);
  const [uninstalling, setUninstalling] = useState<boolean>(false);
  const [refreshingGames, setRefreshingGames] = useState<boolean>(false);
  const [pluginVersion, setPluginVersion] = useState<string>("");
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [updatingPlugin, setUpdatingPlugin] = useState<boolean>(false);
  const [updateInfo, setUpdateInfo] = useState<PluginUpdateInfo | null>(cachedUpdateInfo);
  const [updateMsg, setUpdateMsg] = useState<string>("");

  const refreshCunnyEnv = () => {
    checkCunnyEnv()
      .then((res) => {
        setCunnyInstalled(Boolean(res?.cunny_run && res?.gamescope_bin));
      })
      .catch(() => {
        setCunnyInstalled(false);
      });
  };

  useEffect(() => {
    refreshCunnyEnv();
    getPluginVersion()
      .then((v) => {
        if (v) setPluginVersion(v);
      })
      .catch(() => {});
  }, []);

  const syncUpdateStateAfterCunnyInstall = () => {
    setUpdateInfo((prev) => {
      if (!prev) return null;
      if (!prev.hasPluginUpdate) {
        cachedUpdateInfo = null;
        setUpdateMsg("");
        return null;
      }
      const next: PluginUpdateInfo = {
        ...prev,
        cunnyInstalled: true,
        hasCunnyUpdate: false,
        hasUpdate: true,
      };
      cachedUpdateInfo = next;
      setUpdateMsg(`${t.updateAvailable}: v${next.latestVersion} (${t.updateTagPlugin})`);
      return next;
    });
    checkPluginUpdate()
      .then((res) => {
        if (res?.currentVersion) setPluginVersion(res.currentVersion);
        if (res?.ok && res.hasUpdate) {
          cachedUpdateInfo = res;
          setUpdateInfo(res);
          const targetLabel =
            res.hasCunnyUpdate && res.hasPluginUpdate
              ? t.updateTagBoth
              : res.hasCunnyUpdate
              ? t.updateTagCunny
              : t.updateTagPlugin;
          setUpdateMsg(`${t.updateAvailable}: v${res.latestVersion} (${targetLabel})`);
        } else if (res?.ok && !res.hasUpdate) {
          cachedUpdateInfo = null;
          setUpdateInfo(null);
          setUpdateMsg("");
        }
      })
      .catch(() => {});
  };

  const handleInjectCunny = async () => {
    if (injecting || downloadingCunny) return;
    setInjecting(true);
    setInjectMsg("");
    try {
      const res = await installCunny();
      if (res?.ok) {
        setCunnyInstalled(true);
        setNeedDownloadCunny(false);
        setConfirmUninstall(false);
        syncUpdateStateAfterCunnyInstall();
        if (res.archivePath) {
          setPendingArchive({ path: res.archivePath, name: res.archiveName });
        }
      } else if (res?.missingArchive || /no\s+cunny.*archive\s+found/i.test(res?.error || "")) {
        setNeedDownloadCunny(true);
        setInjectMsg(t.missingArchiveHint);
      } else {
        setNeedDownloadCunny(false);
        setInjectMsg(res?.error || "Failed");
      }
    } catch (e) {
      setNeedDownloadCunny(false);
      setInjectMsg(String(e));
    } finally {
      setInjecting(false);
    }
  };

  const handleDownloadCunny = async () => {
    if (injecting || downloadingCunny) return;
    setDownloadingCunny(true);
    setInjectMsg(t.downloadingCunny);
    try {
      const res = await downloadAndInstallCunny();
      if (res?.ok) {
        setCunnyInstalled(true);
        setNeedDownloadCunny(false);
        setConfirmUninstall(false);
        setPendingArchive(null);
        setInjectMsg("");
        syncUpdateStateAfterCunnyInstall();
        notify({ title: PLUGIN_NAME, body: t.downloadCunnyDone });
      } else {
        const errMsg = `${t.downloadCunnyFailed}: ${res?.error || "Unknown error"}`;
        setInjectMsg(errMsg);
        notify({ title: t.downloadCunnyFailed, body: res?.error || "" });
      }
    } catch (e) {
      const errMsg = `${t.downloadCunnyFailed}: ${String(e)}`;
      setInjectMsg(errMsg);
      notify({ title: t.downloadCunnyFailed, body: String(e) });
    } finally {
      setDownloadingCunny(false);
    }
  };

  const handleDeleteArchive = async () => {
    if (!pendingArchive) return;
    await deleteArchive(pendingArchive.path).catch(() => null);
    setPendingArchive(null);
  };

  const handleUninstallCunny = async () => {
    if (uninstalling) return;
    if (!confirmUninstall) {
      setConfirmUninstall(true);
      return;
    }
    setUninstalling(true);
    try {
      const res = await uninstallCunny();
      if (res?.ok) {
        setCunnyInstalled(false);
        setNeedDownloadCunny(false);
        setPendingArchive(null);
        setInjectMsg(t.uninstallDone);
      }
    } finally {
      setUninstalling(false);
      setConfirmUninstall(false);
    }
  };
  useEffect(() => {
    if (selectedAppId == null) {
      setEngineInfo(null);
      return;
    }
    let cancelled = false;
    setEngineInfo(null);
    detectGameEngine(String(selectedAppId))
      .then((res) => {
        if (cancelled) return;
        setEngineInfo(res);
        if (res?.found && res.recommendWineD3D) setUseWineD3D(true);
      })
      .catch(() => {
        if (!cancelled) setEngineInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedAppId]);
  const [isCustomRes, setIsCustomRes] = useState<boolean>(!PRESET_RES_VALUES.has(cachedSettings.defaults.resolution));
  const [customWidth, setCustomWidth] = useState<string>(
    PRESET_RES_VALUES.has(cachedSettings.defaults.resolution)
      ? ""
      : cachedSettings.defaults.resolution.split(/\s+/)[0] || ""
  );
  const [customHeight, setCustomHeight] = useState<string>(
    PRESET_RES_VALUES.has(cachedSettings.defaults.resolution)
      ? ""
      : cachedSettings.defaults.resolution.split(/\s+/)[1] || ""
  );

  const applyRes = (val: string) => {
    setResolution(val);
    if (PRESET_RES_VALUES.has(val)) {
      setIsCustomRes(false);
      setCustomWidth("");
      setCustomHeight("");
    } else {
      const parts = val.trim().split(/\s+/);
      setCustomWidth(parts[0] || "");
      setCustomHeight(parts[1] || "");
      setIsCustomRes(true);
    }
  };
  const [lang, setLang] = useState<string>(cachedSettings.defaults.lang);
  const [useMangoHud, setUseMangoHud] = useState<boolean>(
    cachedSettings.defaults.useMangoHud
  );
  const [useWineD3D, setUseWineD3D] = useState<boolean>(cachedSettings.defaults.useWineD3D);

  const defaultsRef = useRef<DefaultPrefs>(defaults);
  defaultsRef.current = defaults;

  const t = TRANSLATIONS[uiLang];
  const tRef = useRef(t);
  tRef.current = t;

  // Silently check for updates only when the user opens the plugin UI
  useEffect(() => {
    if (Date.now() - lastAutoCheckAt < AUTO_CHECK_COOLDOWN_MS) return;
    let cancelled = false;
    lastAutoCheckAt = Date.now();
    checkPluginUpdate()
      .then((res) => {
        if (cancelled) return;
        if (res?.currentVersion) setPluginVersion(res.currentVersion);
        if (res?.ok && res.hasUpdate) {
          cachedUpdateInfo = res;
          setUpdateInfo(res);
          const curT = tRef.current;
          const targetLabel =
            res.hasCunnyUpdate && res.hasPluginUpdate
              ? curT.updateTagBoth
              : res.hasCunnyUpdate
              ? curT.updateTagCunny
              : curT.updateTagPlugin;
          const msg = `${curT.updateAvailable}: v${res.latestVersion} (${targetLabel})`;
          setUpdateMsg(msg);
          if (lastAutoNotifiedVersion !== res.latestVersion) {
            lastAutoNotifiedVersion = res.latestVersion;
            notify({ title: curT.pluginUpdateTitle, body: msg });
          }
        } else if (res?.ok && !res.hasUpdate) {
          cachedUpdateInfo = null;
          cachedUpdateInfo = null; setUpdateInfo(null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync Steam UI language
  useEffect(() => {
    const SteamClient = (window as any).SteamClient;
    if (SteamClient?.Settings?.GetCurrentLanguage) {
      SteamClient.Settings.GetCurrentLanguage()
      .then((l: string) => {
        if (l) setUiLang(normalizeSteamLang(l));
      })
      .catch(() => {});
    }
  }, []);

  // Load persisted settings and check environment
  useEffect(() => {
    checkCunnyEnv()
    .then((res) => setEnvReady(res.cunny_run && res.gamescope_bin))
    .catch(() => setEnvReady(false));

    loadSettings()
    .then((saved) => {
      if (!saved) return;
      const savedAppId =
        typeof saved.selectedAppId === "number" ? saved.selectedAppId : null;
      const merged: PersistedSettings = {
        selectedAppId: savedAppId,
        defaults: {
          ...FALLBACK_SETTINGS.defaults,
          ...(saved.defaults || {}),
        },
      };
      cachedSettings = merged;
      setDefaults(merged.defaults);
      applyRes(merged.defaults.resolution);
      setLang(merged.defaults.lang);
      setUseMangoHud(merged.defaults.useMangoHud);
      setUseWineD3D(merged.defaults.useWineD3D);
      if (lockedAppId == null && merged.selectedAppId != null) {
        setSelectedAppId(merged.selectedAppId);
      }
    })
    .catch(() => {})
    .finally(() => setSettingsLoaded(true));
  }, [lockedAppId]);

  const persistSelectedApp = useCallback(
    (appid: number) => {
      if (lockedAppId != null) return;
      const next: PersistedSettings = {
        selectedAppId: appid,
        defaults: { ...defaultsRef.current },
      };
      cachedSettings = next;
      saveSettings(next).catch(() => {});
    },
    [lockedAppId]
  );

  const refreshInstalledApps = useCallback(async () => {
    if (lockedAppId != null) return;
    setRefreshingGames(true);
    const storeApps = loadInstalledAppsFromStore();
    if (storeApps.length > 0) {
      setInstalledApps(storeApps);
      setSelectedAppId((prev) => {
        const preferred = prev ?? cachedSettings.selectedAppId;
        if (preferred != null && storeApps.some((a) => a.appid === preferred)) {
          return preferred;
        }
        if (preferred != null) return preferred;
        return storeApps[0]?.appid ?? null;
      });
    }
    try {
      const backendApps = await getInstalledGames();
      const merged = mergeWithBackendApps(storeApps, Array.isArray(backendApps) ? backendApps : []);
      setInstalledApps(merged);
      setSelectedAppId((prev) => {
        const preferred = prev ?? cachedSettings.selectedAppId;
        if (preferred != null && merged.some((a) => a.appid === preferred)) {
          return preferred;
        }
        return merged[0]?.appid ?? null;
      });
    } catch {
      if (storeApps.length === 0) {
        setInstalledApps([]);
      } else {
        setSelectedAppId((prev) => {
          const preferred = prev ?? cachedSettings.selectedAppId;
          if (preferred != null && storeApps.some((a) => a.appid === preferred)) {
            return preferred;
          }
          return storeApps[0]?.appid ?? null;
        });
      }
    } finally {
      setRefreshingGames(false);
    }
  }, [lockedAppId]);

  // Load all installed games for QAM mode and listen for Steam app changes
  useEffect(() => {
    if (lockedAppId != null || !settingsLoaded) return;
    refreshInstalledApps();

    const SteamClient = (window as any).SteamClient;
    let timer: any = null;
    let handle: any = null;
    try {
      if (SteamClient?.Apps?.RegisterForAppOverviewChanges) {
        handle = SteamClient.Apps.RegisterForAppOverviewChanges(() => {
          if (timer) clearTimeout(timer);
          timer = setTimeout(() => {
            refreshInstalledApps();
          }, 500);
        });
      }
    } catch {}

    return () => {
      if (timer) clearTimeout(timer);
      try {
        handle?.unregister?.();
      } catch {}
    };
  }, [lockedAppId, settingsLoaded, refreshInstalledApps]);

  const handleCheckUpdate = async () => {
    if (checkingUpdate || updatingPlugin) return;
    setCheckingUpdate(true);
    setUpdateMsg("");
    try {
      const res = await checkPluginUpdate();
      if (res?.currentVersion) setPluginVersion(res.currentVersion);
      if (res?.ok) {
        lastAutoCheckAt = Date.now();
        cachedUpdateInfo = res.hasUpdate ? res : null;
        setUpdateInfo(res);
        if (res.hasUpdate) {
          const targetLabel =
            res.hasCunnyUpdate && res.hasPluginUpdate
              ? t.updateTagBoth
              : res.hasCunnyUpdate
              ? t.updateTagCunny
              : t.updateTagPlugin;
          const msg = `${t.updateAvailable}: v${res.latestVersion} (${targetLabel})`;
          setUpdateMsg(msg);
          notify({ title: t.pluginUpdateTitle, body: msg });
        } else {
          const msg = `${t.upToDate} (v${res.currentVersion})`;
          setUpdateMsg(msg);
          notify({ title: t.pluginUpdateTitle, body: msg });
        }
      } else {
        const errMsg = `${t.updateFailed}: ${res?.error || "Unknown error"}`;
        setUpdateMsg(errMsg);
        notify({ title: t.updateFailed, body: res?.error || "" });
      }
    } catch (e) {
      const errMsg = `${t.updateFailed}: ${String(e)}`;
      setUpdateMsg(errMsg);
      notify({ title: t.updateFailed, body: String(e) });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleUpdatePlugin = async () => {
    if (updatingPlugin || !updateInfo?.hasUpdate) return;
    const needCunny = Boolean(updateInfo.hasCunnyUpdate);
    const needPlugin = Boolean(updateInfo.hasPluginUpdate);

    if (needCunny && !updateInfo.cunnyDownloadUrl) {
      setUpdateMsg(t.cunnyUpdateFailed);
      notify({ title: t.updateFailed, body: t.cunnyUpdateFailed });
      return;
    }
    if (needPlugin && !updateInfo.downloadUrl) {
      setUpdateMsg(t.updateNoAsset);
      notify({ title: t.updateFailed, body: t.updateNoAsset });
      return;
    }

    setUpdatingPlugin(true);
    try {
      // Step 1: Update CuNNy runtime first; abort plugin update if this fails
      if (needCunny) {
        setUpdateMsg(t.updatingCunny);
        const cunnyRes = await updateCunnyRuntime(
          updateInfo.cunnyDownloadUrl,
          updateInfo.latestVersion
        );
        if (!cunnyRes?.ok) {
          const errDetail = cunnyRes?.error || "Unknown error";
          const errMsg = `${t.cunnyUpdateFailed}: ${errDetail}`;
          setUpdateMsg(errMsg);
          notify({ title: t.updateFailed, body: errMsg });
          return;
        }
        setCunnyInstalled(true);
        setConfirmUninstall(false);
      }

      // Step 2: Update Decky plugin only after CuNNy succeeded or had no update
      if (needPlugin) {
        setUpdateMsg(needCunny ? t.cunnyUpdatedNextPlugin : t.updatingPlugin);
        const res = await updatePlugin(updateInfo.downloadUrl);
        if (res?.ok) {
          if (res.version) setPluginVersion(res.version);
          const rel = await reloadPlugin().catch(() => ({ ok: false, restarting: false, error: "" }));
          const msg = rel?.restarting ? t.updateSuccessReload : t.updateSuccessManual;
          setUpdateMsg(msg);
          cachedUpdateInfo = null; setUpdateInfo(null);
          notify({ title: t.pluginUpdateTitle, body: msg });
        } else {
          const errMsg = `${t.updateFailed}: ${res?.error || "Unknown error"}`;
          setUpdateMsg(errMsg);
          notify({ title: t.updateFailed, body: res?.error || "" });
        }
      } else if (needCunny) {
        const msg = `${t.cunnyUpdateDone} (v${updateInfo.latestVersion})`;
        setUpdateMsg(msg);
        cachedUpdateInfo = null; setUpdateInfo(null);
        notify({ title: t.pluginUpdateTitle, body: msg });
      }
    } catch (e) {
      const errMsg = `${t.updateFailed}: ${String(e)}`;
      setUpdateMsg(errMsg);
      notify({ title: t.updateFailed, body: String(e) });
    } finally {
      setUpdatingPlugin(false);
    }
  };


  // Sync launch options when game changes
  useEffect(() => {
    if (!settingsLoaded || selectedAppId == null) return;
    fetchCurrentLaunchOptions(selectedAppId).then((cmd) => {
      setCurrentCmd(cmd);
      const parsed = parseCunnyOptions(cmd);
      if (parsed) {
        applyRes(parsed.resolution);
        setLang(parsed.lang);
        setUseMangoHud(parsed.useMangoHud);
        setUseWineD3D(parsed.useWineD3D);
      } else {
        const d = defaultsRef.current;
        applyRes(d.resolution);
        setLang(d.lang);
        setUseMangoHud(d.useMangoHud);
        setUseWineD3D(d.useWineD3D);
      }
    });
  }, [selectedAppId, settingsLoaded]);

  const resOptions = useMemo<PickerOption<string>[]>(
    () => [
      { data: "1920 1080", label: "1920x1080 (16:9)" },
      { data: "1280 720", label: "1280x720 (16:9)" },
      { data: "1024 768", label: "1024x768 (4:3)" },
      { data: "800 600", label: "800x600 (4:3)" },
      { data: "__custom__", label: t.customRes },
    ],
    [t, isCustomRes, customWidth, customHeight]
  );

  const langOptions = useMemo<PickerOption<string>[]>(
    () => [
      { data: "", label: t.langDefault },
      { data: "ja_JP.UTF-8", label: "ja_JP.UTF-8" },
      { data: "zh_CN.UTF-8", label: "zh_CN.UTF-8" },
      { data: "zh_TW.UTF-8", label: "zh_TW.UTF-8" },
      { data: "zh_HK.UTF-8", label: "zh_HK.UTF-8" },
      { data: "zh_SG.UTF-8", label: "zh_SG.UTF-8" },
      { data: "en_US.UTF-8", label: "en_US.UTF-8" },
    ],
    [t]
  );

  const generatedCmd = useMemo(() => {
    const parts: string[] = [];
    if (useMangoHud) parts.push("MANGOHUD=1 MANGOHUD_CONFIG=full");
    if (lang) parts.push(`LANG=${lang}`);
    if (useWineD3D) parts.push("PROTON_USE_WINED3D=1");
    parts.push(`~/.local/bin/cunny-run ${resolution} %command%`);
    return parts.join(" ");
  }, [resolution, lang, useMangoHud, useWineD3D]);


  const handleApply = async () => {
    if (selectedAppId == null) return;
    const SteamClient = (window as any).SteamClient;
    if (!SteamClient?.Apps?.SetAppLaunchOptions) {
      notify({ title: t.toastFailed, body: t.toastNoApi });
      return;
    }
    persistSelectedApp(selectedAppId);
    await saveBackup(String(selectedAppId), currentCmd);
    SteamClient.Apps.SetAppLaunchOptions(selectedAppId, generatedCmd);
    setCurrentCmd(generatedCmd);
    notify({ title: t.toastApplied, body: generatedCmd });
  };

  const handleRestore = async () => {
    if (selectedAppId == null) return;
    const SteamClient = (window as any).SteamClient;
    persistSelectedApp(selectedAppId);
    const backup = await getBackup(String(selectedAppId));
    SteamClient?.Apps?.SetAppLaunchOptions?.(selectedAppId, backup);
    await clearBackup(String(selectedAppId));
    setCurrentCmd(backup);
    const d = defaultsRef.current;
    applyRes(d.resolution);
    setLang(d.lang);
    setUseMangoHud(d.useMangoHud);
    setUseWineD3D(d.useWineD3D);
    notify({
      title: t.toastRestored,
      body: backup ? backup : t.toastCleared,
    });
  };

  const gameOptions =
  installedApps.length > 0
  ? installedApps.map((a) => ({ data: a.appid, label: a.display_name }))
  : [{ data: -1, label: t.noGames }];

  // In-panel sub-page picker
  let pickerView: ReactNode = null;
  if (activePicker !== null) {
    let pickerTitle = "";
    let items: { key: string; label: string; selected: boolean; onPick: () => void }[] = [];

    if (activePicker === "game") {
      pickerTitle = t.game;
      items = installedApps.map((app) => ({
        key: String(app.appid),
                                          label: app.display_name,
                                          selected: app.appid === selectedAppId,
                                          onPick: () => {
                                            setSelectedAppId(app.appid);
                                            persistSelectedApp(app.appid);
                                            setActivePicker(null);
                                          },
      }));
    } else if (activePicker === "res") {
      pickerTitle = t.nativeRes;
      items = resOptions.map((opt) => ({
        key: opt.data,
        label: opt.label,
        selected: opt.data === "__custom__" ? isCustomRes : !isCustomRes && opt.data === resolution,
        onPick: () => {
          if (opt.data === "__custom__") {
            if (!isCustomRes) {
              setCustomWidth("");
              setCustomHeight("");
            }
            setIsCustomRes(true);
          } else {
            setIsCustomRes(false);
            setResolution(opt.data);
          }
          setActivePicker(null);
        },
      }));
    } else if (activePicker === "lang") {
      pickerTitle = t.locale;
      items = langOptions.map((opt) => ({
        key: opt.data || "__default__",
        label: opt.label,
        selected: opt.data === lang,
        onPick: () => {
          setLang(opt.data);
          setActivePicker(null);
        },
      }));
    }

    pickerView = (
      <PanelSection title={pickerTitle}>
      <PanelSectionRow>
      <ButtonItem layout="below" onClick={() => setActivePicker(null)}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
      <FaArrowLeft />
      <span>{t.back}</span>
      </div>
      </ButtonItem>
      </PanelSectionRow>

      {activePicker === "game" && (
        <PanelSectionRow>
          <ButtonItem layout="below" disabled={refreshingGames} onClick={refreshInstalledApps}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
              <FaSync />
              <span>{refreshingGames ? t.refreshingGames : t.refreshGames}</span>
            </div>
          </ButtonItem>
        </PanelSectionRow>
      )}

      {items.map((item) => (
        <PanelSectionRow key={item.key}>
        <ButtonItem layout="below" onClick={item.onPick}>
        <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          width: "100%",
          fontWeight: item.selected ? 700 : 400,
        }}
        >
        <span
        style={{
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          textAlign: "left",
        }}
        >
        {item.label}
        </span>
        {item.selected && <FaCheck style={{ flexShrink: 0, marginLeft: "8px", color: "#1a9fff" }} />}
        </div>
        </ButtonItem>
        </PanelSectionRow>
      ))}
      </PanelSection>
    );
  }

  return (
    <Focusable
      className="cunny-all-bold"
      onCancelButton={
        activePicker !== null
          ? (e: any) => {
              e?.preventDefault?.();
              e?.stopPropagation?.();
              setActivePicker(null);
            }
          : undefined
      }
      onCancelActionDescription={activePicker !== null ? t.back : undefined}
    >
      <style>{".cunny-all-bold, .cunny-all-bold * { font-weight: 700 !important; } .cunny-all-bold [class*='PanelSectionRow'] { margin-top: 0 !important; margin-bottom: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; } .cunny-all-bold [class*='_Field_'] { padding-top: 10px !important; padding-bottom: 10px !important; margin-top: 0 !important; margin-bottom: 0 !important; } .cunny-all-bold .cunny-custom-res-row { padding: 10px 0 !important; margin: 0 !important; border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important; box-sizing: border-box !important; } .cunny-all-bold .cunny-custom-res-row [class*='_Field_'] { padding-top: 0 !important; padding-bottom: 0 !important; margin: 0 !important; } .cunny-all-bold .cunny-custom-res-row input { margin: 0 !important; } .cunny-all-bold .cunny-preview-box { width: 100% !important; padding: 10px 0 !important; margin: 0 !important; border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important; box-sizing: border-box !important; } .cunny-all-bold .cunny-preview-box > div { padding: 0 !important; margin-top: 0 !important; } .cunny-all-bold .cunny-preview-box > div:last-child { margin-bottom: 0 !important; } .cunny-all-bold .cunny-update-box { width: 100% !important; padding: 10px 0 !important; margin: 0 !important; border-top: 1px solid rgba(255, 255, 255, 0.15) !important; box-sizing: border-box !important; } .cunny-all-bold .cunny-update-box > div { padding: 0 !important; margin-top: 0 !important; } .cunny-all-bold .cunny-update-box > div:last-child { margin-bottom: 0 !important; }"}</style>
      {pickerView ? (<div key="cunny-picker-view">{pickerView}</div>) : (<div key="cunny-main-view">
          {pendingArchive && (
          <PanelSection>
            <PanelSectionRow>
            <div style={{ fontSize: "13px", marginBottom: "6px" }}>
              {t.delArchivePrompt} ({pendingArchive.name})
            </div>
            <ButtonItem layout="below" onClick={handleDeleteArchive}>
              {t.delArchiveBtn}
            </ButtonItem>
            <div style={{ height: "6px" }} />
            <ButtonItem layout="below" onClick={() => setPendingArchive(null)}>
              {t.keepArchiveBtn}
            </ButtonItem>
          </PanelSectionRow>
          </PanelSection>
        )}
        {!cunnyInstalled && (
          <PanelSection title={t.envWarningTitle}>
          <PanelSectionRow>
            <ButtonItem
              layout="below"
              disabled={injecting || downloadingCunny}
              onClick={needDownloadCunny ? handleDownloadCunny : handleInjectCunny}
            >
              {injecting
                ? t.injectBusy
                : downloadingCunny
                ? t.downloadingCunny
                : needDownloadCunny
                ? t.downloadCunnyBtn
                : t.injectBtn}
            </ButtonItem>
            <div style={{ fontSize: "12px", opacity: 0.75, marginTop: "6px" }}>
              {injectMsg || t.injectHint}
            </div>
          </PanelSectionRow>
        <PanelSectionRow>
      <div style={{ fontSize: "12px", color: "#ff6b6b" }}>{t.envWarningBody}</div>
      </PanelSectionRow>
      </PanelSection>
    )}

    {lockedAppId != null ? (
      <PanelSection title={t.game}>
      <PanelSectionRow>
      <div style={{ fontSize: "16px", fontWeight: 700 }}>
      {getAppDisplayName(lockedAppId)}
      </div>
      </PanelSectionRow>
      <PanelSectionRow>
      <ButtonItem layout="below" onClick={() => Navigation.NavigateBack()}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
      <FaArrowLeft />
      <span>{t.back}</span>
      </div>
      </ButtonItem>
      </PanelSectionRow>
      </PanelSection>
    ) : null}

      <PanelSection>
        {lockedAppId == null && (
          <PanelSectionRow>
            <PickerField
              label={<span style={{ fontWeight: 700 }}>{t.game}</span>}
              options={gameOptions}
              selectedValue={selectedAppId ?? -1}
              onOpen={() => {
                refreshInstalledApps();
                setActivePicker("game");
              }}
            />
          </PanelSectionRow>
        )}
    <PanelSectionRow>
          <PickerField
            label={t.nativeRes}
            options={resOptions}
            selectedValue={isCustomRes ? "__custom__" : resolution}
            onOpen={() => setActivePicker("res")}
          />
        </PanelSectionRow>

        {isCustomRes && (
          <PanelSectionRow>
            <Focusable
              className="cunny-custom-res-row"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                width: "100%",
                padding: "10px 0",
                borderBottom: "1px solid rgba(255, 255, 255, 0.15)",
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <TextField
                  mustBeNumeric
                  style={{ textAlign: "center" }}
                  value={customWidth}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "");
                    setCustomWidth(v);
                    if (v && customHeight) setResolution(`${v} ${customHeight}`);
                  }}
                />
              </div>
              <span style={{ flexShrink: 0, fontSize: "16px" }}>x</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <TextField
                  mustBeNumeric
                  style={{ textAlign: "center" }}
                  value={customHeight}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, "");
                    setCustomHeight(v);
                    if (customWidth && v) setResolution(`${customWidth} ${v}`);
                  }}
                />
              </div>
            </Focusable>
          </PanelSectionRow>
        )}

    <PanelSectionRow>
    <PickerField
    label={t.locale}
    options={langOptions}
    selectedValue={lang}
    onOpen={() => setActivePicker("lang")}
    />
    </PanelSectionRow>

    <PanelSectionRow>
    <ToggleField
    label="MANGOHUD=1"
    description={t.useMangoHudDesc}
    checked={useMangoHud}
    onChange={setUseMangoHud}
    />
    </PanelSectionRow>

    <PanelSectionRow>
    <ToggleField
    label="PROTON_USE_WINED3D=1"
    description={
              <span>
                {t.wineD3DDesc}
                {engineInfo?.found && (
                  <span
                    style={{
                      display: "block",
                      marginTop: "4px",
                    }}
                  >
                    {`${t.detectPrefix}: ${[engineInfo.engine, engineInfo.dx].filter(Boolean).join(" / ")} - ${engineInfo.recommendWineD3D ? t.detectRecOn : t.detectRecOff}`}
                  </span>
                )}
              </span>
            }
    checked={useWineD3D}
    onChange={setUseWineD3D}
    />
    </PanelSectionRow>
    
        <PanelSectionRow>
          <div className="cunny-preview-box">
            <div style={{ fontSize: "16px", marginBottom: "8px" }}>{t.previewActions}</div>
            <div style={{ fontSize: "11px", wordBreak: "break-all", opacity: 0.85 }}>
    <div>
    <span>{t.current}</span>
    {currentCmd || t.empty}
    </div>
    <div style={{ marginTop: "6px" }}>
    <span>{t.pending}</span>
    {generatedCmd}
    </div>
    </div>
          </div>
        </PanelSectionRow>

    <PanelSectionRow>
    <ButtonItem layout="below" disabled={!cunnyInstalled || (selectedAppId == null)} onClick={handleApply}>
    {t.apply}
    </ButtonItem>
    </PanelSectionRow>

    <PanelSectionRow>
    <ButtonItem layout="below" disabled={!cunnyInstalled || (selectedAppId == null)} onClick={handleRestore}>
    {t.restore}
    </ButtonItem>
    </PanelSectionRow>
    
        {cunnyInstalled && (
          <PanelSectionRow>
            <ButtonItem layout="below" disabled={uninstalling} onClick={handleUninstallCunny}>
              {uninstalling ? t.uninstallBusy : confirmUninstall ? t.uninstallConfirm : t.uninstallBtn}
            </ButtonItem>
          </PanelSectionRow>
        )}
        <PanelSectionRow>
          <div className="cunny-update-box">
            <div style={{ fontSize: "16px", marginBottom: "8px" }}>{t.pluginUpdateTitle}</div>
            <div style={{ fontSize: "12px", opacity: 0.85 }}>
              {t.pluginVersion}: {pluginVersion ? `v${pluginVersion}` : "..."}
            </div>
          </div>
        </PanelSectionRow>
        <PanelSectionRow>
          <ButtonItem
            layout="below"
            disabled={checkingUpdate || updatingPlugin}
            onClick={handleCheckUpdate}
          >
            {checkingUpdate ? t.checkingUpdate : t.checkUpdateBtn}
          </ButtonItem>
        </PanelSectionRow>
        {updateInfo?.hasUpdate && (
          <PanelSectionRow>
            <ButtonItem
              layout="below"
              disabled={updatingPlugin}
              onClick={handleUpdatePlugin}
            >
              {updatingPlugin
                ? t.updatingPlugin
                : `${t.updateNowBtn} v${updateInfo.latestVersion}`}
            </ButtonItem>
          </PanelSectionRow>
        )}
        {updateMsg && (
          <PanelSectionRow>
            <div style={{ fontSize: "12px", opacity: 0.85, paddingTop: "4px", wordBreak: "break-word" }}>
              {updateMsg}
            </div>
          </PanelSectionRow>
        )}
      </PanelSection>
    </div>)}
    </Focusable>
  );
}

// Full-screen route view opened from Steam game context menu
function GameConfigPage() {
  return (
    <div
    className="cunny-all-bold"
      style={{
      marginTop: "40px",
      padding: "16px 28px 64px 28px",
      height: "calc(100vh - 40px)",
          overflowY: "auto",
          boxSizing: "border-box",
    }}
    >
    <div style={{ maxWidth: "560px", margin: "0 auto" }}>
    <div style={{ fontSize: "22px", fontWeight: 700, marginBottom: "12px" }}>
    {PLUGIN_NAME}
    </div>
    <Content lockedAppId={routeTargetAppId ?? undefined} />
    </div>
    </div>
  );
}

// Patch Steam LibraryContextMenu to add a shortcut directly in the game menu
function patchLibraryContextMenu(onSelectApp: (appid: number) => void) {
  let patch: any = null;
  try {
    let targetModule: any = null;
    let targetKey: string | null = null;

    findModuleChild((m: any) => {
      if (typeof m !== "object" || !m) return undefined;
      for (const prop in m) {
        if (
          m[prop]?.toString &&
          m[prop].toString().includes("().LibraryContextMenu")
        ) {
          for (const key in m) {
            const val = m[key];
            if (
              val?.toString &&
              val.toString().includes("createElement") &&
              val.toString().includes("navigator:")
            ) {
              targetModule = m;
              targetKey = key;
              return val;
            }
          }
        }
      }
      return undefined;
    });

    if (!targetModule || !targetKey) return () => {};

    const target = targetModule[targetKey];
    const injectMenuItem = (args: any[], ret: any) => {
      const appid: number | undefined =
      args?.[0]?.overview?.appid ??
      args?.[0]?.app?.appid ??
      args?.[0]?.appid;
      if (!appid || !ret) return ret;

      const container = findInReactTree(
        ret,
        (x: any) =>
        Array.isArray(x?.props?.children) &&
        x.props.children.some((c: any) => c?.props?.onSelected)
      );
      if (!container) return ret;

      const children: any[] = container.props.children;
      if (children.some((c: any) => c?.key === "cunny-4x16-nvl-item")) {
        return ret;
      }

      const item = (
        <MenuItem
        key="cunny-4x16-nvl-item"
        onSelected={() => onSelectApp(appid)}
        >
        {PLUGIN_NAME}
        </MenuItem>
      );

      const insertIdx = Math.max(0, children.length - 1);
      children.splice(insertIdx, 0, item);
      return ret;
    };

    if (target.prototype?.render) {
      patch = afterPatch(target.prototype, "render", injectMenuItem);
    } else {
      patch = afterPatch(targetModule, targetKey, injectMenuItem);
    }
  } catch (e) {
    console.error(`[${PLUGIN_NAME}] Context menu patch failed:`, e);
  }

  return () => {
    try {
      patch?.unpatch?.();
    } catch {}
  };
}

export default definePlugin(() => {
  routerHook.addRoute(ROUTE_PATH, GameConfigPage);

  const unpatchContextMenu = patchLibraryContextMenu((appid) => {
    routeTargetAppId = appid;
    Navigation.Navigate(ROUTE_PATH);
  });

  return {
    name: PLUGIN_NAME,
    titleView: <div className={staticClasses.Title + " cunny-all-bold"} style={{ fontWeight: 700 }}>{PLUGIN_NAME}</div>,
    content: <Content />,
    icon: <FaTv />,
    onDismount() {
      unpatchContextMenu();
      routerHook.removeRoute(ROUTE_PATH);
    },
  };
});
