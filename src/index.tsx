import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ButtonItem,
  Focusable,
  Navigation,
  PanelSection,
  PanelSectionRow,
  ToggleField,
  staticClasses,
  useParams,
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
  loadSettings,
  notify,
  reloadPlugin,
  saveBackup,
  saveSettings,
  updatePlugin,
} from "./api";
import { PickerField } from "./components/PickerField";
import { PickerView, focusElementInBox } from "./components/PickerView";
import type { PickerViewFooterLink, PickerViewItem } from "./components/PickerView";
import {
  AUTO_CHECK_COOLDOWN_MS,
  FALLBACK_SETTINGS,
  FPS_LIMIT_VALUES,
  LOCALE_VALUES,
  NESTED_RES_OPTIONS,
  PLUGIN_NAME,
  PLUGIN_STYLES,
  ROUTE_PATH,
  ROUTE_PATTERN,
  SHADER_MODELS,
} from "./constants";
import { TRANSLATIONS, detectInitialLang, syncSteamUiLang } from "./i18n";
import type { TranslationDict } from "./i18n";
import {
  buildLaunchCommand,
  fetchCurrentLaunchOptions,
  getAppDisplayName,
  loadInstalledAppsFromStore,
  mergeWithBackendApps,
  normalizeNestedRes,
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
let routeTargetAppName: string | null = null;
let cachedCunnyInstalled = true;
let cachedCunnyPath = "";
let cachedUpdateInfo: PluginUpdateInfo | null = null;
let lastAutoCheckAt = 0;
let lastAutoNotifiedVersion = "";

function formatVersion(raw?: string): string {
  return (raw ?? "").trim().replace(/^v/i, "");
}

function formatUpdateBanner(info: PluginUpdateInfo, t: TranslationDict): string {
  return `${t.updateAvailable}: ${formatVersion(info.latestVersion)}`;
}

interface ContentProps {
  lockedAppId?: number;
  lockedAppName?: string;
}

function Content({ lockedAppId, lockedAppName }: ContentProps) {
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
        focusElementInBox(pickerRefs.current[target]);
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

  useEffect(() => {
    if (lockedAppId != null) {
      setSelectedAppId(lockedAppId);
    }
  }, [lockedAppId]);

  useEffect(() => {
    if (lockedAppId == null) return;
    const timer = setTimeout(() => {
      focusElementInBox(pickerRefs.current.model);
    }, 80);
    return () => clearTimeout(timer);
  }, [lockedAppId]);
  const [currentCmd, setCurrentCmd] = useState<string>("");
  const [launchOptsReady, setLaunchOptsReady] = useState<boolean>(false);

  const [shaderModel, setShaderModel] = useState<string>(cachedSettings.defaults.model);
  const [nestedRes, setNestedRes] = useState<string>(cachedSettings.defaults.nestedRes);
  const [lang, setLang] = useState<string>(cachedSettings.defaults.lang);
  const [fpsLimit, setFpsLimit] = useState<string>(cachedSettings.defaults.fpsLimit);
  const [useWineD3D, setUseWineD3D] = useState<boolean>(cachedSettings.defaults.useWineD3D);

  const [engineInfo, setEngineInfo] = useState<EngineDetectResult | null>(null);
  const [cunnyInstalled, setCunnyInstalled] = useState<boolean>(cachedCunnyInstalled);
  const [cunnyPath, setCunnyPath] = useState<string>(cachedCunnyPath);
  const [confirmRestoreAll, setConfirmRestoreAll] = useState<boolean>(false);
  const [restoringAll, setRestoringAll] = useState<boolean>(false);
  const [checkingUpdate, setCheckingUpdate] = useState<boolean>(false);
  const [updatingPlugin, setUpdatingPlugin] = useState<boolean>(false);
  const [updateInfo, setUpdateInfo] = useState<PluginUpdateInfo | null>(cachedUpdateInfo);

  const t = TRANSLATIONS[uiLang];
  const tRef = useRef<TranslationDict>(t);
  tRef.current = t;

  const [updateMsg, setUpdateMsg] = useState<string>(() =>
    cachedUpdateInfo?.hasUpdate ? formatUpdateBanner(cachedUpdateInfo, t) : ""
  );

  const defaultsRef = useRef<DefaultPrefs>(cachedSettings.defaults);
  const nonGameAppIdsRef = useRef<number[]>(nonGameAppIds);
  nonGameAppIdsRef.current = nonGameAppIds;
  const selectedAppIdRef = useRef<number | null>(selectedAppId);
  selectedAppIdRef.current = selectedAppId;
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshCunnyEnv = useCallback(() => {
    checkCunnyEnv()
      .then((res) => {
        const path = res?.cunny_path || "";
        const ready = Boolean(res?.cunny_run && res?.gamescope_bin && path);
        cachedCunnyPath = path;
        cachedCunnyInstalled = ready;
        if (!mountedRef.current) return;
        setCunnyPath(path);
        setCunnyInstalled(ready);
      })
      .catch(() => {
        cachedCunnyInstalled = false;
        if (!mountedRef.current) return;
        setCunnyInstalled(false);
      });
  }, []);

  // Load runtime environment and persisted settings on mount
  useEffect(() => {
    let cancelled = false;
    refreshCunnyEnv();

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
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSettingsLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [lockedAppId, refreshCunnyEnv]);

  // Silently check for updates when opening plugin UI (with cooldown)
  useEffect(() => {
    if (Date.now() - lastAutoCheckAt < AUTO_CHECK_COOLDOWN_MS) return;
    let cancelled = false;
    lastAutoCheckAt = Date.now();
    checkPluginUpdate(false)
      .then((res) => {
        if (cancelled) return;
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
    syncSteamUiLang((nextLang) => {
      if (mountedRef.current) setUiLang(nextLang);
    });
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

  const persistDefaultPref = useCallback(
    <K extends keyof DefaultPrefs>(key: K, value: DefaultPrefs[K]) => {
      const nextDefaults: DefaultPrefs = { ...defaultsRef.current, [key]: value };
      defaultsRef.current = nextDefaults;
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
    const selectPreferredApp = (list: SimpleApp[], keepUnlistedPreferred: boolean) => {
      const nonGameSetNow = new Set(nonGameAppIdsRef.current);
      const firstGame = list.find((a) => !nonGameSetNow.has(a.appid));
      const fallbackId = (firstGame ?? list[0])?.appid ?? null;
      setSelectedAppId((prev) => {
        const preferred = prev ?? cachedSettings.selectedAppId;
        if (preferred != null && list.some((a) => a.appid === preferred)) {
          return preferred;
        }
        if (keepUnlistedPreferred && preferred != null) {
          return preferred;
        }
        return fallbackId;
      });
    };

    const storeApps = loadInstalledAppsFromStore();
    if (storeApps.length > 0) {
      setInstalledApps(storeApps);
      selectPreferredApp(storeApps, true);
    }
    try {
      const backendApps = await getInstalledGames();
      if (!mountedRef.current) return;
      const merged = mergeWithBackendApps(
        storeApps,
        Array.isArray(backendApps) ? backendApps : []
      );
      setInstalledApps(merged);
      selectPreferredApp(merged, false);
    } catch {
      if (!mountedRef.current) return;
      if (storeApps.length === 0) {
        setInstalledApps([]);
      } else {
        selectPreferredApp(storeApps, false);
      }
    }
  }, [lockedAppId]);

  // Load all installed games for QAM mode and listen for Steam library updates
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

  // Coordinated game-switch sync: load existing launch options & detect engine without races
  useEffect(() => {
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
        if (cancelled) return;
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
        } else {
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
  }, [selectedAppId, settingsLoaded]);

  const handleCheckUpdate = async () => {
    if (checkingUpdate || updatingPlugin) return;
    setCheckingUpdate(true);
    setUpdateMsg("");
    try {
      const res = await checkPluginUpdate(true);
      if (res?.ok) {
        lastAutoCheckAt = Date.now();
        cachedUpdateInfo = res.hasUpdate ? res : null;
        setUpdateInfo(res);
        if (res.hasUpdate) {
          const msg = formatUpdateBanner(res, t);
          setUpdateMsg(msg);
          notify({ title: t.pluginUpdateTitle, body: msg });
        } else {
          const msg = `${t.upToDate} (${formatVersion(res.currentVersion)})`;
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
        const rel = await reloadPlugin().catch(() => ({
          ok: false,
          restarting: false,
          error: "",
        }));
        const msg = rel?.restarting ? t.updateSuccessReload : t.updateSuccessManual;
        setUpdateMsg(msg);
        cachedUpdateInfo = null;
        lastAutoNotifiedVersion = "";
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

  const generatedCmd = useMemo(() => {
    if (!cunnyPath) return "";
    return buildLaunchCommand(
      {
        nestedRes,
        lang,
        fpsLimit,
        useWineD3D,
      },
      cunnyPath
    );
  }, [cunnyPath, nestedRes, lang, fpsLimit, useWineD3D]);

  const resetOptionsToDefaults = useCallback(() => {
    const d = defaultsRef.current;
    setNestedRes(d.nestedRes);
    setLang(d.lang);
    setFpsLimit(d.fpsLimit);
    setUseWineD3D(engineInfo?.found && engineInfo.recommendWineD3D ? true : d.useWineD3D);
  }, [engineInfo]);

  const handleApply = async () => {
    if (selectedAppId == null) return;
    setConfirmRestoreAll(false);
    if (!generatedCmd) {
      notify({ title: t.toastFailed, body: t.envWarningBody });
      return;
    }
    const SteamClient = (window as any).SteamClient;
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
    resetOptionsToDefaults();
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
            clearedBackupIds.push(key);

            if (appid === selectedAppId) {
              setCurrentCmd(original);
              resetOptionsToDefaults();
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

  const detectedSummary = useMemo(() => {
    if (!engineInfo?.found) return "";
    const parts: string[] = [];
    if (engineInfo.engine) parts.push(engineInfo.engine);
    if (engineInfo.dx) parts.push(engineInfo.dx);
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
    emptyText?: string;
    footerLink?: PickerViewFooterLink;
    footerNotes?: readonly string[];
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
          persistDefaultPref("model", opt.data);
          setActivePicker(null);
        },
      })),
    };
  } else if (activePicker === "game") {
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
  } else if (activePicker === "nonGame") {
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
  } else if (activePicker === "nestedRes") {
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
            emptyText={pickerProps.emptyText}
            footerLink={pickerProps.footerLink}
            footerNotes={pickerProps.footerNotes}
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
                <div style={{ fontSize: "12px", lineHeight: 1.35, padding: "10px 0", color: "#ff6b6b" }}>{t.envWarningBody}</div>
              </PanelSectionRow>
            </PanelSection>
          )}

          {lockedAppId != null ? (
            <PanelSection title={t.game}>
              <PanelSectionRow>
                <div style={{ fontSize: "16px", fontWeight: 700 }}>
                  {getAppDisplayName(lockedAppId, lockedAppName)}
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
                label={t.shaderModel}
                options={SHADER_MODELS}
                selectedValue={shaderModel}
                containerRef={(el) => {
                  pickerRefs.current.model = el;
                }}
                onOpen={() => setActivePicker("model")}
              />
            </PanelSectionRow>

            {lockedAppId == null && (
              <PanelSectionRow>
                <PickerField
                  label={t.game}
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
                label={t.nestedRes}
                options={NESTED_RES_OPTIONS}
                selectedValue={nestedRes}
                containerRef={(el) => {
                  pickerRefs.current.nestedRes = el;
                }}
                onOpen={() => setActivePicker("nestedRes")}
              />
            </PanelSectionRow>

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
                label="PROTON_USE_WINED3D=1"
                description={
                  <span>
                    {t.wineD3DDesc}
                    {detectedSummary && (
                      <span style={{ display: "block", marginTop: "6px" }}>{detectedSummary}</span>
                    )}
                  </span>
                }
                checked={useWineD3D}
                onChange={setUseWineD3D}
              />
            </PanelSectionRow>

            <PanelSectionRow>
              <div className="cunny-preview-box">
                <div style={{ fontSize: "16px", lineHeight: 1.15, marginBottom: "8px" }}>{t.previewActions}</div>
                <div style={{ fontSize: "12px", lineHeight: 1.35, wordBreak: "break-all", opacity: 0.85 }}>
                  <div>
                    <span>{t.pending}</span>
                    {generatedCmd || t.empty}
                  </div>
                </div>
              </div>
            </PanelSectionRow>

            <PanelSectionRow>
              <ButtonItem
                layout="below"
                disabled={!cunnyInstalled || !cunnyPath || selectedAppId == null}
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
              <ButtonItem
                label={t.pluginUpdateTitle}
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
                    : `${t.updateNowBtn} ${formatVersion(updateInfo.latestVersion)}`}
                </ButtonItem>
              </PanelSectionRow>
            )}

            {updateMsg && (
              <PanelSectionRow>
                <div
                  style={{
                    fontSize: "12px",
                    lineHeight: 1.35,
                    opacity: 0.85,
                    padding: "10px 0",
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
  const params =
    typeof useParams === "function" ? useParams<{ appid?: string }>() : undefined;
  const parsedParam = params?.appid ? Number(params.appid) : NaN;
  const lockedAppId =
    Number.isInteger(parsedParam) && parsedParam > 0
      ? parsedParam
      : routeTargetAppId ?? undefined;
  const lockedAppName =
    lockedAppId != null && lockedAppId === routeTargetAppId
      ? routeTargetAppName ?? undefined
      : undefined;

  return (
    <Focusable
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
        <Content lockedAppId={lockedAppId} lockedAppName={lockedAppName} />
      </div>
    </Focusable>
  );
}

export default definePlugin(() => {
  syncSteamUiLang();
  routerHook.addRoute(ROUTE_PATTERN, GameConfigPage, { exact: true });

  const unpatchContextMenu = patchLibraryContextMenu(
    (appid, displayName) => {
      routeTargetAppId = appid;
      routeTargetAppName = displayName ?? null;
      Navigation.Navigate(`${ROUTE_PATH}/${appid}`);
    },
    () => {
      syncSteamUiLang();
      return TRANSLATIONS[detectInitialLang()].contextMenuLabel;
    }
  );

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
      routerHook.removeRoute(ROUTE_PATTERN);
    },
  };
});
