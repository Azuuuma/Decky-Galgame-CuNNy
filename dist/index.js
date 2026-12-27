const manifest = {"name":"Galgame-CuNNy"};
const API_VERSION = 3;
const internalAPIConnection = window.__DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit;
if (!internalAPIConnection) {
    throw new Error('[@decky/api]: Failed to connect to the loader as as the loader API was not initialized. This is likely a bug in Decky Loader.');
}
let api;
try {
    api = internalAPIConnection.connect(API_VERSION, manifest.name);
}
catch {
    api = internalAPIConnection.connect(1, manifest.name);
    console.warn(`[@decky/api] Requested API version ${API_VERSION} but the running loader only supports version 1. Some features may not work.`);
}
if (api._version != API_VERSION) {
    console.warn(`[@decky/api] Requested API version ${API_VERSION} but the running loader only supports version ${api._version}. Some features may not work.`);
}
const callable = api.callable;
const routerHook = api.routerHook;
const toaster = api.toaster;
const definePlugin = (fn) => {
    return (...args) => {
        return fn(...args);
    };
};

var DefaultContext = {
  color: undefined,
  size: undefined,
  className: undefined,
  style: undefined,
  attr: undefined
};
var IconContext = SP_REACT.createContext && /*#__PURE__*/SP_REACT.createContext(DefaultContext);

