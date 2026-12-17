import type { PersistedSettings, PickerOption } from "./types";

export const PLUGIN_NAME = "Galgame-CuNNy";
export const ROUTE_PATH = "/galgame-cunny-config";
export const CUSTOM_RES_VALUE = "__custom__";
export const AUTO_CHECK_COOLDOWN_MS = 3 * 60 * 60 * 1000;

export const SHADER_MODELS: readonly PickerOption<string>[] = [
  { data: "4x16-NVL", label: "4x16-NVL" },
  { data: "8x32-NVL", label: "8x32-NVL" },
  { data: "Fast-NVL", label: "Fast-NVL" },
];

export const PRESET_RESOLUTIONS: readonly PickerOption<string>[] = [
  // 16:9
  { data: "1920 1080", label: "1920x1080 (16:9)" },
  { data: "1600 900", label: "1600x900 (16:9)" },
  { data: "1440 810", label: "1440x810 (16:9)" },
  { data: "1366 768", label: "1366x768 (16:9)" },
  { data: "1280 720", label: "1280x720 (16:9)" },
  { data: "1024 576", label: "1024x576 (16:9)" },
  { data: "960 540", label: "960x540 (16:9)" },
  // 16:10
  { data: "1680 1050", label: "1680x1050 (16:10)" },
  { data: "1440 900", label: "1440x900 (16:10)" },
  { data: "1280 800", label: "1280x800 (16:10)" },
  { data: "1024 640", label: "1024x640 (16:10)" },
  { data: "1024 600", label: "1024x600 (16:10)" },
  { data: "800 500", label: "800x500 (16:10)" },
  // 4:3
  { data: "1280 960", label: "1280x960 (4:3)" },
  { data: "1024 768", label: "1024x768 (4:3)" },
  { data: "800 600", label: "800x600 (4:3)" },
  { data: "640 480", label: "640x480 (4:3)" },
];

export const PRESET_RES_VALUES = new Set<string>(PRESET_RESOLUTIONS.map((item) => item.data));

export const LOCALE_VALUES = [
  "ja_JP.UTF-8",
  "zh_CN.UTF-8",
  "zh_TW.UTF-8",
  "zh_HK.UTF-8",
  "zh_SG.UTF-8",
  "en_US.UTF-8",
] as const;

export const FPS_LIMIT_VALUES = ["", "30", "60", "90", "120"] as const;

export const FALLBACK_SETTINGS: PersistedSettings = {
  selectedAppId: null,
  nonGameAppIds: [],
  defaults: {
    model: "",
    resolution: "1920 1080",
    lang: "",
    fpsLimit: "60",
    useMangoHud: false,
    useWineD3D: false,
  },
};

export const PLUGIN_STYLES = [
  ".cunny-all-bold, .cunny-all-bold * { font-weight: 700 !important; }",
  ".cunny-all-bold [class*='PanelSectionRow'] { margin-top: 0 !important; margin-bottom: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }",
  ".cunny-all-bold [class*='_Field_'] { padding-top: 10px !important; padding-bottom: 10px !important; margin-top: 0 !important; margin-bottom: 0 !important; }",
  ".cunny-all-bold .cunny-custom-res-row { padding: 10px 0 !important; margin: 0 !important; border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important; box-sizing: border-box !important; }",
  ".cunny-all-bold .cunny-custom-res-row [class*='_Field_'] { padding-top: 0 !important; padding-bottom: 0 !important; margin: 0 !important; }",
  ".cunny-all-bold .cunny-custom-res-row input { margin: 0 !important; }",
  ".cunny-all-bold .cunny-preview-box { width: 100% !important; padding: 10px 0 !important; margin: 0 !important; border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important; box-sizing: border-box !important; }",
  ".cunny-all-bold .cunny-preview-box > div { padding: 0 !important; margin-top: 0 !important; }",
  ".cunny-all-bold .cunny-preview-box > div:last-child { margin-bottom: 0 !important; }",
  ".cunny-all-bold .cunny-update-box { width: 100% !important; padding: 10px 0 !important; margin: 0 !important; border-top: 1px solid rgba(255, 255, 255, 0.15) !important; box-sizing: border-box !important; }",
  ".cunny-all-bold .cunny-update-box > div { padding: 0 !important; margin-top: 0 !important; }",
  ".cunny-all-bold .cunny-update-box > div:last-child { margin-bottom: 0 !important; }",
].join(" ");
