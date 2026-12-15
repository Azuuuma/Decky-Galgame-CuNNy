import { callable, toaster } from "@decky/api";
import type {
  BackendInstalledApp,
  BasicOpResult,
  CunnyEnvStatus,
  EngineDetectResult,
  InstallCunnyResult,
  PersistedSettings,
  PluginUpdateApplyResult,
  PluginUpdateInfo,
  ReloadPluginResult,
} from "./types";

export function notify(opts: { title: string; body?: string }) {
  toaster.toast({ title: opts.title, body: opts.body ?? "" });
}

export const detectGameEngine = callable<[appid: string], EngineDetectResult>("detect_game_engine");
export const installCunny = callable<[], InstallCunnyResult>("install_cunny");
export const downloadAndInstallCunny = callable<[], PluginUpdateApplyResult>(
  "download_and_install_cunny"
);
export const deleteArchive = callable<[archive_path: string], BasicOpResult>("delete_archive");
export const uninstallCunny = callable<[], BasicOpResult>("uninstall_cunny");
export const getInstalledGames = callable<[], BackendInstalledApp[]>("get_installed_games");
export const getPluginVersion = callable<[], string>("get_plugin_version");
export const checkPluginUpdate = callable<[], PluginUpdateInfo>("check_plugin_update");
export const updateCunnyRuntime = callable<[download_url: string, version: string], PluginUpdateApplyResult>(
  "update_cunny_runtime"
);
export const updatePlugin = callable<[download_url: string], PluginUpdateApplyResult>("update_plugin");
export const reloadPlugin = callable<[], ReloadPluginResult>("reload_plugin");
export const checkCunnyEnv = callable<[], CunnyEnvStatus>("check_cunny_env");
export const loadSettings = callable<[], PersistedSettings>("load_settings");
export const saveSettings = callable<[settings: PersistedSettings], boolean>("save_settings");
export const saveBackup = callable<[appid: string, original_cmd: string], boolean>("save_backup");
export const getBackup = callable<[appid: string], string>("get_backup");
export const clearBackup = callable<[appid: string], boolean>("clear_backup");
