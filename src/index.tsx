import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ButtonItem,
  Focusable,
  Navigation,
  PanelSection,
  PanelSectionRow,
  TextField,
  ToggleField,
  staticClasses,
} from "@decky/ui";
import { definePlugin, routerHook } from "@decky/api";
import { FaArrowLeft, FaTv } from "react-icons/fa";
import {
  checkCunnyEnv,
  checkPluginUpdate,
  clearBackup,
  clearBackups,
  detectGameEngine,
  getAllBackups,
  getBackup,
  getInstalledGames,
  getPluginVersion,
  loadSettings,
  notify,
  reloadPlugin,
  saveBackup,
  saveSettings,
  updatePlugin,
} from "./api";
import { PickerField } from "./components/PickerField";
import { PickerView } from "./components/PickerView";
import type { PickerViewFooterLink, PickerViewItem } from "./components/PickerView";
import {
  AUTO_CHECK_COOLDOWN_MS,
  CUSTOM_RES_VALUE,
  FALLBACK_SETTINGS,
  FPS_LIMIT_VALUES,
  LOCALE_VALUES,
  PLUGIN_NAME,
  PLUGIN_STYLES,
  PRESET_RESOLUTIONS,
  PRESET_RES_VALUES,
  ROUTE_PATH,
  SHADER_MODELS,
} from "./constants";
import { TRANSLATIONS, detectInitialLang, normalizeSteamLang } from "./i18n";
import type { TranslationDict } from "./i18n";
import {
  buildLaunchCommand,
  fetchCurrentLaunchOptions,
  getAppDisplayName,
  isValidResolution,
  loadInstalledAppsFromStore,
  mergeWithBackendApps,
  normalizeShaderModel,
  parseCunnyOptions,
  patchLibraryContextMenu,
} from "./steam";
import type {
  ActivePicker,
  DefaultPrefs,
  EngineDetectResult,
  PersistedSettings,
  PickerOption,
  PluginUpdateInfo,
  SimpleApp,
  UiLang,
} from "./types";

// Module-level cache to avoid UI reset flicker when reopening QAM
let cachedSettings: PersistedSettings = {
  ...FALLBACK_SETTINGS,
  nonGameAppIds: [...FALLBACK_SETTINGS.nonGameAppIds],
  defaults: { ...FALLBACK_SETTINGS.defaults },
};
const NON_GAME_FOOTER_KEY = "__non_game_apps_menu__";
let routeTargetAppId: number | null = null;
let cachedCunnyInstalled = true;
let cachedCunnyPath = "";
let cachedUpdateInfo: PluginUpdateInfo | null = null;
let lastAutoCheckAt = 0;
let lastAutoNotifiedVersion = "";

function formatUpdateBanner(info: PluginUpdateInfo, t: TranslationDict): string {
  return `${t.updateAvailable}: v${info.latestVersion}`;
}

interface ContentProps {
  lockedAppId?: number;
}

