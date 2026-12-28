import { Fragment } from "react";
import { MenuItem, afterPatch, findModuleExport } from "@decky/ui";
import { DEFAULT_SHADER_MODEL, PLUGIN_NAME } from "./constants";
import type { BackendInstalledApp, DefaultPrefs, ParsedLaunchOptions, SimpleApp } from "./types";

export function isSupportedGameType(appType: any): boolean {
  return appType === 1 || appType === 8 || appType === 1073741824;
}

export function isAppInstalledLocally(a: any): boolean {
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

// Load all installed Steam games and Non-Steam shortcuts from Steam client stores
export function loadInstalledAppsFromStore(): SimpleApp[] {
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

  // 1. Steam built-in "Installed Locally" collection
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

  // 3. appStore.m_mapApps fallback (often reflects newly downloaded games earlier)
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

export function mergeWithBackendApps(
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

export function getAppDisplayName(appid: number, fallbackName?: string): string {
  const appStore = (window as any).appStore;
  const overview = appStore?.GetAppOverviewByAppID?.(appid);
  if (overview?.display_name) return overview.display_name;
  if (fallbackName) return fallbackName;
  return `App ${appid}`;
}

export function fetchCurrentLaunchOptions(appid: number): Promise<string> {
  return new Promise((resolve) => {
    const SteamClient = (window as any).SteamClient;
    if (!SteamClient?.Apps?.RegisterForAppDetails) {
      resolve("");
      return;
    }
    let resolved = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let handle: any = null;
    handle = SteamClient.Apps.RegisterForAppDetails(appid, (details: any) => {
      if (!resolved) {
        resolved = true;
        if (timer !== null) clearTimeout(timer);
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

export function normalizeShaderModel(raw?: string): string {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "4x16-nvl" || key === "4x16" || key === "cunny-4x16-nvl") return "4x16-NVL";
  if (key === "8x32-nvl" || key === "8x32" || key === "cunny-8x32-nvl") return "8x32-NVL";
  if (key === "fast-nvl" || key === "fast" || key === "cunny-fast-nvl") return "Fast-NVL";
  return DEFAULT_SHADER_MODEL;
}

export function normalizeNestedRes(raw?: string): string {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "1440p" || key === "2560x1440") return "1440P";
  if (key === "1080p" || key === "1920x1080") return "1080P";
  return "720P";
}

export function parseCunnyOptions(
  cmd: string,
  fallbackDefaults: DefaultPrefs
): ParsedLaunchOptions | null {
  if (!cmd.includes("cunny-run")) return null;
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

export function formatExecutablePath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return "";
  if (/\s/.test(trimmed)) {
    return `"${trimmed.replace(/"/g, '\\"')}"`;
  }
  return trimmed;
}

export function buildLaunchCommand(opts: ParsedLaunchOptions, cunnyPath: string): string {
  const execPath = formatExecutablePath(cunnyPath);
  if (!execPath) return "";
  const parts: string[] = [];
  if (opts.lang) {
    parts.push("LANG=" + opts.lang);
    if (opts.lang === "ja_JP.UTF-8") {
      parts.push("TZ=Asia/Tokyo");
    }
  }
  if (opts.fpsLimit && Number(opts.fpsLimit) > 0) {
    parts.push("CUNNY_FPS=" + opts.fpsLimit);
  } else {
    parts.push("CUNNY_FPS=0");
  }
  if (opts.nestedRes === "1080P") {
    parts.push("CUNNY_AUTO_NESTED=1920x1080");
  } else if (opts.nestedRes === "1440P") {
    parts.push("CUNNY_AUTO_NESTED=2560x1440");
  }
  if (opts.useWineD3D) parts.push("PROTON_USE_WINED3D=1");
  parts.push(`${execPath} %command%`);
  return parts.join(" ");
}

function findLibraryContextMenu(): any {
  const isLibraryContextMenu = (v: any): boolean =>
    Boolean(
      v?.prototype?.AddToNewCollection &&
        v?.prototype?.AddToFavorites &&
        v?.prototype?.BuildManageSubmenu
    );

  // Decky Loader v4 exposes findVar for Vite/ESM Steam UI modules; fall back to
  // findModuleExport for older Webpack-based Steam UI builds.
  const findVar = (window as any).DFL?.findVar;
  if (typeof findVar === "function") {
    try {
      const found = findVar(isLibraryContextMenu);
      if (found) return found;
    } catch {}
  }

  if (typeof findModuleExport === "function") {
    try {
      const found = findModuleExport(isLibraryContextMenu);
      if (found) return found;
    } catch {}
  }

  return null;
}

// Patch Steam LibraryContextMenu to add a shortcut directly in the game menu
export function patchLibraryContextMenu(
  onSelectApp: (appid: number, displayName?: string) => void,
  getLabel: () => string
): () => void {
  let patch: any = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const tryPatch = (attempt: number) => {
    if (disposed) return;
    try {
      const LibraryContextMenu = findLibraryContextMenu();
      if (!LibraryContextMenu?.prototype?.BuildManageSubmenu) {
        if (attempt < 5) {
          retryTimer = setTimeout(() => tryPatch(attempt + 1), 1500);
        }
        return;
      }

      // BuildManageSubmenu is called on every render (including MobX observer re-renders)
      // with the active target AppOverview array as args[0].
      patch = afterPatch(
        LibraryContextMenu.prototype,
        "BuildManageSubmenu",
        (args: any[], ret: any) => {
          const apps = args?.[0];
          if (!ret || !MenuItem || !Array.isArray(apps) || apps.length !== 1) {
            return ret;
          }
          const app = apps[0];
          const appid = app?.appid;
          if (typeof appid !== "number") {
            return ret;
          }
          const displayName =
            typeof app?.display_name === "string" ? app.display_name : undefined;

          return (
            <Fragment>
              {ret}
              <MenuItem
                key="galgame-cunny-item"
                onSelected={() => onSelectApp(appid, displayName)}
              >
                {getLabel()}
              </MenuItem>
            </Fragment>
          );
        }
      );
    } catch (e) {
      console.error(`[${PLUGIN_NAME}] Context menu patch failed:`, e);
    }
  };

  tryPatch(0);

  return () => {
    disposed = true;
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    try {
      patch?.unpatch?.();
    } catch {}
  };
}
