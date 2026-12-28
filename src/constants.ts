import type { PersistedSettings, PickerOption } from "./types";

export const PLUGIN_NAME = "Galgame-CuNNy";
export const ROUTE_PATH = "/galgame-cunny-config";
export const ROUTE_PATTERN = `${ROUTE_PATH}/:appid`;
export const DEFAULT_SHADER_MODEL = "4x16-NVL";
export const AUTO_CHECK_COOLDOWN_MS = 3 * 60 * 60 * 1000;

export const SHADER_MODELS: readonly PickerOption<string>[] = [
  { data: "Fast-NVL", label: "Fast-NVL" },
  { data: "4x16-NVL", label: "4x16-NVL" },
  { data: "8x32-NVL", label: "8x32-NVL" },
];

export const LOCALE_VALUES = [
  "ja_JP.UTF-8",
  "zh_CN.UTF-8",
  "zh_HK.UTF-8",
  "en_US.UTF-8",
] as const;

export const NESTED_RES_OPTIONS: readonly PickerOption<string>[] = [
  { data: "720P", label: "720P" },
  { data: "1080P", label: "1080P" },
  { data: "1440P", label: "1440P" },
];

export const FPS_LIMIT_VALUES = ["", "30", "60", "90", "120"] as const;

export const FALLBACK_SETTINGS: PersistedSettings = {
  selectedAppId: null,
  nonGameAppIds: [],
  defaults: {
    model: DEFAULT_SHADER_MODEL,
    nestedRes: "720P",
    lang: "",
    fpsLimit: "60",
    useWineD3D: false,
  },
};

export const PLUGIN_STYLES = [
  ".cunny-all-bold, .cunny-all-bold * { font-weight: 700 !important; }",
  ".cunny-all-bold [class*='PanelSectionRow'] { margin-top: 0 !important; margin-bottom: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }",
  ".cunny-all-bold [class*='_Field_'] { padding-top: 10px !important; padding-bottom: 10px !important; margin-top: 0 !important; margin-bottom: 0 !important; }",
  ".cunny-all-bold .cunny-preview-box, .cunny-all-bold .cunny-note-box { width: 100% !important; padding: 10px 0 !important; margin: 0 !important; box-sizing: border-box !important; line-height: 1.35 !important; }",
  ".cunny-all-bold .cunny-preview-box { border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important; }",
  ".cunny-all-bold .cunny-note-box { border-top: 1px solid rgba(255, 255, 255, 0.15) !important; }",
  ".cunny-all-bold .cunny-preview-box > div, .cunny-all-bold .cunny-note-box > div { padding: 0 !important; margin-top: 0 !important; }",
  ".cunny-all-bold .cunny-preview-box > div:last-child, .cunny-all-bold .cunny-note-box > div:last-child { margin-bottom: 0 !important; }",
].join(" ");
