import type { UiLang } from "./types";

export const TRANSLATIONS = {
  en: {
    contextMenuLabel: "Configure CuNNy",
    envWarningTitle: "Environment Warning",
    envWarningBody:
      "Built-in cunny-run or gamescope-cunny is missing or not executable. Please reinstall the plugin.",
    shaderModel: "Shader",
    game: "Game",
    noGames: "No installed games found",
    nonGameApps: "Hidden",
    moveToNonGame: "Hide",
    moveToGames: "Unhide",
    movedToNonGame: "Moved to Hidden",
    movedToGames: "Moved back to Games",
    noNonGameApps: "No hidden items",
    allMovedToNonGame: "All items are in Hidden",
    nestedRes: "Resolution",
    nestedResNote: "Default 720P, try 1080P if display issues occur",
    locale: "Locale",
    fpsLimit: "Frame Rate Limit",
    fpsUnlimited: "Unlimited",
    fpsUnit: " FPS",
    wineD3DDesc: "Required for some older engine titles",
    previewActions: "Preview",
    current: "Current: ",
    empty: "Empty",
    parenOpen: " (",
    parenClose: ")",
    apply: "Apply",
    restore: "Restore",
    restoreAll: "Restore All",
    restoreAllConfirm: "Confirm Restore All?",
    restoringAll: "Restoring All...",
    back: "Back",
    toastFailed: "Failed",
    toastNoApi: "SteamClient API not found",
    toastApplied: "Launch Options Applied",
    toastRestored: "Launch Options Restored",
    toastCleared: "Launch options cleared",
    toastRestoreAllDone: "Restore All Complete",
    toastRestoreAllCount: "Restored launch options for {count} game(s)",
    toastRestoreAllNone: "No launch options configured by this plugin were found",
    langDefault: "None",
    detectPrefix: "Detected",
    detectRecOn: "WineD3D recommended",
    detectRecOff: "Off recommended",
    pluginUpdateTitle: "Plugin Update",
    checkUpdateBtn: "Check for Updates",
    checkingUpdate: "Checking...",
    upToDate: "Already up to date",
    updateAvailable: "Update available",
    updateNowBtn: "Update to",
    updatingPlugin: "Downloading & Updating...",
    updateNoAsset: "No plugin .zip found in latest release",
    updateSuccessReload: "Updated! Reloading Decky...",
    updateSuccessManual: "Updated! Please reload Decky.",
    updateFailed: "Update failed",
  },
  zh: {
    contextMenuLabel: "设置CuNNy",
    envWarningTitle: "环境警告",
    envWarningBody:
      "未检测到插件内置的 cunny-run 或 gamescope-cunny 运行文件，请重新安装插件。",
    shaderModel: "着色器",
    game: "选择游戏",
    noGames: "未找到已安装游戏",
    nonGameApps: "隐藏",
    moveToNonGame: "移至隐藏",
    moveToGames: "取消隐藏",
    movedToNonGame: "已移至「隐藏」",
    movedToGames: "已移回游戏列表",
    noNonGameApps: "暂无隐藏项",
    allMovedToNonGame: "所有条目均已隐藏",
    nestedRes: "分辨率",
    nestedResNote: "默认720P，如遇到无法正常显示时请切换1080P尝试",
    locale: "语言环境",
    fpsLimit: "帧率限制",
    fpsUnlimited: "不限制",
    fpsUnit: "帧",
    wineD3DDesc: "部分旧引擎游戏需要开启",
    previewActions: "预览",
    current: "当前：",
    empty: "空",
    parenOpen: "（",
    parenClose: "）",
    apply: "应用",
    restore: "还原",
    restoreAll: "全部还原",
    restoreAllConfirm: "再点一次确认全部还原？",
    restoringAll: "正在全部还原...",
    back: "返回",
    toastFailed: "写入失败",
    toastNoApi: "未检测到 SteamClient 接口",
    toastApplied: "已写入超分启动项",
    toastRestored: "已还原启动项",
    toastCleared: "已清空启动选项",
    toastRestoreAllDone: "全部还原完成",
    toastRestoreAllCount: "已还原 {count} 个游戏的启动项",
    toastRestoreAllNone: "未发现使用本插件配置的启动项",
    langDefault: "不填写",
    detectPrefix: "检测",
    detectRecOn: "建议开启",
    detectRecOff: "建议关闭",
    pluginUpdateTitle: "插件更新",
    checkUpdateBtn: "检查插件更新",
    checkingUpdate: "正在检查更新...",
    upToDate: "已是最新版本",
    updateAvailable: "发现新版本",
    updateNowBtn: "更新至",
    updatingPlugin: "正在下载并更新...",
    updateNoAsset: "最新 Release 中未找到插件 zip 包",
    updateSuccessReload: "更新完成，正在重载 Decky...",
    updateSuccessManual: "更新完成，请手动重载 Decky",
    updateFailed: "更新失败",
  },
  ja: {
    contextMenuLabel: "CuNNyを設定",
    envWarningTitle: "環境エラー",
    envWarningBody:
      "プラグイン内蔵の cunny-run または gamescope-cunny が見つからないか実行できません。プラグインを再インストールしてください。",
    shaderModel: "シェーダー",
    game: "ゲーム",
    noGames: "インストール済みのゲームがありません",
    nonGameApps: "非表示",
    moveToNonGame: "非表示にする",
    moveToGames: "非表示を解除",
    movedToNonGame: "「非表示」へ移動しました",
    movedToGames: "ゲーム一覧へ戻しました",
    noNonGameApps: "非表示の項目はありません",
    allMovedToNonGame: "すべての項目が非表示です",
    nestedRes: "解像度",
    nestedResNote: "標準は720P、表示に問題がある場合は1080Pをお試しください",
    locale: "ロケール",
    fpsLimit: "フレームレート制限",
    fpsUnlimited: "無制限",
    fpsUnit: " FPS",
    wineD3DDesc: "一部古いエンジン作品で必要",
    previewActions: "プレビュー",
    current: "現在：",
    empty: "なし",
    parenOpen: "（",
    parenClose: "）",
    apply: "適用",
    restore: "元に戻す",
    restoreAll: "すべて元に戻す",
    restoreAllConfirm: "もう一度押してすべて元に戻す？",
    restoringAll: "すべて復元中...",
    back: "戻る",
    toastFailed: "失敗",
    toastNoApi: "SteamClient API が見つかりません",
    toastApplied: "起動オプションを適用しました",
    toastRestored: "起動オプションを復元しました",
    toastCleared: "起動オプションをクリアしました",
    toastRestoreAllDone: "すべて復元完了",
    toastRestoreAllCount: "{count} 件のゲームの起動オプションを復元しました",
    toastRestoreAllNone: "このプラグインで設定された起動オプションは見つかりませんでした",
    langDefault: "指定なし",
    detectPrefix: "検出",
    detectRecOn: "オン推奨",
    detectRecOff: "オフ推奨",
    pluginUpdateTitle: "プラグイン更新",
    checkUpdateBtn: "アップデートを確認",
    checkingUpdate: "確認中...",
    upToDate: "最新バージョンです",
    updateAvailable: "新しいバージョンがあります",
    updateNowBtn: "更新する",
    updatingPlugin: "ダウンロード・更新中...",
    updateNoAsset: "最新リリースにプラグインの zip が見つかりません",
    updateSuccessReload: "更新完了。Decky を再読み込みします...",
    updateSuccessManual: "更新完了。Decky を再読み込みしてください",
    updateFailed: "更新に失敗しました",
  },
} as const;