var _excluded = ["attr", "size", "title"];
function _objectWithoutProperties(e, t) { if (null == e) return {}; var o, r, i = _objectWithoutPropertiesLoose(e, t); if (Object.getOwnPropertySymbols) { var n = Object.getOwnPropertySymbols(e); for (r = 0; r < n.length; r++) o = n[r], -1 === t.indexOf(o) && {}.propertyIsEnumerable.call(e, o) && (i[o] = e[o]); } return i; }
function _objectWithoutPropertiesLoose(r, e) { if (null == r) return {}; var t = {}; for (var n in r) if ({}.hasOwnProperty.call(r, n)) { if (-1 !== e.indexOf(n)) continue; t[n] = r[n]; } return t; }
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), true).forEach(function (r) { _defineProperty(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }
function _defineProperty(e, r, t) { return (r = _toPropertyKey(r)) in e ? Object.defineProperty(e, r, { value: t, enumerable: true, configurable: true, writable: true }) : e[r] = t, e; }
function _toPropertyKey(t) { var i = _toPrimitive(t, "string"); return "symbol" == typeof i ? i : i + ""; }
function _toPrimitive(t, r) { if ("object" != typeof t || !t) return t; var e = t[Symbol.toPrimitive]; if (void 0 !== e) { var i = e.call(t, r); if ("object" != typeof i) return i; throw new TypeError("@@toPrimitive must return a primitive value."); } return ("string" === r ? String : Number)(t); }
function Tree2Element(tree) {
  return tree && tree.map((node, i) => /*#__PURE__*/SP_REACT.createElement(node.tag, _objectSpread({
    key: i
  }, node.attr), Tree2Element(node.child)));
}
function GenIcon(data) {
  return props => /*#__PURE__*/SP_REACT.createElement(IconBase, _extends({
    attr: _objectSpread({}, data.attr)
  }, props), Tree2Element(data.child));
}
function IconBase(props) {
  var elem = conf => {
    var attr = props.attr,
      size = props.size,
      title = props.title,
      svgProps = _objectWithoutProperties(props, _excluded);
    var computedSize = size || conf.size || "1em";
    var className;
    if (conf.className) className = conf.className;
    if (props.className) className = (className ? className + " " : "") + props.className;
    return /*#__PURE__*/SP_REACT.createElement("svg", _extends({
      stroke: "currentColor",
      fill: "currentColor",
      strokeWidth: "0"
    }, conf.attr, attr, svgProps, {
      className: className,
      style: _objectSpread(_objectSpread({
        color: props.color || conf.color
      }, conf.style), props.style),
      height: computedSize,
      width: computedSize,
      xmlns: "http://www.w3.org/2000/svg"
    }), title && /*#__PURE__*/SP_REACT.createElement("title", null, title), props.children);
  };
  return IconContext !== undefined ? /*#__PURE__*/SP_REACT.createElement(IconContext.Consumer, null, conf => elem(conf)) : elem(DefaultContext);
}

// THIS FILE IS AUTO GENERATED
function FaTv (props) {
  return GenIcon({"attr":{"viewBox":"0 0 640 512"},"child":[{"tag":"path","attr":{"d":"M592 0H48A48 48 0 0 0 0 48v320a48 48 0 0 0 48 48h240v32H112a16 16 0 0 0-16 16v32a16 16 0 0 0 16 16h416a16 16 0 0 0 16-16v-32a16 16 0 0 0-16-16H352v-32h240a48 48 0 0 0 48-48V48a48 48 0 0 0-48-48zm-16 352H64V64h512z"},"child":[]}]})(props);
}function FaEyeSlash (props) {
  return GenIcon({"attr":{"viewBox":"0 0 640 512"},"child":[{"tag":"path","attr":{"d":"M320 400c-75.85 0-137.25-58.71-142.9-133.11L72.2 185.82c-13.79 17.3-26.48 35.59-36.72 55.59a32.35 32.35 0 0 0 0 29.19C89.71 376.41 197.07 448 320 448c26.91 0 52.87-4 77.89-10.46L346 397.39a144.13 144.13 0 0 1-26 2.61zm313.82 58.1l-110.55-85.44a331.25 331.25 0 0 0 81.25-102.07 32.35 32.35 0 0 0 0-29.19C550.29 135.59 442.93 64 320 64a308.15 308.15 0 0 0-147.32 37.7L45.46 3.37A16 16 0 0 0 23 6.18L3.37 31.45A16 16 0 0 0 6.18 53.9l588.36 454.73a16 16 0 0 0 22.46-2.81l19.64-25.27a16 16 0 0 0-2.82-22.45zm-183.72-142l-39.3-30.38A94.75 94.75 0 0 0 416 256a94.76 94.76 0 0 0-121.31-92.21A47.65 47.65 0 0 1 304 192a46.64 46.64 0 0 1-1.54 10l-73.61-56.89A142.31 142.31 0 0 1 320 112a143.92 143.92 0 0 1 144 144c0 21.63-5.29 41.79-13.9 60.11z"},"child":[]}]})(props);
}function FaChevronRight (props) {
  return GenIcon({"attr":{"viewBox":"0 0 320 512"},"child":[{"tag":"path","attr":{"d":"M285.476 272.971L91.132 467.314c-9.373 9.373-24.569 9.373-33.941 0l-22.667-22.667c-9.357-9.357-9.375-24.522-.04-33.901L188.505 256 34.484 101.255c-9.335-9.379-9.317-24.544.04-33.901l22.667-22.667c9.373-9.373 24.569-9.373 33.941 0L285.475 239.03c9.373 9.372 9.373 24.568.001 33.941z"},"child":[]}]})(props);
}function FaChevronDown (props) {
  return GenIcon({"attr":{"viewBox":"0 0 448 512"},"child":[{"tag":"path","attr":{"d":"M207.029 381.476L12.686 187.132c-9.373-9.373-9.373-24.569 0-33.941l22.667-22.667c9.357-9.357 24.522-9.375 33.901-.04L224 284.505l154.745-154.021c9.379-9.335 24.544-9.317 33.901.04l22.667 22.667c9.373 9.373 9.373 24.569 0 33.941L240.971 381.476c-9.373 9.372-24.569 9.372-33.942 0z"},"child":[]}]})(props);
}function FaCheck (props) {
  return GenIcon({"attr":{"viewBox":"0 0 512 512"},"child":[{"tag":"path","attr":{"d":"M173.898 439.404l-166.4-166.4c-9.997-9.997-9.997-26.206 0-36.204l36.203-36.204c9.997-9.998 26.207-9.998 36.204 0L192 312.69 432.095 72.596c9.997-9.997 26.207-9.997 36.204 0l36.203 36.204c9.997 9.997 9.997 26.206 0 36.204l-294.4 294.401c-9.998 9.997-26.207 9.997-36.204-.001z"},"child":[]}]})(props);
}function FaArrowLeft (props) {
  return GenIcon({"attr":{"viewBox":"0 0 448 512"},"child":[{"tag":"path","attr":{"d":"M257.5 445.1l-22.2 22.2c-9.4 9.4-24.6 9.4-33.9 0L7 273c-9.4-9.4-9.4-24.6 0-33.9L201.4 44.7c9.4-9.4 24.6-9.4 33.9 0l22.2 22.2c9.5 9.5 9.3 25-.4 34.3L136.6 216H424c13.3 0 24 10.7 24 24v32c0 13.3-10.7 24-24 24H136.6l120.5 114.8c9.8 9.3 10 24.8.4 34.3z"},"child":[]}]})(props);
}

function notify(opts) {
    toaster.toast({ title: opts.title, body: opts.body ?? "" });
}
const detectGameEngine = callable("detect_game_engine");
const getInstalledGames = callable("get_installed_games");
const checkPluginUpdate = callable("check_plugin_update");
const updatePlugin = callable("update_plugin");
const reloadPlugin = callable("reload_plugin");
const checkCunnyEnv = callable("check_cunny_env");
const loadSettings = callable("load_settings");
const saveSettings = callable("save_settings");
const saveBackup = callable("save_backup");
const getBackup = callable("get_backup");
const getAllBackups = callable("get_all_backups");
const clearBackup = callable("clear_backup");
const clearBackups = callable("clear_backups");

function PickerField({ label, options, selectedValue, fallbackLabel, onOpen, disabled, containerRef, }) {
    const current = options.find((o) => o.data === selectedValue);
    const displayLabel = current ? current.label : fallbackLabel ?? "(none)";
    return (SP_JSX.jsx("div", { ref: containerRef, style: { width: "100%" }, children: SP_JSX.jsx(DFL.ButtonItem, { label: label, layout: "below", disabled: disabled, onClick: onOpen, children: SP_JSX.jsxs("div", { style: {
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    width: "100%",
                }, children: [SP_JSX.jsx("span", { style: {
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            textAlign: "left",
                        }, children: displayLabel }), SP_JSX.jsx(FaChevronDown, { style: { flexShrink: 0, marginLeft: "8px", opacity: 0.8 } })] }) }) }));
}

function focusElementInBox(box) {
    if (!box)
        return;
    const btn = box.querySelector('button, [tabindex]:not([tabindex="-1"])');
    if (btn) {
        btn.focus();
        btn.scrollIntoView({ block: "nearest" });
    }
}
function PickerView({ title, items, emptyText, footerLink, footerNotes, centerLabels, initialFocusKey, onInitialFocusConsumed, }) {
    const itemRefs = SP_REACT.useRef({});
    const footerRef = SP_REACT.useRef(null);
    const pendingFocusKeyRef = SP_REACT.useRef(null);
    const didInitialFocusRef = SP_REACT.useRef(false);
    SP_REACT.useEffect(() => {
        let key = initialFocusKey ?? pendingFocusKeyRef.current;
        if (!key && !didInitialFocusRef.current) {
            didInitialFocusRef.current = true;
            key =
                items.find((i) => i.selected)?.key ??
                    items[0]?.key ??
                    footerLink?.key ??
                    null;
        }
        if (!key)
            return;
        pendingFocusKeyRef.current = null;
        const timer = setTimeout(() => {
            if (footerLink && key === footerLink.key) {
                focusElementInBox(footerRef.current);
            }
            else if (itemRefs.current[key]) {
                focusElementInBox(itemRefs.current[key]);
            }
            else if (footerRef.current) {
                focusElementInBox(footerRef.current);
            }
            if (initialFocusKey) {
                onInitialFocusConsumed?.();
            }
        }, 40);
        return () => clearTimeout(timer);
    }, [items, footerLink, initialFocusKey, onInitialFocusConsumed]);
    const handleSecondaryAction = (idx, item) => {
        if (!item.onSecondaryAction)
            return;
        if (idx + 1 < items.length) {
            pendingFocusKeyRef.current = items[idx + 1].key;
        }
        else if (idx > 0) {
            pendingFocusKeyRef.current = items[idx - 1].key;
        }
        else if (footerLink) {
            pendingFocusKeyRef.current = footerLink.key;
        }
        item.onSecondaryAction();
    };
    return (SP_JSX.jsxs(DFL.PanelSection, { title: title, children: [items.length === 0 && emptyText && (SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx("div", { style: { fontSize: "12px", opacity: 0.85, lineHeight: 1.35, padding: "10px 0" }, children: emptyText }) })), items.map((item, idx) => {
                const button = (SP_JSX.jsx(DFL.ButtonItem, { layout: "below", onClick: item.onPick, children: SP_JSX.jsxs("div", { style: {
                            display: "flex",
                            justifyContent: centerLabels ? "center" : "space-between",
                            alignItems: "center",
                            position: centerLabels ? "relative" : undefined,
                            width: "100%",
                            fontWeight: item.selected ? 700 : 400,
                        }, children: [SP_JSX.jsx("span", { style: {
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    textAlign: centerLabels ? "center" : "left",
                                    padding: centerLabels ? "0 22px" : undefined,
                                }, children: item.label }), item.selected && (SP_JSX.jsx(FaCheck, { style: centerLabels
                                    ? { position: "absolute", right: 0, flexShrink: 0, color: "#1a9fff" }
                                    : { flexShrink: 0, marginLeft: "8px", color: "#1a9fff" } }))] }) }));
                return (SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx("div", { ref: (el) => {
                            itemRefs.current[item.key] = el;
                        }, style: { width: "100%" }, children: item.onSecondaryAction ? (SP_JSX.jsx(DFL.Focusable, { onSecondaryButton: (e) => {
                                e?.preventDefault?.();
                                e?.stopPropagation?.();
                                handleSecondaryAction(idx, item);
                            }, onSecondaryActionDescription: item.secondaryActionDescription, children: button })) : (button) }) }, item.key));
            }), footerLink && (SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx("div", { ref: footerRef, style: { width: "100%" }, children: SP_JSX.jsx(DFL.ButtonItem, { layout: "below", onClick: footerLink.onOpen, children: SP_JSX.jsxs("div", { style: {
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                width: "100%",
                            }, children: [SP_JSX.jsxs("div", { style: {
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        minWidth: 0,
                                    }, children: [SP_JSX.jsx(FaEyeSlash, { style: { flexShrink: 0, opacity: 0.85 } }), SP_JSX.jsx("span", { style: {
                                                overflow: "hidden",
                                                textOverflow: "ellipsis",
                                                whiteSpace: "nowrap",
                                                textAlign: "left",
                                            }, children: typeof footerLink.count === "number"
                                                ? `${footerLink.label} (${footerLink.count})`
                                                : footerLink.label })] }), SP_JSX.jsxs("div", { style: { display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }, children: [footerLink.hasSelected && SP_JSX.jsx(FaCheck, { style: { color: "#1a9fff" } }), SP_JSX.jsx(FaChevronRight, { style: { opacity: 0.8 } })] })] }) }) }) }, footerLink.key)), footerNotes && footerNotes.length > 0 && (SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx("div", { className: "cunny-note-box", children: SP_JSX.jsx("div", { style: { fontSize: "12px", opacity: 0.85, lineHeight: 1.35, wordBreak: "break-word" }, children: footerNotes.map((line, i) => (SP_JSX.jsx("div", { style: i > 0 ? { marginTop: "6px" } : undefined, children: line }, i))) }) }) }))] }));
}

