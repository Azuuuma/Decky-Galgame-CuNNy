import { callable, toaster } from "@decky/api";
import type {
  BackendInstalledApp,
  CunnyEnvStatus,
  EngineDetectResult,
  PersistedSettings,
  PluginUpdateApplyResult,
  PluginUpdateInfo,
  ReloadPluginResult,
} from "./types";

export function notify(opts: { title: string; body?: string }) {
  toaster.toast({ title: opts.title, body: opts.body ?? "" });
}

export const detectGameEngine = callable<[appid: string], EngineDetectResult>("detect_game_engine");
export const getInstalledGames = callable<[], BackendInstalledApp[]>("get_installed_games");
export const getPluginVersion = callable<[], string>("get_plugin_version");
export const checkPluginUpdate = callable<[], PluginUpdateInfo>("check_plugin_update");
export const updatePlugin = callable<[download_url: string], PluginUpdateApplyResult>("update_plugin");
export const reloadPlugin = callable<[], ReloadPluginResult>("reload_plugin");
export const checkCunnyEnv = callable<[], CunnyEnvStatus>("check_cunny_env");
export const loadSettings = callable<[], PersistedSettings>("load_settings");
export const saveSettings = callable<[settings: PersistedSettings], boolean>("save_settings");
export const saveBackup = callable<[appid: string, original_cmd: string], boolean>("save_backup");
export const getBackup = callable<[appid: string], string>("get_backup");
export const getAllBackups = callable<[], Record<string, string>>("get_all_backups");
export const clearBackup = callable<[appid: string], boolean>("clear_backup");
export const clearBackups = callable<[appids: string[]], boolean>("clear_backups");