function Content({ lockedAppId }: ContentProps) {
  const [uiLang, setUiLang] = useState<UiLang>(detectInitialLang);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);
  const [pickerInitialFocusKey, setPickerInitialFocusKey] = useState<string | null>(null);
  const lastPickerRef = useRef<string | null>(null);
  const pickerRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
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
        if (!box) return;
        const btn = box.querySelector(
          'button, [tabindex]:not([tabindex="-1"])'
        ) as HTMLElement | null;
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
  const [installedApps, setInstalledApps] = useState<SimpleApp[]>([]);
  const [nonGameAppIds, setNonGameAppIds] = useState<number[]>(cachedSettings.nonGameAppIds);
  const [selectedAppId, setSelectedAppId] = useState<number | null>(
    lockedAppId ?? cachedSettings.selectedAppId
  );
  const [currentCmd, setCurrentCmd] = useState<string>("");

  const [defaults, setDefaults] = useState<DefaultPrefs>(cachedSettings.defaults);
  const [shaderModel, setShaderModel] = useState<string>(cachedSettings.defaults.model);
  const [resolution, setResolution] = useState<string>(cachedSettings.defaults.resolution);
  const [isCustomRes, setIsCustomRes] = useState<boolean>(
    !PRESET_RES_VALUES.has(cachedSettings.defaults.resolution)
  );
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
  const [lang, setLang] = useState<string>(cachedSettings.defaults.lang);
  const [fpsLimit, setFpsLimit] = useState<string>(cachedSettings.defaults.fpsLimit);
  const [useMangoHud, setUseMangoHud] = useState<boolean>(cachedSettings.defaults.useMangoHud);
  const [useWineD3D, setUseWineD3D] = useState<boolean>(cachedSettings.defaults.useWineD3D);

  const [engineInfo, setEngineInfo] = useState<EngineDetectResult | null>(null);
  const [cunnyInstalled, setCunnyInstalled] = useState<boolean>(cachedCunnyInstalled);
  const [cunnyPath, setCunnyPath] = useState<string>(cachedCunnyPath);
  const [refreshingGames, setRefreshingGames] = useState<boolean>(false);
  const [confirmRestoreAll, setConfirmRestoreAll] = useState<boolean>(false);
  const [restoringAll, setRestoringAll] = useState<boolean>(false);
  const [pluginVersion, setPluginVersion] = useState<string>("");
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [updatingPlugin, setUpdatingPlugin] = useState<boolean>(false);
  const [updateInfo, setUpdateInfo] = useState<PluginUpdateInfo | null>(cachedUpdateInfo);

  const t = TRANSLATIONS[uiLang];
  const tRef = useRef<TranslationDict>(t);
  tRef.current = t;

  const [updateMsg, setUpdateMsg] = useState<string>(() =>
    cachedUpdateInfo?.hasUpdate ? formatUpdateBanner(cachedUpdateInfo, t) : ""
  );

  const defaultsRef = useRef<DefaultPrefs>(defaults);
  defaultsRef.current = defaults;
  const nonGameAppIdsRef = useRef<number[]>(nonGameAppIds);
  nonGameAppIdsRef.current = nonGameAppIds;
  const selectedAppIdRef = useRef<number | null>(selectedAppId);
  selectedAppIdRef.current = selectedAppId;

  const applyRes = useCallback((val: string) => {
    const normalized = val.trim().replace(/\s+/g, " ");
    setResolution(normalized);
    if (PRESET_RES_VALUES.has(normalized)) {
      setIsCustomRes(false);
      setCustomWidth("");
      setCustomHeight("");
    } else {
      const parts = normalized.split(" ");
      setCustomWidth(parts[0] || "");
      setCustomHeight(parts[1] || "");
      setIsCustomRes(true);
    }
  }, []);

  const refreshCunnyEnv = useCallback(() => {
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

  // Initial environment, plugin version, and persisted settings load
  useEffect(() => {
    let cancelled = false;
    refreshCunnyEnv();
    getPluginVersion()
      .then((v) => {
        if (!cancelled && v) setPluginVersion(v);
      })
      .catch(() => {});

    loadSettings()
      .then((saved) => {
        if (cancelled || !saved) return;
        const savedAppId = typeof saved.selectedAppId === "number" ? saved.selectedAppId : null;
        const savedNonGameIds = Array.isArray(saved.nonGameAppIds)
          ? Array.from(
              new Set(
                saved.nonGameAppIds.filter(
                  (id): id is number => typeof id === "number" && Number.isFinite(id)
                )
              )
            )
          : [];
        const merged: PersistedSettings = {
          selectedAppId: savedAppId,
          nonGameAppIds: savedNonGameIds,
          defaults: {
            ...FALLBACK_SETTINGS.defaults,
            ...(saved.defaults || {}),
            model: normalizeShaderModel(saved.defaults?.model),
          },
        };
        cachedSettings = merged;
        nonGameAppIdsRef.current = savedNonGameIds;
        setNonGameAppIds(savedNonGameIds);
        setDefaults(merged.defaults);
        setShaderModel(merged.defaults.model);
        applyRes(merged.defaults.resolution);
        setLang(merged.defaults.lang);
        setFpsLimit(merged.defaults.fpsLimit);
        setUseMangoHud(merged.defaults.useMangoHud);
        setUseWineD3D(merged.defaults.useWineD3D);
        if (lockedAppId == null) {
          setSelectedAppId(merged.selectedAppId);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSettingsLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [lockedAppId, refreshCunnyEnv, applyRes]);

  // Silently check for updates when opening plugin UI (with cooldown)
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
          const msg = formatUpdateBanner(res, curT);
          setUpdateMsg(msg);
          if (lastAutoNotifiedVersion !== res.latestVersion) {
            lastAutoNotifiedVersion = res.latestVersion;
            notify({ title: curT.pluginUpdateTitle, body: msg });
          }
        } else if (res?.ok && !res.hasUpdate) {
          cachedUpdateInfo = null;
          setUpdateInfo(null);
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

  const persistSettings = useCallback(
    (nextSelectedAppId: number | null, nextNonGameAppIds: number[]) => {
      if (lockedAppId != null) return;
      const next: PersistedSettings = {
        selectedAppId: nextSelectedAppId,
        nonGameAppIds: [...nextNonGameAppIds],
        defaults: { ...defaultsRef.current },
      };
      cachedSettings = next;
      saveSettings(next).catch(() => {});
    },
    [lockedAppId]
  );

  const persistDefaultModel = useCallback(
    (nextModel: string) => {
      const nextDefaults: DefaultPrefs = { ...defaultsRef.current, model: nextModel };
      defaultsRef.current = nextDefaults;
      setDefaults(nextDefaults);
      const next: PersistedSettings = {
        selectedAppId: lockedAppId != null ? cachedSettings.selectedAppId : selectedAppIdRef.current,
        nonGameAppIds: [...nonGameAppIdsRef.current],
        defaults: nextDefaults,
      };
      cachedSettings = next;
      saveSettings(next).catch(() => {});
    },
    [lockedAppId]
  );

  const persistSelectedApp = useCallback(
    (appid: number) => {
      persistSettings(appid, nonGameAppIdsRef.current);
    },
    [persistSettings]
  );

  const moveAppToNonGame = useCallback(
    (app: SimpleApp) => {
      if (nonGameAppIdsRef.current.includes(app.appid)) return;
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
    },
    [installedApps, lockedAppId, persistSettings]
  );

  const moveAppToGames = useCallback(
    (app: SimpleApp) => {
      if (!nonGameAppIdsRef.current.includes(app.appid)) return;
      const nextNonGames = nonGameAppIdsRef.current.filter((id) => id !== app.appid);
      nonGameAppIdsRef.current = nextNonGames;
      setNonGameAppIds(nextNonGames);
      persistSettings(selectedAppIdRef.current, nextNonGames);
      notify({ title: tRef.current.movedToGames, body: app.display_name });
    },
    [persistSettings]
  );

  const refreshInstalledApps = useCallback(async () => {
    if (lockedAppId != null) return;
    setRefreshingGames(true);
    const pickDefaultApp = (list: SimpleApp[]) => {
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
        if (preferred != null) return preferred;
        return pickDefaultApp(storeApps);
      });
    }
    try {
      const backendApps = await getInstalledGames();
      const merged = mergeWithBackendApps(
        storeApps,
        Array.isArray(backendApps) ? backendApps : []
      );
      setInstalledApps(merged);
      setSelectedAppId((prev) => {
        const preferred = prev ?? cachedSettings.selectedAppId;
        if (preferred != null && merged.some((a) => a.appid === preferred)) {
          return preferred;
        }
        return pickDefaultApp(merged);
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
          return pickDefaultApp(storeApps);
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
    let timer: ReturnType<typeof setTimeout> | null = null;
    let handle: any = null;
    try {
      if (SteamClient?.Apps?.RegisterForAppOverviewChanges) {
        handle = SteamClient.Apps.RegisterForAppOverviewChanges(() => {
          if (timer !== null) clearTimeout(timer);
          timer = setTimeout(() => {
            refreshInstalledApps();
          }, 500);
        });
      }
    } catch {}

    return () => {
      if (timer !== null) clearTimeout(timer);
      try {
        handle?.unregister?.();
      } catch {}
    };
  }, [lockedAppId, settingsLoaded, refreshInstalledApps]);

  // Coordinated game-switch sync: load existing launch options & detect game engine without race conditions
  useEffect(() => {
    if (!settingsLoaded || selectedAppId == null) {
      setEngineInfo(null);
      return;
    }

    let cancelled = false;
    let launchOptsLoaded = false;
    let hasExistingCunny = false;
    let pendingRecommendWineD3D = false;

    setEngineInfo(null);

    fetchCurrentLaunchOptions(selectedAppId)
      .then((cmd) => {
        if (cancelled) return;
        launchOptsLoaded = true;
        setCurrentCmd(cmd);
        const parsed = parseCunnyOptions(cmd, defaultsRef.current);
        if (parsed) {
          hasExistingCunny = true;
          applyRes(parsed.resolution);
          setLang(parsed.lang);
          setFpsLimit(parsed.fpsLimit);
          setUseMangoHud(parsed.useMangoHud);
          setUseWineD3D(parsed.useWineD3D);
        } else {
          hasExistingCunny = false;
          const d = defaultsRef.current;
          applyRes(d.resolution);
          setLang(d.lang);
          setFpsLimit(d.fpsLimit);
          setUseMangoHud(d.useMangoHud);
          setUseWineD3D(pendingRecommendWineD3D ? true : d.useWineD3D);
        }
      })
      .catch(() => {
        if (!cancelled) {
          launchOptsLoaded = true;
        }
      });

    detectGameEngine(String(selectedAppId))
      .then((res) => {
        if (cancelled) return;
        setEngineInfo(res);
        if (res?.found && res.recommendWineD3D) {
          if (launchOptsLoaded) {
            if (!hasExistingCunny) setUseWineD3D(true);
          } else {
            pendingRecommendWineD3D = true;
          }
        }
      })
      .catch(() => {
        if (!cancelled) setEngineInfo(null);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedAppId, settingsLoaded, applyRes]);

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
          const msg = formatUpdateBanner(res, t);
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
        if (res.version) setPluginVersion(res.version);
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
      setUpdatingPlugin(false);
    }
  };

  // Full Galgame 16:9 / 16:10 / 4:3 preset list, with Custom resolution fixed at the bottom
  const resOptions = useMemo<PickerOption<string>[]>(
    () => [...PRESET_RESOLUTIONS, { data: CUSTOM_RES_VALUE, label: t.customRes }],
    [t]
  );

  const langOptions = useMemo<PickerOption<string>[]>(
    () => [
      { data: "", label: t.langDefault },
      ...LOCALE_VALUES.map((code) => ({ data: code, label: code })),
    ],
    [t]
  );

  const fpsOptions = useMemo<PickerOption<string>[]>(
    () =>
      FPS_LIMIT_VALUES.map((val) => ({
        data: val,
        label: val ? `${val}${t.fpsUnit}` : t.fpsUnlimited,
      })),
    [t]
  );

  const effectiveResolution = useMemo(() => {
    if (isCustomRes) {
      const w = customWidth.trim();
      const h = customHeight.trim();
      return w && h ? `${w} ${h}` : "";
    }
    return resolution;
  }, [isCustomRes, customWidth, customHeight, resolution]);

  const hasSelectedShader = useMemo(
    () => Boolean(normalizeShaderModel(shaderModel)),
    [shaderModel]
  );

  const hasValidResolution = useMemo(
    () => isValidResolution(effectiveResolution),
    [effectiveResolution]
  );

  const generatedCmd = useMemo(() => {
    if (!hasSelectedShader || !hasValidResolution || !cunnyPath) return "";
    return buildLaunchCommand(
      {
        model: shaderModel,
        resolution: effectiveResolution,
        lang,
        fpsLimit,
        useMangoHud,
        useWineD3D,
      },
      cunnyPath
    );
  }, [hasSelectedShader, hasValidResolution, cunnyPath, shaderModel, effectiveResolution, lang, fpsLimit, useMangoHud, useWineD3D]);

  const handleApply = async () => {
    if (selectedAppId == null) return;
    setConfirmRestoreAll(false);
    if (!hasSelectedShader) {
      notify({ title: t.toastFailed, body: t.selectShaderFirst });
      return;
    }
    if (!hasValidResolution || !generatedCmd) {
      notify({ title: t.toastFailed, body: t.invalidCustomRes });
      return;
    }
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
    setConfirmRestoreAll(false);
    const SteamClient = (window as any).SteamClient;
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
    applyRes(d.resolution);
    setLang(d.lang);
    setFpsLimit(d.fpsLimit);
    setUseMangoHud(d.useMangoHud);
    setUseWineD3D(d.useWineD3D);
    notify({
      title: t.toastRestored,
      body: backup ? backup : t.toastCleared,
    });
  };

  const handleRestoreAll = async () => {
    if (restoringAll) return;
    if (!confirmRestoreAll) {
      setConfirmRestoreAll(true);
      return;
    }
    const SteamClient = (window as any).SteamClient;
    if (!SteamClient?.Apps?.SetAppLaunchOptions) {
      setConfirmRestoreAll(false);
      notify({ title: t.toastFailed, body: t.toastNoApi });
      return;
    }

    setRestoringAll(true);
    setConfirmRestoreAll(false);
    try {
      const backups: Record<string, string> =
        (await getAllBackups().catch(() => ({} as Record<string, string>))) || {};
      const candidateSet = new Set<number>();

      for (const a of installedApps) candidateSet.add(a.appid);
      for (const a of loadInstalledAppsFromStore()) candidateSet.add(a.appid);
      const backendApps = await getInstalledGames().catch(() => []);
      if (Array.isArray(backendApps)) {
        for (const a of backendApps) {
          if (typeof a?.appid === "number") candidateSet.add(a.appid);
        }
      }
      for (const key of Object.keys(backups)) {
        const n = Number(key);
        if (Number.isFinite(n)) candidateSet.add(n);
      }
      if (selectedAppId != null) candidateSet.add(selectedAppId);

      const candidates = Array.from(candidateSet);
      const batchSize = 12;
      let restoredCount = 0;
      const clearedBackupIds: string[] = [];

      for (let i = 0; i < candidates.length; i += batchSize) {
        const batch = candidates.slice(i, i + batchSize);
        const results = await Promise.all(
          batch.map(async (appid) => ({
            appid,
            cmd: await fetchCurrentLaunchOptions(appid),
          }))
        );

        for (const { appid, cmd } of results) {
          const key = String(appid);
          const hasBackup = Object.prototype.hasOwnProperty.call(backups, key);

          if (cmd.includes("cunny-run")) {
            const original =
              hasBackup && typeof backups[key] === "string" && !backups[key].includes("cunny-run")
                ? backups[key]
                : "";
            SteamClient.Apps.SetAppLaunchOptions(appid, original);
            restoredCount += 1;
            if (hasBackup) clearedBackupIds.push(key);

            if (appid === selectedAppId) {
              setCurrentCmd(original);
              const d = defaultsRef.current;
              applyRes(d.resolution);
              setLang(d.lang);
              setFpsLimit(d.fpsLimit);
              setUseMangoHud(d.useMangoHud);
              setUseWineD3D(d.useWineD3D);
            }
          } else if (hasBackup) {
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
      } else {
        notify({
          title: t.toastRestoreAllDone,
          body: t.toastRestoreAllNone,
        });
      }
    } catch (e) {
      notify({ title: t.toastFailed, body: String(e) });
    } finally {
      setRestoringAll(false);
    }
  };

  const nonGameSet = useMemo(() => new Set<number>(nonGameAppIds), [nonGameAppIds]);
  const gameApps = useMemo(
    () => installedApps.filter((a) => !nonGameSet.has(a.appid)),
    [installedApps, nonGameSet]
  );
  const nonGameApps = useMemo(
    () => installedApps.filter((a) => nonGameSet.has(a.appid)),
    [installedApps, nonGameSet]
  );

  const gameOptions: PickerOption<number>[] =
    installedApps.length > 0
      ? installedApps.map((a) => ({ data: a.appid, label: a.display_name }))
      : [{ data: -1, label: t.noGames }];

  const customResDisplay =
    isCustomRes && customWidth && customHeight
      ? `${t.customRes} (${customWidth}x${customHeight})`
      : undefined;

  const detectedSummary = useMemo(() => {
    if (!engineInfo?.found) return "";
    const parts: string[] = [];
    if (engineInfo.engine) parts.push(engineInfo.engine);
    if (engineInfo.dx) parts.push(engineInfo.dx);
    if (engineInfo.nativeRes) {
      const resText = engineInfo.nativeRes.replace(/\s+/, "x");
      parts.push(engineInfo.nativeFps ? `${resText}@${engineInfo.nativeFps}FPS` : resText);
    } else if (engineInfo.nativeFps) {
      parts.push(`${engineInfo.nativeFps}FPS`);
    }
    const detail = parts.join(" / ");
    const rec = engineInfo.recommendWineD3D ? t.detectRecOn : t.detectRecOff;
    return `${t.detectPrefix}: ${detail} - ${rec}`;
  }, [engineInfo, t]);

  const handlePickerBack = useCallback(() => {
    if (activePicker === "nonGame") {
      setPickerInitialFocusKey(NON_GAME_FOOTER_KEY);
      setActivePicker("game");
    } else {
      setPickerInitialFocusKey(null);
      setActivePicker(null);
    }
  }, [activePicker]);

  // Build in-panel sub-page picker props when active
  let pickerProps: {
    title: string;
    items: PickerViewItem[];
    showRefresh?: boolean;
    emptyText?: string;
    footerLink?: PickerViewFooterLink;
    centerLabels?: boolean;
  } | null = null;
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
          persistDefaultModel(opt.data);
          setActivePicker(null);
        },
      })),
    };
  } else if (activePicker === "game") {
    pickerProps = {
      title: t.game,
      showRefresh: true,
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
          setPickerInitialFocusKey(nonGameApps[0] ? String(nonGameApps[0].appid) : "__refresh__");
          setActivePicker("nonGame");
        },
      },
    };
  } else if (activePicker === "nonGame") {
    pickerProps = {
      title: t.nonGameApps,
      showRefresh: true,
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
  } else if (activePicker === "res") {
    pickerProps = {
      title: t.nativeRes,
      centerLabels: true,
      items: resOptions.map((opt) => ({
        key: opt.data,
        label: opt.label,
        selected:
          opt.data === CUSTOM_RES_VALUE ? isCustomRes : !isCustomRes && opt.data === resolution,
        onPick: () => {
          if (opt.data === CUSTOM_RES_VALUE) {
            if (!isCustomRes) {
              setCustomWidth("");
              setCustomHeight("");
            }
            setIsCustomRes(true);
          } else {
            setIsCustomRes(false);
            setCustomWidth("");
            setCustomHeight("");
            setResolution(opt.data);
          }
          setActivePicker(null);
        },
      })),
    };
  } else if (activePicker === "lang") {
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
  } else if (activePicker === "fps") {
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

  return (
    <Focusable
      className="cunny-all-bold"
      onCancelButton={
        activePicker !== null
          ? (e: any) => {
              e?.preventDefault?.();
              e?.stopPropagation?.();
              handlePickerBack();
            }
          : undefined
      }
      onCancelActionDescription={activePicker !== null ? t.back : undefined}
    >
      <style>{PLUGIN_STYLES}</style>
      {pickerProps ? (
        <div key={`cunny-picker-${activePicker}`}>
          <PickerView
            title={pickerProps.title}
            items={pickerProps.items}
            showRefresh={pickerProps.showRefresh}
            refreshing={refreshingGames}
            refreshLabel={t.refreshGames}
            refreshingLabel={t.refreshingGames}
            onRefresh={refreshInstalledApps}
            emptyText={pickerProps.emptyText}
            footerLink={pickerProps.footerLink}
            centerLabels={pickerProps.centerLabels}
            initialFocusKey={pickerInitialFocusKey}
            onInitialFocusConsumed={() => setPickerInitialFocusKey(null)}
          />
        </div>
      ) : (
        <div key="cunny-main-view">
          {!cunnyInstalled && (
            <PanelSection title={t.envWarningTitle}>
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
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                    }}
                  >
                    <FaArrowLeft />
                    <span>{t.back}</span>
                  </div>
                </ButtonItem>
              </PanelSectionRow>
            </PanelSection>
          ) : null}

          <PanelSection>
            <PanelSectionRow>
              <PickerField
                label={<span style={{ fontWeight: 700 }}>{t.shaderModel}</span>}
                options={SHADER_MODELS}
                selectedValue={shaderModel}
                fallbackLabel={t.selectShader}
                containerRef={(el) => {
                  pickerRefs.current.model = el;
                }}
                onOpen={() => setActivePicker("model")}
              />
            </PanelSectionRow>

            {lockedAppId == null && (
              <PanelSectionRow>
                <PickerField
                  label={<span style={{ fontWeight: 700 }}>{t.game}</span>}
                  options={gameOptions}
                  selectedValue={selectedAppId ?? -1}
                  containerRef={(el) => {
                    pickerRefs.current.game = el;
                  }}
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
                selectedValue={isCustomRes ? CUSTOM_RES_VALUE : resolution}
                displayOverride={customResDisplay}
                containerRef={(el) => {
                  pickerRefs.current.res = el;
                }}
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

            {engineInfo?.nativeRes && (
              <PanelSectionRow>
                <ButtonItem
                  layout="below"
                  onClick={() => {
                    if (engineInfo.nativeRes) applyRes(engineInfo.nativeRes);
                  }}
                >
                  {`${t.fillDetectedRes} (${engineInfo.nativeRes.replace(/\s+/, "x")})`}
                </ButtonItem>
              </PanelSectionRow>
            )}

            <PanelSectionRow>
              <PickerField
                label={t.locale}
                options={langOptions}
                selectedValue={lang}
                containerRef={(el) => {
                  pickerRefs.current.lang = el;
                }}
                onOpen={() => setActivePicker("lang")}
              />
            </PanelSectionRow>

            <PanelSectionRow>
              <PickerField
                label={t.fpsLimit}
                options={fpsOptions}
                selectedValue={fpsLimit}
                fallbackLabel={fpsLimit ? `${fpsLimit}${t.fpsUnit}` : t.fpsUnlimited}
                containerRef={(el) => {
                  pickerRefs.current.fps = el;
                }}
                onOpen={() => setActivePicker("fps")}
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
                    {detectedSummary && (
                      <span style={{ display: "block", marginTop: "4px" }}>{detectedSummary}</span>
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
                    {generatedCmd ||
                      (!hasSelectedShader
                        ? t.selectShaderFirst
                        : !hasValidResolution
                        ? t.invalidCustomRes
                        : t.empty)}
                  </div>
                </div>
              </div>
            </PanelSectionRow>

            <PanelSectionRow>
              <ButtonItem
                layout="below"
                disabled={
                  !cunnyInstalled ||
                  !cunnyPath ||
                  selectedAppId == null ||
                  !hasSelectedShader ||
                  !hasValidResolution
                }
                onClick={handleApply}
              >
                {t.apply}
              </ButtonItem>
            </PanelSectionRow>

            <PanelSectionRow>
              <ButtonItem
                layout="below"
                disabled={selectedAppId == null}
                onClick={handleRestore}
              >
                {t.restore}
              </ButtonItem>
            </PanelSectionRow>

            <PanelSectionRow>
              <ButtonItem
                layout="below"
                disabled={restoringAll}
                onClick={handleRestoreAll}
              >
                {restoringAll
                  ? t.restoringAll
                  : confirmRestoreAll
                  ? t.restoreAllConfirm
                  : t.restoreAll}
              </ButtonItem>
            </PanelSectionRow>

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
                <div
                  style={{
                    fontSize: "12px",
                    opacity: 0.85,
                    paddingTop: "4px",
                    wordBreak: "break-word",
                  }}
                >
                  {updateMsg}
                </div>
              </PanelSectionRow>
            )}
          </PanelSection>
        </div>
      )}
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

export default definePlugin(() => {
  routerHook.addRoute(ROUTE_PATH, GameConfigPage);

  const unpatchContextMenu = patchLibraryContextMenu((appid) => {
    routeTargetAppId = appid;
    Navigation.Navigate(ROUTE_PATH);
  });

  return {
    name: PLUGIN_NAME,
    titleView: (
      <div className={staticClasses.Title + " cunny-all-bold"} style={{ fontWeight: 700 }}>
        {PLUGIN_NAME}
      </div>
    ),
    content: <Content />,
    icon: <FaTv />,
    onDismount() {
      unpatchContextMenu();
      routerHook.removeRoute(ROUTE_PATH);
    },
  };
});