const PLUGIN_NAME = "Galgame-CuNNy";
const ROUTE_PATH = "/galgame-cunny-config";
const DEFAULT_SHADER_MODEL = "4x16-NVL";
const AUTO_CHECK_COOLDOWN_MS = 3 * 60 * 60 * 1000;
const SHADER_MODELS = [
    { data: "Fast-NVL", label: "Fast-NVL" },
    { data: "4x16-NVL", label: "4x16-NVL" },
    { data: "8x32-NVL", label: "8x32-NVL" },
];
const LOCALE_VALUES = [
    "ja_JP.UTF-8",
    "zh_CN.UTF-8",
    "zh_HK.UTF-8",
    "en_US.UTF-8",
];
const NESTED_RES_OPTIONS = [
    { data: "720P", label: "720P" },
    { data: "1080P", label: "1080P" },
    { data: "1440P", label: "1440P" },
];
const FPS_LIMIT_VALUES = ["", "30", "60", "90", "120"];
const FALLBACK_SETTINGS = {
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
const PLUGIN_STYLES = [
    ".cunny-all-bold, .cunny-all-bold * { font-weight: 700 !important; }",
    ".cunny-all-bold [class*='PanelSectionRow'] { margin-top: 0 !important; margin-bottom: 0 !important; padding-top: 0 !important; padding-bottom: 0 !important; }",
    ".cunny-all-bold [class*='_Field_'] { padding-top: 10px !important; padding-bottom: 10px !important; margin-top: 0 !important; margin-bottom: 0 !important; }",
    ".cunny-all-bold .cunny-preview-box, .cunny-all-bold .cunny-note-box { width: 100% !important; padding: 10px 0 !important; margin: 0 !important; box-sizing: border-box !important; line-height: 1.35 !important; }",
    ".cunny-all-bold .cunny-preview-box { border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important; }",
    ".cunny-all-bold .cunny-note-box { border-top: 1px solid rgba(255, 255, 255, 0.15) !important; }",
    ".cunny-all-bold .cunny-preview-box > div, .cunny-all-bold .cunny-note-box > div { padding: 0 !important; margin-top: 0 !important; }",
    ".cunny-all-bold .cunny-preview-box > div:last-child, .cunny-all-bold .cunny-note-box > div:last-child { margin-bottom: 0 !important; }",
].join(" ");

const TRANSLATIONS = {
    en: {
        envWarningTitle: "Environment Warning",
        envWarningBody: "Built-in cunny-run or gamescope-cunny is missing or not executable. Please reinstall the plugin.",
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
        pending: "Pending: ",
        empty: "(empty)",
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
        envWarningTitle: "环境警告",
        envWarningBody: "未检测到插件内置的 cunny-run 或 gamescope-cunny 运行文件，请重新安装插件。",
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
        pending: "将写入：",
        empty: "（空）",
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
        envWarningTitle: "環境エラー",
        envWarningBody: "プラグイン内蔵の cunny-run または gamescope-cunny が見つからないか実行できません。プラグインを再インストールしてください。",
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
        pending: "適用後：",
        empty: "（なし）",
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
};
function normalizeSteamLang(raw) {
    const val = (raw ?? "").toLowerCase();
    if (val.startsWith("ja") || val.includes("japanese"))
        return "ja";
    if (val.startsWith("zh") || val.includes("chinese"))
        return "zh";
    return "en";
}
function detectInitialLang() {
    const locMgr = window.LocalizationManager;
    const fromSteam = locMgr?.m_rgLocalesToUse?.[0];
    if (fromSteam)
        return normalizeSteamLang(fromSteam);
    return normalizeSteamLang(navigator.language);
}

function isSupportedGameType(appType) {
    return appType === 1 || appType === 8 || appType === 1073741824;
}
function isAppInstalledLocally(a) {
    if (!a)
        return false;
    if (a.app_type === 1073741824)
        return true;
    if (a.installed === true || a.installed_locally === true)
        return true;
    if (a.local_per_client_data?.installed === true)
        return true;
    if (Array.isArray(a.per_client_data) &&
        a.per_client_data.some((c) => c?.installed === true)) {
        return true;
    }
    return false;
}
// Load all installed Steam games and Non-Steam shortcuts from Steam client stores
function loadInstalledAppsFromStore() {
    const store = window.collectionStore;
    const appStore = window.appStore;
    const appMap = new Map();
    const addApp = (a) => {
        if (!a || typeof a.appid !== "number")
            return;
        const name = a.display_name || `App ${a.appid}`;
        if (!appMap.has(a.appid)) {
            appMap.set(a.appid, { appid: a.appid, display_name: name });
        }
    };
    // 1. Steam built-in "Installed Locally" collection
    const localGames = store?.localGamesCollection?.allApps ??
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
    // 3. appStore.m_mapApps fallback (often reflects newly downloaded games earlier)
    const mapApps = appStore?.m_mapApps;
    if (mapApps && typeof mapApps.forEach === "function") {
        mapApps.forEach((a) => {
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
    return Array.from(appMap.values()).sort((a, b) => a.display_name.localeCompare(b.display_name));
}
function mergeWithBackendApps(storeApps, backendApps) {
    const appStore = window.appStore;
    const appMap = new Map();
    for (const a of storeApps) {
        appMap.set(a.appid, a);
    }
    for (const b of backendApps) {
        if (!b || typeof b.appid !== "number" || appMap.has(b.appid))
            continue;
        const overview = appStore?.GetAppOverviewByAppID?.(b.appid);
        if (overview && overview.app_type != null && !isSupportedGameType(overview.app_type)) {
            continue;
        }
        appMap.set(b.appid, {
            appid: b.appid,
            display_name: overview?.display_name || b.display_name || `App ${b.appid}`,
        });
    }
    return Array.from(appMap.values()).sort((a, b) => a.display_name.localeCompare(b.display_name));
}
function getAppDisplayName(appid) {
    const appStore = window.appStore;
    const overview = appStore?.GetAppOverviewByAppID?.(appid);
    if (overview?.display_name)
        return overview.display_name;
    return `App ${appid}`;
}
function fetchCurrentLaunchOptions(appid) {
    return new Promise((resolve) => {
        const SteamClient = window.SteamClient;
        if (!SteamClient?.Apps?.RegisterForAppDetails) {
            resolve("");
            return;
        }
        let resolved = false;
        let timer = null;
        let handle = null;
        handle = SteamClient.Apps.RegisterForAppDetails(appid, (details) => {
            if (!resolved) {
                resolved = true;
                if (timer !== null)
                    clearTimeout(timer);
                handle?.unregister?.();
                resolve(details?.strLaunchOptions ?? "");
            }
        });
        if (resolved) {
            handle?.unregister?.();
            return;
        }
        timer = setTimeout(() => {
            if (!resolved) {
                resolved = true;
                handle?.unregister?.();
                resolve("");
            }
        }, 1000);
    });
}
function normalizeShaderModel(raw) {
    const key = (raw ?? "").trim().toLowerCase();
    if (key === "4x16-nvl" || key === "4x16" || key === "cunny-4x16-nvl")
        return "4x16-NVL";
    if (key === "8x32-nvl" || key === "8x32" || key === "cunny-8x32-nvl")
        return "8x32-NVL";
    if (key === "fast-nvl" || key === "fast" || key === "cunny-fast-nvl")
        return "Fast-NVL";
    return DEFAULT_SHADER_MODEL;
}
function normalizeNestedRes(raw) {
    const key = (raw ?? "").trim().toLowerCase();
    if (key === "1440p" || key === "2560x1440")
        return "1440P";
    if (key === "1080p" || key === "1920x1080")
        return "1080P";
    return "720P";
}
function parseCunnyOptions(cmd, fallbackDefaults) {
    if (!cmd.includes("cunny-run"))
        return null;
    const nestedMatch = cmd.match(/\bCUNNY_AUTO_NESTED=["']?([^\s"']+)["']?/i);
    const langMatch = cmd.match(/\bLANG=["']?([^\s"']+)["']?/);
    const fpsMatch = cmd.match(/\bCUNNY_FPS=(\d+)\b/);
    const parsedNestedRes = nestedMatch
        ? normalizeNestedRes(nestedMatch[1])
        : /\bcunny-run["']?\s+2560\s+1440\b/.test(cmd)
            ? "1440P"
            : /\bcunny-run["']?\s+1920\s+1080\b/.test(cmd)
                ? "1080P"
                : "720P";
    const parsedFps = fpsMatch
        ? Number(fpsMatch[1]) > 0
            ? String(Number(fpsMatch[1]))
            : ""
        : fallbackDefaults.fpsLimit || "60";
    return {
        nestedRes: parsedNestedRes,
        lang: langMatch ? langMatch[1] : "",
        fpsLimit: parsedFps,
        useWineD3D: /\bPROTON_USE_WINED3D=1\b/.test(cmd),
    };
}
function formatExecutablePath(path) {
    const trimmed = path.trim();
    if (!trimmed)
        return "";
    if (/\s/.test(trimmed)) {
        return `"${trimmed.replace(/"/g, '\\"')}"`;
    }
    return trimmed;
}
function buildLaunchCommand(opts, cunnyPath) {
    const execPath = formatExecutablePath(cunnyPath);
    if (!execPath)
        return "";
    const parts = [];
    if (opts.lang) {
        parts.push("LANG=" + opts.lang);
        if (opts.lang === "ja_JP.UTF-8") {
            parts.push("TZ=Asia/Tokyo");
        }
    }
    if (opts.fpsLimit && Number(opts.fpsLimit) > 0) {
        parts.push("CUNNY_FPS=" + opts.fpsLimit);
    }
    else {
        parts.push("CUNNY_FPS=0");
    }
    if (opts.nestedRes === "1080P") {
        parts.push("CUNNY_AUTO_NESTED=1920x1080");
    }
    else if (opts.nestedRes === "1440P") {
        parts.push("CUNNY_AUTO_NESTED=2560x1440");
    }
    if (opts.useWineD3D)
        parts.push("PROTON_USE_WINED3D=1");
    parts.push(`${execPath} %command%`);
    return parts.join(" ");
}
// Patch Steam LibraryContextMenu to add a shortcut directly in the game menu
function patchLibraryContextMenu(onSelectApp) {
    let patch = null;
    try {
        let targetModule = null;
        let targetKey = null;
        DFL.findModuleChild((m) => {
            if (typeof m !== "object" || !m)
                return undefined;
            for (const prop in m) {
                if (m[prop]?.toString && m[prop].toString().includes("().LibraryContextMenu")) {
                    for (const key in m) {
                        const val = m[key];
                        if (val?.toString &&
                            val.toString().includes("createElement") &&
                            val.toString().includes("navigator:")) {
                            targetModule = m;
                            targetKey = key;
                            return val;
                        }
                    }
                }
            }
            return undefined;
        });
        if (!targetModule || !targetKey)
            return () => { };
        const target = targetModule[targetKey];
        const injectMenuItem = (args, ret) => {
            const appid = args?.[0]?.overview?.appid ??
                args?.[0]?.app?.appid ??
                args?.[0]?.appid;
            if (!appid || !ret)
                return ret;
            const container = DFL.findInReactTree(ret, (x) => Array.isArray(x?.props?.children) &&
                x.props.children.some((c) => c?.props?.onSelected));
            if (!container)
                return ret;
            const children = container.props.children;
            if (children.some((c) => c?.key === "galgame-cunny-item")) {
                return ret;
            }
            const item = (SP_JSX.jsx(DFL.MenuItem, { onSelected: () => onSelectApp(appid), children: PLUGIN_NAME }, "galgame-cunny-item"));
            const insertIdx = Math.max(0, children.length - 1);
            children.splice(insertIdx, 0, item);
            return ret;
        };
        if (target.prototype?.render) {
            patch = DFL.afterPatch(target.prototype, "render", injectMenuItem);
        }
        else {
            patch = DFL.afterPatch(targetModule, targetKey, injectMenuItem);
        }
    }
    catch (e) {
        console.error(`[${PLUGIN_NAME}] Context menu patch failed:`, e);
    }
    return () => {
        try {
            patch?.unpatch?.();
        }
        catch { }
    };
}

// Module-level cache to avoid UI reset flicker when reopening QAM
let cachedSettings = {
    ...FALLBACK_SETTINGS,
    nonGameAppIds: [...FALLBACK_SETTINGS.nonGameAppIds],
    defaults: { ...FALLBACK_SETTINGS.defaults },
};
const NON_GAME_FOOTER_KEY = "__non_game_apps_menu__";
let routeTargetAppId = null;
let cachedCunnyInstalled = true;
let cachedCunnyPath = "";
let cachedUpdateInfo = null;
let lastAutoCheckAt = 0;
let lastAutoNotifiedVersion = "";
function formatVersion(raw) {
    return (raw ?? "").trim().replace(/^v/i, "");
}
function formatUpdateBanner(info, t) {
    return `${t.updateAvailable}: ${formatVersion(info.latestVersion)}`;
}
function Content({ lockedAppId }) {
    const [uiLang, setUiLang] = SP_REACT.useState(detectInitialLang);
    const [activePicker, setActivePicker] = SP_REACT.useState(null);
    const [pickerInitialFocusKey, setPickerInitialFocusKey] = SP_REACT.useState(null);
    const lastPickerRef = SP_REACT.useRef(null);
    const pickerRefs = SP_REACT.useRef({});
    SP_REACT.useEffect(() => {
        if (activePicker !== null) {
            setConfirmRestoreAll(false);
            lastPickerRef.current = activePicker;
            return;
        }
        if (lastPickerRef.current) {
            const target = lastPickerRef.current === "nonGame" ? "game" : lastPickerRef.current;
            lastPickerRef.current = null;
            const timer = setTimeout(() => {
                const box = pickerRefs.current[target];
                if (!box)
                    return;
                const btn = box.querySelector('button, [tabindex]:not([tabindex="-1"])');
                if (btn) {
                    btn.focus();
                    btn.scrollIntoView({ block: "nearest" });
                }
            }, 40);
            return () => clearTimeout(timer);
        }
        return;
    }, [activePicker]);
    const [settingsLoaded, setSettingsLoaded] = SP_REACT.useState(false);
    const [installedApps, setInstalledApps] = SP_REACT.useState([]);
    const [nonGameAppIds, setNonGameAppIds] = SP_REACT.useState(cachedSettings.nonGameAppIds);
    const [selectedAppId, setSelectedAppId] = SP_REACT.useState(lockedAppId ?? cachedSettings.selectedAppId);
    SP_REACT.useEffect(() => {
        if (lockedAppId != null) {
            setSelectedAppId(lockedAppId);
        }
    }, [lockedAppId]);
    const [currentCmd, setCurrentCmd] = SP_REACT.useState("");
    const [launchOptsReady, setLaunchOptsReady] = SP_REACT.useState(false);
    const [shaderModel, setShaderModel] = SP_REACT.useState(cachedSettings.defaults.model);
    const [nestedRes, setNestedRes] = SP_REACT.useState(cachedSettings.defaults.nestedRes);
    const [lang, setLang] = SP_REACT.useState(cachedSettings.defaults.lang);
    const [fpsLimit, setFpsLimit] = SP_REACT.useState(cachedSettings.defaults.fpsLimit);
    const [useWineD3D, setUseWineD3D] = SP_REACT.useState(cachedSettings.defaults.useWineD3D);
    const [engineInfo, setEngineInfo] = SP_REACT.useState(null);
    const [cunnyInstalled, setCunnyInstalled] = SP_REACT.useState(cachedCunnyInstalled);
    const [cunnyPath, setCunnyPath] = SP_REACT.useState(cachedCunnyPath);
    const [confirmRestoreAll, setConfirmRestoreAll] = SP_REACT.useState(false);
    const [restoringAll, setRestoringAll] = SP_REACT.useState(false);
    const [checkingUpdate, setCheckingUpdate] = SP_REACT.useState(false);
    const [updatingPlugin, setUpdatingPlugin] = SP_REACT.useState(false);
    const [updateInfo, setUpdateInfo] = SP_REACT.useState(cachedUpdateInfo);
    const t = TRANSLATIONS[uiLang];
    const tRef = SP_REACT.useRef(t);
    tRef.current = t;
    const [updateMsg, setUpdateMsg] = SP_REACT.useState(() => cachedUpdateInfo?.hasUpdate ? formatUpdateBanner(cachedUpdateInfo, t) : "");
    const defaultsRef = SP_REACT.useRef(cachedSettings.defaults);
    const nonGameAppIdsRef = SP_REACT.useRef(nonGameAppIds);
    nonGameAppIdsRef.current = nonGameAppIds;
    const selectedAppIdRef = SP_REACT.useRef(selectedAppId);
    selectedAppIdRef.current = selectedAppId;
    const refreshCunnyEnv = SP_REACT.useCallback(() => {
        checkCunnyEnv()
            .then((res) => {
            const path = res?.cunny_path || "";
            const ready = Boolean(res?.cunny_run && res?.gamescope_bin && path);
            cachedCunnyPath = path;
            cachedCunnyInstalled = ready;
            setCunnyPath(path);
            setCunnyInstalled(ready);
        })
            .catch(() => {
            cachedCunnyInstalled = false;
            setCunnyInstalled(false);
        });
    }, []);
    // Load runtime environment and persisted settings on mount
    SP_REACT.useEffect(() => {
        let cancelled = false;
        refreshCunnyEnv();
        loadSettings()
            .then((saved) => {
            if (cancelled || !saved)
                return;
            const savedAppId = typeof saved.selectedAppId === "number" ? saved.selectedAppId : null;
            const savedNonGameIds = Array.isArray(saved.nonGameAppIds)
                ? Array.from(new Set(saved.nonGameAppIds.filter((id) => typeof id === "number" && Number.isFinite(id))))
                : [];
            const merged = {
                selectedAppId: savedAppId,
                nonGameAppIds: savedNonGameIds,
                defaults: {
                    ...FALLBACK_SETTINGS.defaults,
                    ...(saved.defaults || {}),
                    model: normalizeShaderModel(saved.defaults?.model),
                    nestedRes: normalizeNestedRes(saved.defaults?.nestedRes),
                },
            };
            cachedSettings = merged;
            defaultsRef.current = merged.defaults;
            nonGameAppIdsRef.current = savedNonGameIds;
            setNonGameAppIds(savedNonGameIds);
            setShaderModel(merged.defaults.model);
            setNestedRes(merged.defaults.nestedRes);
            setLang(merged.defaults.lang);
            setFpsLimit(merged.defaults.fpsLimit);
            setUseWineD3D(merged.defaults.useWineD3D);
            if (lockedAppId == null) {
                setSelectedAppId(merged.selectedAppId);
            }
        })
            .catch(() => { })
            .finally(() => {
            if (!cancelled)
                setSettingsLoaded(true);
        });
        return () => {
            cancelled = true;
        };
    }, [lockedAppId, refreshCunnyEnv]);
    // Silently check for updates when opening plugin UI (with cooldown)
    SP_REACT.useEffect(() => {
        if (Date.now() - lastAutoCheckAt < AUTO_CHECK_COOLDOWN_MS)
            return;
        let cancelled = false;
        lastAutoCheckAt = Date.now();
        checkPluginUpdate()
            .then((res) => {
            if (cancelled)
                return;
            if (res?.ok && res.hasUpdate) {
                cachedUpdateInfo = res;
                setUpdateInfo(res);
                const curT = tRef.current;
                const msg = formatUpdateBanner(res, curT);
                setUpdateMsg(msg);
                if (lastAutoNotifiedVersion !== res.latestVersion) {
                    lastAutoNotifiedVersion = res.latestVersion;
                    notify({ title: curT.pluginUpdateTitle, body: msg });
                }
            }
            else if (res?.ok && !res.hasUpdate) {
                cachedUpdateInfo = null;
                setUpdateInfo(null);
            }
        })
            .catch(() => { });
        return () => {
            cancelled = true;
        };
    }, []);
    // Sync Steam UI language
    SP_REACT.useEffect(() => {
        const SteamClient = window.SteamClient;
        if (SteamClient?.Settings?.GetCurrentLanguage) {
            SteamClient.Settings.GetCurrentLanguage()
                .then((l) => {
                if (l)
                    setUiLang(normalizeSteamLang(l));
            })
                .catch(() => { });
        }
    }, []);
    const persistSettings = SP_REACT.useCallback((nextSelectedAppId, nextNonGameAppIds) => {
        if (lockedAppId != null)
            return;
        const next = {
            selectedAppId: nextSelectedAppId,
            nonGameAppIds: [...nextNonGameAppIds],
            defaults: { ...defaultsRef.current },
        };
        cachedSettings = next;
        saveSettings(next).catch(() => { });
    }, [lockedAppId]);
    const persistDefaultPref = SP_REACT.useCallback((key, value) => {
        const nextDefaults = { ...defaultsRef.current, [key]: value };
        defaultsRef.current = nextDefaults;
        const next = {
            selectedAppId: lockedAppId != null ? cachedSettings.selectedAppId : selectedAppIdRef.current,
            nonGameAppIds: [...nonGameAppIdsRef.current],
            defaults: nextDefaults,
        };
        cachedSettings = next;
        saveSettings(next).catch(() => { });
    }, [lockedAppId]);
    const persistSelectedApp = SP_REACT.useCallback((appid) => {
        persistSettings(appid, nonGameAppIdsRef.current);
    }, [persistSettings]);
    const moveAppToNonGame = SP_REACT.useCallback((app) => {
        if (nonGameAppIdsRef.current.includes(app.appid))
            return;
        const nextNonGames = [...nonGameAppIdsRef.current, app.appid];
        nonGameAppIdsRef.current = nextNonGames;
        setNonGameAppIds(nextNonGames);
        let nextSelected = selectedAppIdRef.current;
        if (lockedAppId == null && nextSelected === app.appid) {
            const nextSet = new Set(nextNonGames);
            const fallbackGame = installedApps.find((a) => !nextSet.has(a.appid));
            if (fallbackGame) {
                nextSelected = fallbackGame.appid;
                setSelectedAppId(nextSelected);
            }
        }
        persistSettings(nextSelected, nextNonGames);
        notify({ title: tRef.current.movedToNonGame, body: app.display_name });
    }, [installedApps, lockedAppId, persistSettings]);
    const moveAppToGames = SP_REACT.useCallback((app) => {
        if (!nonGameAppIdsRef.current.includes(app.appid))
            return;
        const nextNonGames = nonGameAppIdsRef.current.filter((id) => id !== app.appid);
        nonGameAppIdsRef.current = nextNonGames;
        setNonGameAppIds(nextNonGames);
        persistSettings(selectedAppIdRef.current, nextNonGames);
        notify({ title: tRef.current.movedToGames, body: app.display_name });
    }, [persistSettings]);
    const refreshInstalledApps = SP_REACT.useCallback(async () => {
        if (lockedAppId != null)
            return;
        const pickDefaultApp = (list) => {
            const nonGameSetNow = new Set(nonGameAppIdsRef.current);
            const firstGame = list.find((a) => !nonGameSetNow.has(a.appid));
            return (firstGame ?? list[0])?.appid ?? null;
        };
        const storeApps = loadInstalledAppsFromStore();
        if (storeApps.length > 0) {
            setInstalledApps(storeApps);
            setSelectedAppId((prev) => {
                const preferred = prev ?? cachedSettings.selectedAppId;
                if (preferred != null && storeApps.some((a) => a.appid === preferred)) {
                    return preferred;
                }
                if (preferred != null)
                    return preferred;
                return pickDefaultApp(storeApps);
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
                return pickDefaultApp(merged);
            });
        }
        catch {
            if (storeApps.length === 0) {
                setInstalledApps([]);
            }
            else {
                setSelectedAppId((prev) => {
                    const preferred = prev ?? cachedSettings.selectedAppId;
                    if (preferred != null && storeApps.some((a) => a.appid === preferred)) {
                        return preferred;
                    }
                    return pickDefaultApp(storeApps);
                });
            }
        }
    }, [lockedAppId]);
    // Load all installed games for QAM mode and listen for Steam library updates
    SP_REACT.useEffect(() => {
        if (lockedAppId != null || !settingsLoaded)
            return;
        refreshInstalledApps();
        const SteamClient = window.SteamClient;
        let timer = null;
        let handle = null;
        try {
            if (SteamClient?.Apps?.RegisterForAppOverviewChanges) {
                handle = SteamClient.Apps.RegisterForAppOverviewChanges(() => {
                    if (timer !== null)
                        clearTimeout(timer);
                    timer = setTimeout(() => {
                        refreshInstalledApps();
                    }, 500);
                });
            }
        }
        catch { }
        return () => {
            if (timer !== null)
                clearTimeout(timer);
            try {
                handle?.unregister?.();
            }
            catch { }
        };
    }, [lockedAppId, settingsLoaded, refreshInstalledApps]);
    // Coordinated game-switch sync: load existing launch options & detect engine without races
    SP_REACT.useEffect(() => {
        if (!settingsLoaded || selectedAppId == null) {
            setEngineInfo(null);
            setCurrentCmd("");
            setLaunchOptsReady(false);
            return;
        }
        let cancelled = false;
        let launchOptsLoaded = false;
        let hasExistingCunny = false;
        let pendingRecommendWineD3D = false;
        setEngineInfo(null);
        setCurrentCmd("");
        setLaunchOptsReady(false);
        fetchCurrentLaunchOptions(selectedAppId)
            .then((cmd) => {
            if (cancelled)
                return;
            launchOptsLoaded = true;
            setCurrentCmd(cmd);
            setLaunchOptsReady(true);
            const parsed = parseCunnyOptions(cmd, defaultsRef.current);
            if (parsed) {
                hasExistingCunny = true;
                setNestedRes(parsed.nestedRes);
                setLang(parsed.lang);
                setFpsLimit(parsed.fpsLimit);
                setUseWineD3D(parsed.useWineD3D);
            }
            else {
                hasExistingCunny = false;
                const d = defaultsRef.current;
                setNestedRes(d.nestedRes);
                setLang(d.lang);
                setFpsLimit(d.fpsLimit);
                setUseWineD3D(pendingRecommendWineD3D ? true : d.useWineD3D);
            }
        })
            .catch(() => {
            if (!cancelled) {
                launchOptsLoaded = true;
                setLaunchOptsReady(true);
            }
        });
        detectGameEngine(String(selectedAppId))
            .then((res) => {
            if (cancelled)
                return;
            setEngineInfo(res);
            if (res?.found && res.recommendWineD3D) {
                if (launchOptsLoaded) {
                    if (!hasExistingCunny)
                        setUseWineD3D(true);
                }
                else {
                    pendingRecommendWineD3D = true;
                }
            }
        })
            .catch(() => {
            if (!cancelled)
                setEngineInfo(null);
        });
        return () => {
            cancelled = true;
        };
    }, [selectedAppId, settingsLoaded]);
    const handleCheckUpdate = async () => {
        if (checkingUpdate || updatingPlugin)
            return;
        setCheckingUpdate(true);
        setUpdateMsg("");
        try {
            const res = await checkPluginUpdate();
            if (res?.ok) {
                lastAutoCheckAt = Date.now();
                cachedUpdateInfo = res.hasUpdate ? res : null;
                setUpdateInfo(res);
                if (res.hasUpdate) {
                    const msg = formatUpdateBanner(res, t);
                    setUpdateMsg(msg);
                    notify({ title: t.pluginUpdateTitle, body: msg });
                }
                else {
                    const msg = `${t.upToDate} (${formatVersion(res.currentVersion)})`;
                    setUpdateMsg(msg);
                    notify({ title: t.pluginUpdateTitle, body: msg });
                }
            }
            else {
                const errMsg = `${t.updateFailed}: ${res?.error || "Unknown error"}`;
                setUpdateMsg(errMsg);
                notify({ title: t.updateFailed, body: res?.error || "" });
            }
        }
        catch (e) {
            const errMsg = `${t.updateFailed}: ${String(e)}`;
            setUpdateMsg(errMsg);
            notify({ title: t.updateFailed, body: String(e) });
        }
        finally {
            setCheckingUpdate(false);
        }
    };
    const handleUpdatePlugin = async () => {
        if (updatingPlugin || !updateInfo?.hasUpdate)
            return;
        if (!updateInfo.downloadUrl) {
            setUpdateMsg(t.updateNoAsset);
            notify({ title: t.updateFailed, body: t.updateNoAsset });
            return;
        }
        setUpdatingPlugin(true);
        setUpdateMsg(t.updatingPlugin);
        try {
            const res = await updatePlugin(updateInfo.downloadUrl);
            if (res?.ok) {
                const rel = await reloadPlugin().catch(() => ({
                    ok: false,
                    restarting: false,
                    error: "",
                }));
                const msg = rel?.restarting ? t.updateSuccessReload : t.updateSuccessManual;
                setUpdateMsg(msg);
                cachedUpdateInfo = null;
                setUpdateInfo(null);
                notify({ title: t.pluginUpdateTitle, body: msg });
            }
            else {
                const errMsg = `${t.updateFailed}: ${res?.error || "Unknown error"}`;
                setUpdateMsg(errMsg);
                notify({ title: t.updateFailed, body: res?.error || "" });
            }
        }
        catch (e) {
            const errMsg = `${t.updateFailed}: ${String(e)}`;
            setUpdateMsg(errMsg);
            notify({ title: t.updateFailed, body: String(e) });
        }
        finally {
            setUpdatingPlugin(false);
        }
    };
    const langOptions = SP_REACT.useMemo(() => [
        { data: "", label: t.langDefault },
        ...LOCALE_VALUES.map((code) => ({ data: code, label: code })),
    ], [t]);
    const fpsOptions = SP_REACT.useMemo(() => FPS_LIMIT_VALUES.map((val) => ({
        data: val,
        label: val ? `${val}${t.fpsUnit}` : t.fpsUnlimited,
    })), [t]);
    const generatedCmd = SP_REACT.useMemo(() => {
        if (!cunnyPath)
            return "";
        return buildLaunchCommand({
            nestedRes,
            lang,
            fpsLimit,
            useWineD3D,
        }, cunnyPath);
    }, [cunnyPath, shaderModel, nestedRes, lang, fpsLimit, useWineD3D]);
    const handleApply = async () => {
        if (selectedAppId == null)
            return;
        setConfirmRestoreAll(false);
        if (!generatedCmd) {
            notify({ title: t.toastFailed, body: t.envWarningBody });
            return;
        }
        const SteamClient = window.SteamClient;
        if (!SteamClient?.Apps?.SetAppLaunchOptions) {
            notify({ title: t.toastFailed, body: t.toastNoApi });
            return;
        }
        persistSelectedApp(selectedAppId);
        const originalCmd = launchOptsReady
            ? currentCmd
            : await fetchCurrentLaunchOptions(selectedAppId);
        await saveBackup(String(selectedAppId), originalCmd);
        SteamClient.Apps.SetAppLaunchOptions(selectedAppId, generatedCmd);
        setCurrentCmd(generatedCmd);
        setLaunchOptsReady(true);
        notify({ title: t.toastApplied, body: generatedCmd });
    };
    const handleRestore = async () => {
        if (selectedAppId == null)
            return;
        setConfirmRestoreAll(false);
        const SteamClient = window.SteamClient;
        if (!SteamClient?.Apps?.SetAppLaunchOptions) {
            notify({ title: t.toastFailed, body: t.toastNoApi });
            return;
        }
        persistSelectedApp(selectedAppId);
        const backup = await getBackup(String(selectedAppId));
        SteamClient.Apps.SetAppLaunchOptions(selectedAppId, backup);
        await clearBackup(String(selectedAppId));
        setCurrentCmd(backup);
        const d = defaultsRef.current;
        setNestedRes(d.nestedRes);
        setLang(d.lang);
        setFpsLimit(d.fpsLimit);
        setUseWineD3D(engineInfo?.found && engineInfo.recommendWineD3D ? true : d.useWineD3D);
        notify({
            title: t.toastRestored,
            body: backup ? backup : t.toastCleared,
        });
    };
    const handleRestoreAll = async () => {
        if (restoringAll)
            return;
        if (!confirmRestoreAll) {
            setConfirmRestoreAll(true);
            return;
        }
        const SteamClient = window.SteamClient;
        if (!SteamClient?.Apps?.SetAppLaunchOptions) {
            setConfirmRestoreAll(false);
            notify({ title: t.toastFailed, body: t.toastNoApi });
            return;
        }
        setRestoringAll(true);
        setConfirmRestoreAll(false);
        try {
            const backups = (await getAllBackups().catch(() => ({}))) || {};
            const candidateSet = new Set();
            for (const a of installedApps)
                candidateSet.add(a.appid);
            for (const a of loadInstalledAppsFromStore())
                candidateSet.add(a.appid);
            const backendApps = await getInstalledGames().catch(() => []);
            if (Array.isArray(backendApps)) {
                for (const a of backendApps) {
                    if (typeof a?.appid === "number")
                        candidateSet.add(a.appid);
                }
            }
            for (const key of Object.keys(backups)) {
                const n = Number(key);
                if (Number.isFinite(n))
                    candidateSet.add(n);
            }
            if (selectedAppId != null)
                candidateSet.add(selectedAppId);
            const candidates = Array.from(candidateSet);
            const batchSize = 12;
            let restoredCount = 0;
            const clearedBackupIds = [];
            for (let i = 0; i < candidates.length; i += batchSize) {
                const batch = candidates.slice(i, i + batchSize);
                const results = await Promise.all(batch.map(async (appid) => ({
                    appid,
                    cmd: await fetchCurrentLaunchOptions(appid),
                })));
                for (const { appid, cmd } of results) {
                    const key = String(appid);
                    const hasBackup = Object.prototype.hasOwnProperty.call(backups, key);
                    if (cmd.includes("cunny-run")) {
                        const original = hasBackup && typeof backups[key] === "string" && !backups[key].includes("cunny-run")
                            ? backups[key]
                            : "";
                        SteamClient.Apps.SetAppLaunchOptions(appid, original);
                        restoredCount += 1;
                        clearedBackupIds.push(key);
                        if (appid === selectedAppId) {
                            setCurrentCmd(original);
                            const d = defaultsRef.current;
                            setNestedRes(d.nestedRes);
                            setLang(d.lang);
                            setFpsLimit(d.fpsLimit);
                            setUseWineD3D(engineInfo?.found && engineInfo.recommendWineD3D ? true : d.useWineD3D);
                        }
                    }
                    else if (hasBackup) {
                        clearedBackupIds.push(key);
                    }
                }
            }
            if (clearedBackupIds.length > 0) {
                await clearBackups(clearedBackupIds).catch(() => false);
            }
            if (restoredCount > 0) {
                notify({
                    title: t.toastRestoreAllDone,
                    body: t.toastRestoreAllCount.replace("{count}", String(restoredCount)),
                });
            }
            else {
                notify({
                    title: t.toastRestoreAllDone,
                    body: t.toastRestoreAllNone,
                });
            }
        }
        catch (e) {
            notify({ title: t.toastFailed, body: String(e) });
        }
        finally {
            setRestoringAll(false);
        }
    };
    const nonGameSet = SP_REACT.useMemo(() => new Set(nonGameAppIds), [nonGameAppIds]);
    const gameApps = SP_REACT.useMemo(() => installedApps.filter((a) => !nonGameSet.has(a.appid)), [installedApps, nonGameSet]);
    const nonGameApps = SP_REACT.useMemo(() => installedApps.filter((a) => nonGameSet.has(a.appid)), [installedApps, nonGameSet]);
    const gameOptions = installedApps.length > 0
        ? installedApps.map((a) => ({ data: a.appid, label: a.display_name }))
        : [{ data: -1, label: t.noGames }];
    const detectedSummary = SP_REACT.useMemo(() => {
        if (!engineInfo?.found)
            return "";
        const parts = [];
        if (engineInfo.engine)
            parts.push(engineInfo.engine);
        if (engineInfo.dx)
            parts.push(engineInfo.dx);
        const detail = parts.join(" / ");
        const rec = engineInfo.recommendWineD3D ? t.detectRecOn : t.detectRecOff;
        return `${t.detectPrefix}: ${detail} - ${rec}`;
    }, [engineInfo, t]);
    const handlePickerBack = SP_REACT.useCallback(() => {
        if (activePicker === "nonGame") {
            setPickerInitialFocusKey(NON_GAME_FOOTER_KEY);
            setActivePicker("game");
        }
        else {
            setPickerInitialFocusKey(null);
            setActivePicker(null);
        }
    }, [activePicker]);
    // Build in-panel sub-page picker props when active
    let pickerProps = null;
    if (activePicker === "model") {
        pickerProps = {
            title: t.shaderModel,
            centerLabels: true,
            items: SHADER_MODELS.map((opt) => ({
                key: opt.data,
                label: opt.label,
                selected: opt.data === shaderModel,
                onPick: () => {
                    setShaderModel(opt.data);
                    persistDefaultPref("model", opt.data);
                    setActivePicker(null);
                },
            })),
        };
    }
    else if (activePicker === "game") {
        pickerProps = {
            title: t.game,
            emptyText: installedApps.length > 0 ? t.allMovedToNonGame : t.noGames,
            items: gameApps.map((app) => ({
                key: String(app.appid),
                label: app.display_name,
                selected: app.appid === selectedAppId,
                onPick: () => {
                    setSelectedAppId(app.appid);
                    persistSelectedApp(app.appid);
                    setPickerInitialFocusKey(null);
                    setActivePicker(null);
                },
                onSecondaryAction: () => moveAppToNonGame(app),
                secondaryActionDescription: t.moveToNonGame,
            })),
            footerLink: {
                key: NON_GAME_FOOTER_KEY,
                label: t.nonGameApps,
                count: nonGameApps.length,
                hasSelected: selectedAppId != null && nonGameSet.has(selectedAppId),
                onOpen: () => {
                    refreshInstalledApps();
                    setPickerInitialFocusKey(nonGameApps[0] ? String(nonGameApps[0].appid) : null);
                    setActivePicker("nonGame");
                },
            },
        };
    }
    else if (activePicker === "nonGame") {
        pickerProps = {
            title: t.nonGameApps,
            emptyText: t.noNonGameApps,
            items: nonGameApps.map((app) => ({
                key: String(app.appid),
                label: app.display_name,
                selected: app.appid === selectedAppId,
                onPick: () => {
                    setSelectedAppId(app.appid);
                    persistSelectedApp(app.appid);
                    setPickerInitialFocusKey(null);
                    setActivePicker(null);
                },
                onSecondaryAction: () => moveAppToGames(app),
                secondaryActionDescription: t.moveToGames,
            })),
        };
    }
    else if (activePicker === "nestedRes") {
        pickerProps = {
            title: t.nestedRes,
            centerLabels: true,
            footerNotes: [t.nestedResNote],
            items: NESTED_RES_OPTIONS.map((opt) => ({
                key: opt.data,
                label: opt.label,
                selected: opt.data === nestedRes,
                onPick: () => {
                    setNestedRes(opt.data);
                    setActivePicker(null);
                },
            })),
        };
    }
    else if (activePicker === "lang") {
        pickerProps = {
            title: t.locale,
            centerLabels: true,
            items: langOptions.map((opt) => ({
                key: opt.data || "__default__",
                label: opt.label,
                selected: opt.data === lang,
                onPick: () => {
                    setLang(opt.data);
                    setActivePicker(null);
                },
            })),
        };
    }
    else if (activePicker === "fps") {
        pickerProps = {
            title: t.fpsLimit,
            centerLabels: true,
            items: fpsOptions.map((opt) => ({
                key: opt.data || "__unlimited__",
                label: opt.label,
                selected: opt.data === fpsLimit,
                onPick: () => {
                    setFpsLimit(opt.data);
                    setActivePicker(null);
                },
            })),
        };
    }
    return (SP_JSX.jsxs(DFL.Focusable, { className: "cunny-all-bold", onCancelButton: activePicker !== null
            ? (e) => {
                e?.preventDefault?.();
                e?.stopPropagation?.();
                handlePickerBack();
            }
            : undefined, onCancelActionDescription: activePicker !== null ? t.back : undefined, children: [SP_JSX.jsx("style", { children: PLUGIN_STYLES }), pickerProps ? (SP_JSX.jsx("div", { children: SP_JSX.jsx(PickerView, { title: pickerProps.title, items: pickerProps.items, emptyText: pickerProps.emptyText, footerLink: pickerProps.footerLink, footerNotes: pickerProps.footerNotes, centerLabels: pickerProps.centerLabels, initialFocusKey: pickerInitialFocusKey, onInitialFocusConsumed: () => setPickerInitialFocusKey(null) }) }, `cunny-picker-${activePicker}`)) : (SP_JSX.jsxs("div", { children: [!cunnyInstalled && (SP_JSX.jsx(DFL.PanelSection, { title: t.envWarningTitle, children: SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx("div", { style: { fontSize: "12px", lineHeight: 1.35, padding: "10px 0", color: "#ff6b6b" }, children: t.envWarningBody }) }) })), lockedAppId != null ? (SP_JSX.jsxs(DFL.PanelSection, { title: t.game, children: [SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx("div", { style: { fontSize: "16px", fontWeight: 700 }, children: getAppDisplayName(lockedAppId) }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(DFL.ButtonItem, { layout: "below", onClick: () => DFL.Navigation.NavigateBack(), children: SP_JSX.jsxs("div", { style: {
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            gap: "8px",
                                        }, children: [SP_JSX.jsx(FaArrowLeft, {}), SP_JSX.jsx("span", { children: t.back })] }) }) })] })) : null, SP_JSX.jsxs(DFL.PanelSection, { children: [SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(PickerField, { label: SP_JSX.jsx("span", { style: { fontWeight: 700 }, children: t.shaderModel }), options: SHADER_MODELS, selectedValue: shaderModel, containerRef: (el) => {
                                        pickerRefs.current.model = el;
                                    }, onOpen: () => setActivePicker("model") }) }), lockedAppId == null && (SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(PickerField, { label: SP_JSX.jsx("span", { style: { fontWeight: 700 }, children: t.game }), options: gameOptions, selectedValue: selectedAppId ?? -1, containerRef: (el) => {
                                        pickerRefs.current.game = el;
                                    }, onOpen: () => {
                                        refreshInstalledApps();
                                        setActivePicker("game");
                                    } }) })), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(PickerField, { label: t.nestedRes, options: NESTED_RES_OPTIONS, selectedValue: nestedRes, containerRef: (el) => {
                                        pickerRefs.current.nestedRes = el;
                                    }, onOpen: () => setActivePicker("nestedRes") }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(PickerField, { label: t.locale, options: langOptions, selectedValue: lang, containerRef: (el) => {
                                        pickerRefs.current.lang = el;
                                    }, onOpen: () => setActivePicker("lang") }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(PickerField, { label: t.fpsLimit, options: fpsOptions, selectedValue: fpsLimit, fallbackLabel: fpsLimit ? `${fpsLimit}${t.fpsUnit}` : t.fpsUnlimited, containerRef: (el) => {
                                        pickerRefs.current.fps = el;
                                    }, onOpen: () => setActivePicker("fps") }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(DFL.ToggleField, { label: "PROTON_USE_WINED3D=1", description: SP_JSX.jsxs("span", { children: [t.wineD3DDesc, detectedSummary && (SP_JSX.jsx("span", { style: { display: "block", marginTop: "6px" }, children: detectedSummary }))] }), checked: useWineD3D, onChange: setUseWineD3D }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsxs("div", { className: "cunny-preview-box", children: [SP_JSX.jsx("div", { style: { fontSize: "16px", lineHeight: 1.15, marginBottom: "8px" }, children: t.previewActions }), SP_JSX.jsx("div", { style: { fontSize: "12px", lineHeight: 1.35, wordBreak: "break-all", opacity: 0.85 }, children: SP_JSX.jsxs("div", { children: [SP_JSX.jsx("span", { children: t.pending }), generatedCmd || t.empty] }) })] }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(DFL.ButtonItem, { layout: "below", disabled: !cunnyInstalled || !cunnyPath || selectedAppId == null, onClick: handleApply, children: t.apply }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(DFL.ButtonItem, { layout: "below", disabled: selectedAppId == null, onClick: handleRestore, children: t.restore }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(DFL.ButtonItem, { layout: "below", disabled: restoringAll, onClick: handleRestoreAll, children: restoringAll
                                        ? t.restoringAll
                                        : confirmRestoreAll
                                            ? t.restoreAllConfirm
                                            : t.restoreAll }) }), SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(DFL.ButtonItem, { label: t.pluginUpdateTitle, layout: "below", disabled: checkingUpdate || updatingPlugin, onClick: handleCheckUpdate, children: checkingUpdate ? t.checkingUpdate : t.checkUpdateBtn }) }), updateInfo?.hasUpdate && (SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx(DFL.ButtonItem, { layout: "below", disabled: updatingPlugin, onClick: handleUpdatePlugin, children: updatingPlugin
                                        ? t.updatingPlugin
                                        : `${t.updateNowBtn} ${formatVersion(updateInfo.latestVersion)}` }) })), updateMsg && (SP_JSX.jsx(DFL.PanelSectionRow, { children: SP_JSX.jsx("div", { style: {
                                        fontSize: "12px",
                                        lineHeight: 1.35,
                                        opacity: 0.85,
                                        padding: "10px 0",
                                        wordBreak: "break-word",
                                    }, children: updateMsg }) }))] })] }, "cunny-main-view"))] }));
}
// Full-screen route view opened from Steam game context menu
function GameConfigPage() {
    return (SP_JSX.jsx("div", { className: "cunny-all-bold", style: {
            marginTop: "40px",
            padding: "16px 28px 64px 28px",
            height: "calc(100vh - 40px)",
            overflowY: "auto",
            boxSizing: "border-box",
        }, children: SP_JSX.jsxs("div", { style: { maxWidth: "560px", margin: "0 auto" }, children: [SP_JSX.jsx("div", { style: { fontSize: "22px", fontWeight: 700, marginBottom: "12px" }, children: PLUGIN_NAME }), SP_JSX.jsx(Content, { lockedAppId: routeTargetAppId ?? undefined })] }) }));
}
var index = definePlugin(() => {
    routerHook.addRoute(ROUTE_PATH, GameConfigPage);
    const unpatchContextMenu = patchLibraryContextMenu((appid) => {
        routeTargetAppId = appid;
        DFL.Navigation.Navigate(ROUTE_PATH);
    });
    return {
        name: PLUGIN_NAME,
        titleView: (SP_JSX.jsx("div", { className: DFL.staticClasses.Title + " cunny-all-bold", style: { fontWeight: 700 }, children: PLUGIN_NAME })),
        content: SP_JSX.jsx(Content, {}),
        icon: SP_JSX.jsx(FaTv, {}),
        onDismount() {
            unpatchContextMenu();
            routerHook.removeRoute(ROUTE_PATH);
        },
    };
});

export { index as default };