export type TranslationDict = (typeof TRANSLATIONS)[UiLang];

export function formatParenSuffix(
  base: string,
  detail: string | number,
  t: TranslationDict
): string {
  return `${base}${t.parenOpen}${detail}${t.parenClose}`;
}

let cachedSteamLang: UiLang | null = null;

function normalizeSteamLang(raw?: string): UiLang {
  const val = (raw ?? "").toLowerCase();
  if (val.startsWith("ja") || val.includes("japanese")) return "ja";
  if (val.startsWith("zh") || val.includes("chinese")) return "zh";
  return "en";
}

export function detectInitialLang(): UiLang {
  if (cachedSteamLang) return cachedSteamLang;
  const locMgr = (window as any).LocalizationManager;
  const fromSteam = locMgr?.m_rgLocalesToUse?.[0];
  if (fromSteam) return normalizeSteamLang(fromSteam);
  return normalizeSteamLang(navigator.language);
}

export function syncSteamUiLang(onChange?: (lang: UiLang) => void): void {
  const SteamClient = (window as any).SteamClient;
  if (!SteamClient?.Settings?.GetCurrentLanguage) return;
  SteamClient.Settings.GetCurrentLanguage()
    .then((l: string) => {
      if (!l) return;
      const normalized = normalizeSteamLang(l);
      cachedSteamLang = normalized;
      onChange?.(normalized);
    })
    .catch(() => {});
}
