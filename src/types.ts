export type UiLang = "en" | "zh" | "ja";

export type ActivePicker = "game" | "res" | "lang" | "fps" | null;

export interface PickerOption<T> {
  data: T;
  label: string;
}

export interface SimpleApp {
  appid: number;
  display_name: string;
}

export interface EngineDetectResult {
  found: boolean;
  engine: string;
  dx: string;
  recommendWineD3D: boolean;
  nativeWidth?: number;
  nativeHeight?: number;
  nativeRes?: string;
  nativeFps?: number;
  configSource?: string;
}

export interface CunnyEnvStatus {
  cunny_run: boolean;
  gamescope_bin: boolean;
  cunny_path: string;
}

export interface InstallCunnyResult {
  ok: boolean;
  missingArchive?: boolean;
  archivePath: string;
  archiveName: string;
  version?: string;
  error: string;
}

export interface BasicOpResult {
  ok: boolean;
  error: string;
}

export interface BackendInstalledApp {
  appid: number;
  display_name: string;
  source: string;
}

export interface PluginUpdateInfo {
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

export interface PluginUpdateApplyResult {
  ok: boolean;
  version: string;
  error: string;
}

export interface ReloadPluginResult {
  ok: boolean;
  restarting: boolean;
  error: string;
}

export interface DefaultPrefs {
  resolution: string;
  lang: string;
  fpsLimit: string;
  useMangoHud: boolean;
  useWineD3D: boolean;
}

export interface PersistedSettings {
  selectedAppId: number | null;
  defaults: DefaultPrefs;
}

export interface PendingArchive {
  path: string;
  name: string;
}
