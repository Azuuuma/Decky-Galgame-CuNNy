import glob
import json
import os
import re
import shutil
import ssl
import subprocess
import urllib.parse
import urllib.request
import zipfile
import zlib
import decky

BACKUP_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "launch_backups.json")
SETTINGS_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "settings.json")
MANIFEST_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "installed_manifest.json")

GITHUB_REPO = "Azuuuma/Decky-Galgame-CuNNy"
GITHUB_LATEST_RELEASE_URL = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
ALLOWED_UPDATE_URL_PREFIXES = (
    f"https://github.com/{GITHUB_REPO}/",
    "https://objects.githubusercontent.com/",
    "https://release-assets.githubusercontent.com/",
)


def _is_allowed_update_url(url: str) -> bool:
    if not url:
        return False
    low = url.lower()
    return low.startswith(tuple(p.lower() for p in ALLOWED_UPDATE_URL_PREFIXES))

IGNORED_STEAM_APPIDS = {
    "228980",  # Steamworks Common Redistributables
}
IGNORED_NAME_PREFIXES = (
    "proton ",
    "proton-",
    "steam linux runtime",
    "steamworks common redistributables",
)

DEFAULT_SETTINGS = {
    "selectedColId": "__non_steam__",
    "selectedAppId": None,
    "defaults": {
        "resolution": "1920 1080",
        "lang": "",
        "useMangoHud": False,
        "useWineD3D": False,
    },
}

ARCHIVE_EXTS = (".tar.gz", ".tgz", ".tar.xz", ".tar.zst", ".tar.bz2", ".tar", ".zip")

DX_REGEX = re.compile(
    rb"(?<![a-zA-Z0-9_])(ddraw|d3d8|d3dim700|d3dim|d3d9|d3dx9_\d+|d3d10|d3d11|d3d12|dxgi|opengl32|vulkan-1)\.dll",
    re.IGNORECASE,
)

SKIP_EXE_WORDS = (
    "unins", "setup", "config", "crash", "redist", "dxsetup", "vc_redist", "updater", "helper"
)

SKIP_DLL_PREFIXES = (
    "vcruntime", "msvcp", "msvcr", "ucrtbase", "api-ms-", "concrt", "vcomp",
    "steam_api", "d3dcompiler", "xaudio", "xinput", "x3daudio", "libogg", "libvorbis",
    "vorbis", "ogg", "avcodec", "avformat", "avutil", "swscale", "swresample",
    "libpng", "zlib", "libcurl", "libcrypto", "libssl", "openal", "fmod", "bass",
    "bink", "dbghelp", "symsrv", "icu", "qt5", "qt6", "ffmpeg",
)

LEGACY_ENGINES = {
    "rUGP",
    "RealLive",
    "Majiro",
    "SOFTPAL",
    "NScripter",
    "LiveMaker",
    "LC-ScriptEngine",
    "ShiinaRio",
    "SystemNNN",
    "Silky's / AiWin",
}


def _get_user_ids():
    st = os.stat(decky.DECKY_USER_HOME)
    return st.st_uid, st.st_gid


def _chown_tree(path: str, uid: int, gid: int):
    try:
        os.lchown(path, uid, gid)
    except OSError:
        pass
    if os.path.isdir(path) and not os.path.islink(path):
        for root, dirs, files in os.walk(path):
            for name in dirs + files:
                try:
                    os.lchown(os.path.join(root, name), uid, gid)
                except OSError:
                    pass


def _find_download_archive() -> str:
    dl_dir = os.path.join(decky.DECKY_USER_HOME, "Downloads")
    if not os.path.isdir(dl_dir):
        return ""
    matched = []
    for fn in os.listdir(dl_dir):
        low = fn.lower()
        if not low.endswith(ARCHIVE_EXTS):
            continue
        if "cunny-4x16-nvl" not in low:
            continue
        full = os.path.join(dl_dir, fn)
        if os.path.isfile(full):
            matched.append((os.path.getmtime(full), full))
    if matched:
        matched.sort(reverse=True)
        return matched[0][1]
    return ""

def _extract_archive(archive_path: str, staging_dir: str):
    low = archive_path.lower()
    if low.endswith(".zip"):
        if shutil.which("unzip"):
            subprocess.run(["unzip", "-oq", archive_path, "-d", staging_dir], check=True)
        else:
            with zipfile.ZipFile(archive_path, "r") as zf:
                zf.extractall(staging_dir)
    else:
        subprocess.run(["tar", "-xf", archive_path, "-C", staging_dir], check=True)


def _merge_tree_record(src_root: str, dst_root: str, uid: int, gid: int, recorded: set):
    for root, dirs, files in os.walk(src_root):
        rel = os.path.relpath(root, src_root)
        target_dir = dst_root if rel == "." else os.path.join(dst_root, rel)
        os.makedirs(target_dir, exist_ok=True)
        try:
            os.chown(target_dir, uid, gid)
        except OSError:
            pass
        for fn in files:
            src_f = os.path.join(root, fn)
            dst_f = os.path.join(target_dir, fn)
            if os.path.islink(src_f):
                if os.path.lexists(dst_f):
                    os.unlink(dst_f)
                os.symlink(os.readlink(src_f), dst_f)
            else:
                shutil.copy2(src_f, dst_f)
            try:
                os.lchown(dst_f, uid, gid)
            except OSError:
                pass
            recorded.add(dst_f)


def _unwrap_single_dir(staging_dir: str) -> str:
    entries = [e for e in os.listdir(staging_dir) if not e.startswith(".")]
    if len(entries) == 1:
        cand = os.path.join(staging_dir, entries[0])
        if os.path.isdir(cand):
            return cand
    return staging_dir


def _parse_binary_vdf(data: bytes) -> dict:
    pos = 0
    n = len(data)

    def read_cstr() -> str:
        nonlocal pos
        end = data.find(b"\x00", pos)
        if end == -1:
            end = n
        s = data[pos:end].decode("utf-8", errors="ignore")
        pos = end + 1
        return s

    def read_map() -> dict:
        nonlocal pos
        res = {}
        while pos < n:
            t = data[pos]
            pos += 1
            if t == 0x08:
                break
            key = read_cstr()
            if t == 0x00:
                res[key] = read_map()
            elif t == 0x01:
                res[key] = read_cstr()
            elif t == 0x02:
                res[key] = int.from_bytes(data[pos : pos + 4], "little", signed=False)
                pos += 4
            elif t == 0x03:
                pos += 4
            elif t == 0x07:
                pos += 8
            else:
                break
        return res

    return read_map()


def _get_steam_root() -> str:
    for rel in (".local/share/Steam", ".steam/steam"):
        path = os.path.join(decky.DECKY_USER_HOME, rel)
        if os.path.isdir(path):
            return path
    return os.path.join(decky.DECKY_USER_HOME, ".local", "share", "Steam")


def _get_steam_library_folders() -> list:
    steam_root = _get_steam_root()
    libs = []
    seen_real = set()

    def add_lib(p: str):
        if not p or not os.path.isdir(p):
            return
        rp = os.path.realpath(p)
        if rp not in seen_real:
            seen_real.add(rp)
            libs.append(p)

    add_lib(steam_root)
    vdf_path = os.path.join(steam_root, "steamapps", "libraryfolders.vdf")
    if os.path.isfile(vdf_path):
        try:
            with open(vdf_path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
            for m in re.finditer(r'"path"\s+"([^"]+)"', text):
                p = m.group(1).replace("\\\\", "\\")
                add_lib(p)
        except Exception:
            pass

    # Also check common SteamOS removable media mount points (SD cards / USB drives)
    for pattern in ("/run/media/mmcblk*", "/run/media/deck/*", "/run/media/*"):
        for cand in glob.glob(pattern):
            if os.path.isdir(os.path.join(cand, "steamapps")):
                add_lib(cand)
            elif os.path.isdir(os.path.join(cand, "SteamLibrary", "steamapps")):
                add_lib(os.path.join(cand, "SteamLibrary"))

    return libs


def _scan_installed_games() -> list:
    steam_root = _get_steam_root()
    libs = _get_steam_library_folders()
    apps = {}

    for lib in libs:
        steamapps_dir = os.path.join(lib, "steamapps")
        if not os.path.isdir(steamapps_dir):
            continue
        for acf in glob.glob(os.path.join(steamapps_dir, "appmanifest_*.acf")):
            try:
                with open(acf, "r", encoding="utf-8", errors="ignore") as f:
                    text = f.read()
                m_id = re.search(r'"appid"\s+"(\d+)"', text)
                m_name = re.search(r'"name"\s+"([^"]+)"', text)
                if not m_id or not m_name:
                    continue
                appid_str = m_id.group(1)
                if appid_str in IGNORED_STEAM_APPIDS:
                    continue
                name = m_name.group(1).strip()
                low_name = name.lower()
                if any(low_name.startswith(pref) for pref in IGNORED_NAME_PREFIXES):
                    continue

                m_flags = re.search(r'"StateFlags"\s+"(\d+)"', text)
                if m_flags:
                    flags = int(m_flags.group(1))
                    # Bit 4 = StateFullyInstalled
                    if (flags & 4) == 0:
                        continue
                else:
                    m_dir = re.search(r'"installdir"\s+"([^"]+)"', text)
                    if not m_dir or not os.path.isdir(os.path.join(steamapps_dir, "common", m_dir.group(1))):
                        continue

                appid_int = int(appid_str)
                if appid_int not in apps:
                    apps[appid_int] = {
                        "appid": appid_int,
                        "display_name": name,
                        "source": "steam",
                    }
            except Exception:
                continue

    sc_pattern = os.path.join(steam_root, "userdata", "*", "config", "shortcuts.vdf")
    for sc_path in glob.glob(sc_pattern):
        try:
            with open(sc_path, "rb") as f:
                raw = f.read()
            parsed = _parse_binary_vdf(raw)
            shortcuts = parsed.get("shortcuts") or parsed.get("Shortcuts") or {}
            if not isinstance(shortcuts, dict):
                continue
            for entry in shortcuts.values():
                if not isinstance(entry, dict):
                    continue
                low = {k.lower(): v for k, v in entry.items()}
                exe_raw = str(low.get("exe", ""))
                app_name = str(low.get("appname", "")).strip()
                if not app_name:
                    continue
                sc_id = low.get("appid")
                if isinstance(sc_id, int):
                    appid_int = sc_id & 0xFFFFFFFF
                else:
                    appid_int = (zlib.crc32((exe_raw + app_name).encode("utf-8")) & 0xFFFFFFFF) | 0x80000000
                if appid_int not in apps:
                    apps[appid_int] = {
                        "appid": appid_int,
                        "display_name": app_name,
                        "source": "shortcut",
                    }
        except Exception:
            continue

    return sorted(apps.values(), key=lambda x: x["display_name"].lower())


def _get_local_plugin_version() -> str:
    pkg_path = os.path.join(decky.DECKY_PLUGIN_DIR, "package.json")
    if os.path.isfile(pkg_path):
        try:
            with open(pkg_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            ver = str(data.get("version", "")).strip()
            if ver:
                return ver
        except Exception:
            pass
    return str(getattr(decky, "DECKY_PLUGIN_VERSION", "0.0.1") or "0.0.1").strip()


def _parse_version_tuple(version: str) -> tuple:
    clean = version.strip().lstrip("vV")
    core = clean.split("-", 1)[0]
    parts = []
    for seg in core.split("."):
        m = re.match(r"^(\d+)", seg)
        parts.append(int(m.group(1)) if m else 0)
    return tuple(parts) if parts else (0,)


def _is_newer_version(latest: str, current: str) -> bool:
    t_latest = _parse_version_tuple(latest)
    t_current = _parse_version_tuple(current)
    max_len = max(len(t_latest), len(t_current))
    t_latest += (0,) * (max_len - len(t_latest))
    t_current += (0,) * (max_len - len(t_current))
    return t_latest > t_current


def _build_ssl_context():
    ca_bundle = "/etc/ssl/certs/ca-certificates.crt"
    if os.path.isfile(ca_bundle):
        return ssl.create_default_context(cafile=ca_bundle)
    return ssl.create_default_context()


def _http_get_text(url: str) -> str:
    if shutil.which("curl"):
        res = subprocess.run(
            [
                "curl",
                "-fsSL",
                "--connect-timeout",
                "15",
                "--max-time",
                "30",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                url,
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        return res.stdout
    req = urllib.request.Request(url, headers={"User-Agent": "Decky-Galgame-CuNNy"})
    with urllib.request.urlopen(req, timeout=30, context=_build_ssl_context()) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def _http_resolve_final_url(url: str) -> str:
    if shutil.which("curl"):
        res = subprocess.run(
            [
                "curl",
                "-fsSL",
                "-o",
                "/dev/null",
                "-w",
                "%{url_effective}",
                "--connect-timeout",
                "15",
                "--max-time",
                "30",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                url,
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        return res.stdout.strip()
    req = urllib.request.Request(url, headers={"User-Agent": "Decky-Galgame-CuNNy"})
    with urllib.request.urlopen(req, timeout=30, context=_build_ssl_context()) as resp:
        return resp.geturl()


def _fetch_latest_release_via_web() -> dict:
    latest_url = f"https://github.com/{GITHUB_REPO}/releases/latest"
    final_url = _http_resolve_final_url(latest_url)
    m = re.search(r"/releases/tag/([^/?#]+)", final_url)
    if not m:
        raise RuntimeError(f"No latest release tag found at {final_url}")
    tag = urllib.parse.unquote(m.group(1))
    assets_url = f"https://github.com/{GITHUB_REPO}/releases/expanded_assets/{urllib.parse.quote(tag)}"
    html = _http_get_text(assets_url)
    ext_pat = "|".join(re.escape(ext) for ext in ARCHIVE_EXTS)
    pattern = re.compile(
        rf'href="(/{re.escape(GITHUB_REPO)}/releases/download/[^"]+(?:{ext_pat}))"',
        re.IGNORECASE,
    )
    assets = []
    seen = set()
    for match in pattern.finditer(html):
        rel = match.group(1)
        if rel in seen:
            continue
        seen.add(rel)
        name = urllib.parse.unquote(rel.rsplit("/", 1)[-1])
        assets.append({
            "name": name,
            "browser_download_url": f"https://github.com{rel}",
        })
    return {
        "tag_name": tag,
        "assets": assets,
        "body": "",
        "html_url": final_url,
    }


def _http_get_json(url: str) -> dict:
    if shutil.which("curl"):
        res = subprocess.run(
            [
                "curl",
                "-fsSL",
                "--connect-timeout",
                "15",
                "--max-time",
                "30",
                "-H",
                "Accept: application/vnd.github+json",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                url,
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        return json.loads(res.stdout)
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "Decky-Galgame-CuNNy",
        },
    )
    with urllib.request.urlopen(req, timeout=30, context=_build_ssl_context()) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _http_download_file(url: str, dest_path: str):
    if shutil.which("curl"):
        subprocess.run(
            [
                "curl",
                "-fsSL",
                "--connect-timeout",
                "15",
                "--max-time",
                "120",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                "-o",
                dest_path,
                url,
            ],
            check=True,
        )
        return
    req = urllib.request.Request(url, headers={"User-Agent": "Decky-Galgame-CuNNy"})
    with urllib.request.urlopen(req, timeout=120, context=_build_ssl_context()) as resp:
        with open(dest_path, "wb") as f:
            shutil.copyfileobj(resp, f)


def _find_plugin_root(staging_dir: str) -> str:
    candidates = [staging_dir, _unwrap_single_dir(staging_dir)]
    for cand in candidates:
        if os.path.isfile(os.path.join(cand, "plugin.json")) and os.path.isfile(os.path.join(cand, "main.py")):
            return cand
    base_depth = staging_dir.rstrip(os.sep).count(os.sep)
    for root, dirs, files in os.walk(staging_dir):
        depth = root.rstrip(os.sep).count(os.sep) - base_depth
        if depth > 2:
            dirs[:] = []
            continue
        if "plugin.json" in files and "main.py" in files:
            return root
    return ""


def _find_game_location(appid: str):
    steam_root = _get_steam_root()
    libs = _get_steam_library_folders()

    for lib in libs:
        acf = os.path.join(lib, "steamapps", f"appmanifest_{appid}.acf")
        if os.path.isfile(acf):
            try:
                text = open(acf, "r", encoding="utf-8", errors="ignore").read()
                m = re.search(r'"installdir"\s+"([^"]+)"', text)
                if m:
                    game_dir = os.path.join(lib, "steamapps", "common", m.group(1))
                    if os.path.isdir(game_dir):
                        return game_dir, ""
            except Exception:
                pass

    try:
        target_id = int(appid) & 0xFFFFFFFF
    except ValueError:
        return "", ""

    pattern = os.path.join(steam_root, "userdata", "*", "config", "shortcuts.vdf")
    for sc_path in glob.glob(pattern):
        try:
            raw = open(sc_path, "rb").read()
            parsed = _parse_binary_vdf(raw)
            shortcuts = parsed.get("shortcuts") or parsed.get("Shortcuts") or {}
            if not isinstance(shortcuts, dict):
                continue
            for entry in shortcuts.values():
                if not isinstance(entry, dict):
                    continue
                low = {k.lower(): v for k, v in entry.items()}
                exe_raw = str(low.get("exe", ""))
                app_name = str(low.get("appname", ""))
                start_raw = str(low.get("startdir", ""))
                sc_id = low.get("appid")
                matched = False
                if isinstance(sc_id, int) and (sc_id & 0xFFFFFFFF) == target_id:
                    matched = True
                else:
                    crc = (zlib.crc32((exe_raw + app_name).encode("utf-8")) & 0xFFFFFFFF) | 0x80000000
                    if crc == target_id:
                        matched = True
                if matched:
                    exe_path = exe_raw.strip().strip('"')
                    start_dir = start_raw.strip().strip('"')
                    if exe_path and os.path.isfile(exe_path):
                        return os.path.dirname(exe_path), exe_path
                    if start_dir and os.path.isdir(start_dir):
                        return start_dir, exe_path
        except Exception:
            continue

    return "", ""


def _scan_dx_in_file(path: str) -> set:
    found = set()
    try:
        with open(path, "rb") as f:
            chunk = f.read(16 * 1024 * 1024)
        for m in DX_REGEX.finditer(chunk):
            tok = m.group(1).decode("ascii").lower()
            if tok.startswith("d3dx9_"):
                tok = "d3d9"
            found.add(tok)
    except Exception:
        pass
    return found


def _identify_engine(names: set, exts: set) -> str:
    if "unityplayer.dll" in names or "unitycrashhandler64.exe" in names or "unitycrashhandler32.exe" in names:
        return "Unity"
    if "renpy" in names or ".rpa" in exts:
        return "Ren'Py"
    if "tyrano" in names or ("nw.exe" in names and "package.nw" in names):
        return "Tyrano / NW.js"
    if any(n.startswith("ue4") or n.startswith("ue5") for n in names) or ("engine" in names and ".pak" in exts and "binaries" in names):
        return "Unreal Engine"
    if any("godot" in n for n in names):
        return "Godot"
    if (
        "rugp.exe" in names
        or "univui.dll" in names
        or "vm60.dll" in names
        or ".rio" in exts
        or ".r64" in exts
        or ".r32" in exts
        or any(n.startswith("rugp") for n in names)
        or any(n.startswith("muvluv") and n.endswith(".exe") for n in names)
    ):
        return "rUGP"
    if any("krkrz" in n for n in names):
        return "Kirikiri Z"
    if ".xp3" in exts or "krmovie.dll" in names:
        return "Kirikiri"
    if ".pfs" in exts or "pfs.hdr" in names:
        return "Artemis"
    if "siglusengine.exe" in names or "scene.pck" in names:
        return "SiglusEngine"
    if "reallive.exe" in names or "realliveen.exe" in names or "seen.txt" in names or ".g00" in exts:
        return "RealLive"
    if ("files.pak" in names and "script.pak" in names) or any(e in exts for e in (".cz0", ".cz1", ".cz2", ".cz3")):
        return "LucaSystem"
    if (
        "wa2.exe" in names
        or ("bak.pak" in names and "char.pak" in names)
        or ("fnt.pak" in names and "scr.pak" in names)
    ):
        return "Leaf / Aquaplus"
    if "bgi.exe" in names or "bgi.gdb" in names or "sysgrp.arc" in names or "bgi.dll" in names:
        return "BGI / Ethornell"
    if "cs2.exe" in names or (".int" in exts and ("zt.dll" in names or ".fes" in exts)):
        return "CatSystem2"
    if "majiro.ini" in names or ".mjres" in exts or ".rct" in exts or ("data.arc" in names and "stream.arc" in names):
        return "Majiro"
    if "pal.dll" in names or "pal.ini" in names or ("script.src" in names and ".pac" in exts):
        return "SOFTPAL"
    if ".ypf" in exts:
        return "YU-RIS"
    if "advhd.exe" in names or "rio.arc" in names or "chip.arc" in names or "wsc.arc" in names:
        return "AdvHD"
    if "key.fkey" in names or (".pack" in exts and ("gamedata" in names or "bup.pack" in names)):
        return "QLIE"
    if ".cpz" in exts or "cmvs32.exe" in names or "cmvs64.exe" in names:
        return "CMVS"
    if "resident.dll" in names or ".rld" in exts or ".gyu" in exts:
        return "ExHIBIT"
    if "system40.ini" in names or "alice.ini" in names or ".afa" in exts or ".ald" in exts or ".ain" in exts:
        return "System4 (AliceSoft)"
    if ".alf" in exts or any(n in names for n in ("sys5ini.bin", "sys4ini.bin", "sys3ini.bin")):
        return "Eushully (AGERC)"
    if ".npa" in exts:
        return "Nitroplus (N2System)"
    if ".mpk" in exts and ("script.mpk" in names or "bg.mpk" in names or "bgm.mpk" in names):
        return "MAGES. / 5pb."
    if ".iga" in exts:
        return "Innocent Grey"
    if ".lpk" in exts:
        return "Lucifen"
    if ".hcb" in exts:
        return "Favorite (FVP)"
    if ".crx" in exts or ("advdata" in names and ".pck" in exts):
        return "Circus"
    if "fnt.pac" in names and "grp.pac" in names:
        return "NeXAS"
    if ".noa" in exts or "eri.dll" in names or "gls.dll" in names:
        return "Entis GLS"
    if "malie.ini" in names or ("data0.lib" in names and "data1.lib" in names):
        return "Malie"
    if ("mes.arc" in names and "chip.arc" in names) or any("ai6win" in n or "ai5win" in n for n in names):
        return "Silky's / AiWin"
    if ".war" in exts or ".s25" in exts:
        return "ShiinaRio"
    if "nnnconfig.exe" in names or "nnndir" in names or ".dwq" in exts:
        return "SystemNNN"
    if ".asb" in exts:
        return "AZSystem"
    if "voc.bin" in names and "gfx.bin" in names and "bgm.bin" in names:
        return "Escude"
    if "gamdat.pak" in names or ("graphic.pak" in names and "scenario.pak" in names):
        return "PJADV"
    if "lcsebody.exe" in names or (".snx" in exts and ".lst" in exts):
        return "LC-ScriptEngine"
    if ".alp" in exts or ("message.dat" in names and "arc0.arc" in names):
        return "Atelier Kaguya"
    if "arc.nsa" in names or "nscript.dat" in names or "nscr.exe" in names or "onscripter.exe" in names:
        return "NScripter"
    if ".gal" in exts or ".lsb" in exts or ".lpm" in exts:
        return "LiveMaker"
    if "rpg_rt.exe" in names or any(n.startswith("rgss") and n.endswith(".dll") for n in names):
        return "RPG Maker"
    return ""


def _detect_engine_and_dx(game_dir: str, primary_exe: str) -> dict:
    names = set()
    exts = set()
    exes = []
    dlls = []

    count = 0
    base_depth = game_dir.rstrip(os.sep).count(os.sep)
    for root, dirs, files in os.walk(game_dir):
        depth = root.rstrip(os.sep).count(os.sep) - base_depth
        if depth >= 2:
            dirs[:] = []
        for d in dirs:
            names.add(d.lower())
        for fn in files:
            count += 1
            if count > 1500:
                break
            low = fn.lower()
            names.add(low)
            _, ext = os.path.splitext(low)
            if ext:
                exts.add(ext)
            full = os.path.join(root, fn)
            if ext == ".exe" and depth <= 1:
                if not any(skip in low for skip in SKIP_EXE_WORDS):
                    try:
                        exes.append((os.path.getsize(full), full))
                    except OSError:
                        pass
            elif ext in (".dll", ".r64", ".r32") and depth <= 1:
                if not low.startswith(SKIP_DLL_PREFIXES):
                    try:
                        sz = os.path.getsize(full)
                        if 4096 <= sz <= 16 * 1024 * 1024:
                            dlls.append((sz, full))
                    except OSError:
                        pass
        if count > 1500:
            break

    engine = _identify_engine(names, exts)

    dx_hits = set()
    scan_targets = []
    if primary_exe and os.path.isfile(primary_exe):
        scan_targets.append(primary_exe)
    exes.sort(reverse=True)
    for _, p in exes[:3]:
        if p not in scan_targets:
            scan_targets.append(p)
    dlls.sort(reverse=True)
    for _, p in dlls[:15]:
        if p not in scan_targets:
            scan_targets.append(p)

    for target in scan_targets:
        dx_hits.update(_scan_dx_in_file(target))

    dx_label = ""
    recommend = False

    if dx_hits & {"d3d11", "d3d12", "dxgi"}:
        dx_label = "D3D11/DXGI"
        recommend = False
    elif dx_hits & {"vulkan-1"}:
        dx_label = "Vulkan"
        recommend = False
    elif dx_hits & {"d3d10"}:
        dx_label = "D3D10"
        recommend = False
    elif dx_hits & {"ddraw", "d3d8", "d3dim", "d3dim700"}:
        parts = []
        if "ddraw" in dx_hits:
            parts.append("DDraw")
        if dx_hits & {"d3d8", "d3dim", "d3dim700"}:
            parts.append("D3D8")
        dx_label = "/".join(parts)
        recommend = True
    elif dx_hits & {"d3d9"}:
        dx_label = "D3D9"
        recommend = engine in LEGACY_ENGINES
    elif "opengl32" in dx_hits:
        dx_label = "OpenGL"
        recommend = False
    elif engine in LEGACY_ENGINES:
        recommend = True

    return {
        "found": bool(engine or dx_label),
        "engine": engine,
        "dx": dx_label,
        "recommendWineD3D": recommend,
    }


class Plugin:
    async def _main(self):
        os.makedirs(decky.DECKY_PLUGIN_SETTINGS_DIR, exist_ok=True)
        decky.logger.info("CuNNy-4x16-NVL plugin loaded.")

    async def _unload(self):
        decky.logger.info("CuNNy-4x16-NVL plugin unloaded.")

    async def check_cunny_env(self) -> dict:
        local_bin = os.path.join(decky.DECKY_USER_HOME, ".local", "bin")
        cunny_run = os.path.join(local_bin, "cunny-run")
        gamescope_bin = os.path.join(local_bin, "gamescope-cunny")
        return {
            "cunny_run": os.path.isfile(cunny_run) and os.access(cunny_run, os.X_OK),
            "gamescope_bin": os.path.isfile(gamescope_bin) and os.access(gamescope_bin, os.X_OK),
            "cunny_path": cunny_run,
        }

    def _get_installed_cunny_version(self) -> str:
        manifest = self._read_json(MANIFEST_FILE, {})
        return str(manifest.get("version", "")).strip().lstrip("vV")

    async def _install_cunny_archive(self, archive_path: str, version: str = "") -> dict:
        uid, gid = _get_user_ids()
        staging = os.path.join(decky.DECKY_USER_HOME, ".cache", "galgame-cunny-staging")
        recorded_files = set()
        recorded_dirs = set()

        try:
            if os.path.exists(staging):
                shutil.rmtree(staging)
            os.makedirs(staging, exist_ok=True)
            _extract_archive(archive_path, staging)

            src_root = _unwrap_single_dir(staging)
            local_bin = os.path.join(decky.DECKY_USER_HOME, ".local", "bin")
            os.makedirs(local_bin, exist_ok=True)
            try:
                os.chown(local_bin, uid, gid)
            except OSError:
                pass

            dot_local = os.path.join(src_root, ".local")
            install_sh = os.path.join(src_root, "install.sh")

            if os.path.isdir(dot_local):
                _merge_tree_record(
                    dot_local,
                    os.path.join(decky.DECKY_USER_HOME, ".local"),
                    uid,
                    gid,
                    recorded_files,
                )
            elif os.path.isfile(install_sh):
                os.chmod(install_sh, 0o755)
                _chown_tree(src_root, uid, gid)
                env = os.environ.copy()
                env["HOME"] = decky.DECKY_USER_HOME
                before_local = set()
                local_root = os.path.join(decky.DECKY_USER_HOME, ".local")
                if os.path.isdir(local_root):
                    for r, _, fs in os.walk(local_root):
                        for f in fs:
                            before_local.add(os.path.join(r, f))
                subprocess.run(
                    ["bash", install_sh],
                    cwd=src_root,
                    env=env,
                    user=uid,
                    group=gid,
                    check=True,
                )
                if os.path.isdir(local_root):
                    for r, _, fs in os.walk(local_root):
                        for f in fs:
                            p = os.path.join(r, f)
                            if p not in before_local:
                                recorded_files.add(p)
            else:
                # Fallback: copy binaries to ~/.local/bin and extra payload to ~/.local/share/galgame-cunny
                extra_dst = os.path.join(decky.DECKY_USER_HOME, ".local", "share", "galgame-cunny")
                found_bins = {}
                for r, _, fs in os.walk(src_root):
                    for f in fs:
                        if f in ("cunny-run", "gamescope-cunny"):
                            found_bins[f] = os.path.join(r, f)
                for name, sp in found_bins.items():
                    dp = os.path.join(local_bin, name)
                    shutil.copy2(sp, dp)
                    os.chmod(dp, 0o755)
                    try:
                        os.chown(dp, uid, gid)
                    except OSError:
                        pass
                    recorded_files.add(dp)
                for entry in os.listdir(src_root):
                    sp = os.path.join(src_root, entry)
                    if entry in ("cunny-run", "gamescope-cunny"):
                        continue
                    os.makedirs(extra_dst, exist_ok=True)
                    dp = os.path.join(extra_dst, entry)
                    if os.path.isdir(sp):
                        shutil.copytree(sp, dp, dirs_exist_ok=True, symlinks=True)
                        _chown_tree(dp, uid, gid)
                        recorded_dirs.add(dp)
                    else:
                        shutil.copy2(sp, dp)
                        try:
                            os.chown(dp, uid, gid)
                        except OSError:
                            pass
                        recorded_files.add(dp)
                if os.path.isdir(extra_dst):
                    recorded_dirs.add(extra_dst)

            # Ensure executables have +x
            for exe_name in ("cunny-run", "gamescope-cunny"):
                ep = os.path.join(local_bin, exe_name)
                if os.path.isfile(ep):
                    os.chmod(ep, 0o755)
                    try:
                        os.chown(ep, uid, gid)
                    except OSError:
                        pass
                    recorded_files.add(ep)

            env_status = await self.check_cunny_env()
            if not (env_status["cunny_run"] and env_status["gamescope_bin"]):
                return {
                    "ok": False,
                    "archivePath": archive_path,
                    "archiveName": os.path.basename(archive_path),
                    "error": "Extracted archive missing cunny-run or gamescope-cunny",
                }

            manifest_version = version.strip().lstrip("vV") if version else _get_local_plugin_version()
            self._write_json(
                MANIFEST_FILE,
                {
                    "files": sorted(recorded_files),
                    "dirs": sorted(recorded_dirs),
                    "version": manifest_version,
                },
            )
            return {
                "ok": True,
                "archivePath": archive_path,
                "archiveName": os.path.basename(archive_path),
                "version": manifest_version,
                "error": "",
            }
        except Exception as e:
            decky.logger.error(f"_install_cunny_archive failed: {e}")
            return {
                "ok": False,
                "archivePath": archive_path,
                "archiveName": os.path.basename(archive_path),
                "error": str(e),
            }
        finally:
            if os.path.exists(staging):
                shutil.rmtree(staging, ignore_errors=True)

    async def install_cunny(self) -> dict:
        archive_path = _find_download_archive()
        if not archive_path:
            return {
                "ok": False,
                "missingArchive": True,
                "archivePath": "",
                "archiveName": "",
                "error": "No CuNNy-4x16-NVL archive found in ~/Downloads",
            }
        return await self._install_cunny_archive(archive_path, version=_get_local_plugin_version())

    async def download_and_install_cunny(self) -> dict:
        try:
            try:
                release = _fetch_latest_release_via_web()
            except Exception:
                release = _http_get_json(GITHUB_LATEST_RELEASE_URL)
            tag = str(release.get("tag_name", "")).strip()
            latest = tag.lstrip("vV") or tag
            assets = release.get("assets") or []

            tar_exts = (".tar.gz", ".tgz", ".tar.xz", ".tar.zst", ".tar.bz2", ".tar")
            chosen_cunny = None
            for asset in assets:
                name = str(asset.get("name", ""))
                low = name.lower()
                if low.endswith(tar_exts) and ("cunny" in low or "4x16" in low):
                    chosen_cunny = asset
                    break
            if not chosen_cunny:
                for asset in assets:
                    name = str(asset.get("name", ""))
                    if name.lower().endswith(tar_exts):
                        chosen_cunny = asset
                        break

            cunny_download_url = str(chosen_cunny.get("browser_download_url", "")) if chosen_cunny else ""
            if not cunny_download_url:
                return {
                    "ok": False,
                    "version": "",
                    "error": "No CuNNy-4x16-NVL archive found in latest release",
                }
            return await self.update_cunny_runtime(cunny_download_url, version=latest)
        except Exception as e:
            decky.logger.error(f"download_and_install_cunny failed: {e}")
            return {"ok": False, "version": "", "error": str(e)}

    async def delete_archive(self, archive_path: str) -> dict:
        try:
            dl_dir = os.path.realpath(os.path.join(decky.DECKY_USER_HOME, "Downloads"))
            target = os.path.realpath(archive_path)
            if not target.startswith(dl_dir + os.sep):
                return {"ok": False, "error": "Path outside Downloads"}
            if os.path.isfile(target):
                os.remove(target)
            return {"ok": True, "error": ""}
        except Exception as e:
            decky.logger.error(f"delete_archive failed: {e}")
            return {"ok": False, "error": str(e)}

    async def uninstall_cunny(self) -> dict:
        try:
            manifest = self._read_json(MANIFEST_FILE, {"files": [], "dirs": []})
            files = set(manifest.get("files") or [])
            dirs = list(manifest.get("dirs") or [])

            local_bin = os.path.join(decky.DECKY_USER_HOME, ".local", "bin")
            files.add(os.path.join(local_bin, "cunny-run"))
            files.add(os.path.join(local_bin, "gamescope-cunny"))

            for fp in files:
                if os.path.isfile(fp) or os.path.islink(fp):
                    try:
                        os.remove(fp)
                    except OSError:
                        pass

            for dp in sorted(dirs, key=len, reverse=True):
                if os.path.isdir(dp):
                    shutil.rmtree(dp, ignore_errors=True)

            # Prune empty directories created inside ~/.local
            for fp in files:
                parent = os.path.dirname(fp)
                while parent.startswith(os.path.join(decky.DECKY_USER_HOME, ".local") + os.sep):
                    if parent in (
                        local_bin,
                        os.path.join(decky.DECKY_USER_HOME, ".local", "share"),
                        os.path.join(decky.DECKY_USER_HOME, ".local", "lib"),
                    ):
                        break
                    try:
                        os.rmdir(parent)
                    except OSError:
                        break
                    parent = os.path.dirname(parent)

            if os.path.isfile(MANIFEST_FILE):
                os.remove(MANIFEST_FILE)
            return {"ok": True, "error": ""}
        except Exception as e:
            decky.logger.error(f"uninstall_cunny failed: {e}")
            return {"ok": False, "error": str(e)}

    async def get_installed_games(self) -> list:
        try:
            return _scan_installed_games()
        except Exception as e:
            decky.logger.error(f"get_installed_games failed: {e}")
            return []

    async def get_plugin_version(self) -> str:
        return _get_local_plugin_version()

    async def check_plugin_update(self) -> dict:
        current = _get_local_plugin_version()
        env_status = await self.check_cunny_env()
        cunny_installed = bool(env_status["cunny_run"] and env_status["gamescope_bin"])
        cunny_version = self._get_installed_cunny_version() if cunny_installed else ""
        try:
            try:
                release = _fetch_latest_release_via_web()
            except Exception:
                release = _http_get_json(GITHUB_LATEST_RELEASE_URL)
            tag = str(release.get("tag_name", "")).strip()
            latest = tag.lstrip("vV") or tag
            assets = release.get("assets") or []

            chosen_plugin = None
            for asset in assets:
                name = str(asset.get("name", ""))
                low = name.lower()
                if low.endswith(".zip") and "decky" in low:
                    chosen_plugin = asset
                    break
            if not chosen_plugin:
                for asset in assets:
                    name = str(asset.get("name", ""))
                    low = name.lower()
                    if low.endswith(".zip") and "4x16" not in low:
                        chosen_plugin = asset
                        break
            if not chosen_plugin:
                for asset in assets:
                    name = str(asset.get("name", ""))
                    if name.lower().endswith(".zip"):
                        chosen_plugin = asset
                        break

            tar_exts = (".tar.gz", ".tgz", ".tar.xz", ".tar.zst", ".tar.bz2", ".tar")
            chosen_cunny = None
            for asset in assets:
                name = str(asset.get("name", ""))
                low = name.lower()
                if low.endswith(tar_exts) and ("cunny" in low or "4x16" in low):
                    chosen_cunny = asset
                    break
            if not chosen_cunny:
                for asset in assets:
                    name = str(asset.get("name", ""))
                    if name.lower().endswith(tar_exts):
                        chosen_cunny = asset
                        break

            download_url = str(chosen_plugin.get("browser_download_url", "")) if chosen_plugin else ""
            asset_name = str(chosen_plugin.get("name", "")) if chosen_plugin else ""
            cunny_download_url = str(chosen_cunny.get("browser_download_url", "")) if chosen_cunny else ""
            cunny_asset_name = str(chosen_cunny.get("name", "")) if chosen_cunny else ""

            has_plugin_update = bool(latest and _is_newer_version(latest, current))
            has_cunny_update = bool(
                cunny_installed
                and cunny_download_url
                and latest
                and not _is_newer_version(current, latest)
                and _is_newer_version(latest, cunny_version or current)
            )
            has_update = has_plugin_update or has_cunny_update
            return {
                "ok": True,
                "currentVersion": current,
                "latestVersion": latest,
                "hasUpdate": has_update,
                "hasPluginUpdate": has_plugin_update,
                "downloadUrl": download_url,
                "assetName": asset_name,
                "cunnyInstalled": cunny_installed,
                "cunnyVersion": cunny_version,
                "hasCunnyUpdate": has_cunny_update,
                "cunnyDownloadUrl": cunny_download_url,
                "cunnyAssetName": cunny_asset_name,
                "releaseNotes": str(release.get("body", "")).strip(),
                "releaseUrl": str(release.get("html_url", "")),
                "error": "",
            }
        except Exception as e:
            decky.logger.error(f"check_plugin_update failed: {e}")
            return {
                "ok": False,
                "currentVersion": current,
                "latestVersion": "",
                "hasUpdate": False,
                "hasPluginUpdate": False,
                "downloadUrl": "",
                "assetName": "",
                "cunnyInstalled": cunny_installed,
                "cunnyVersion": cunny_version,
                "hasCunnyUpdate": False,
                "cunnyDownloadUrl": "",
                "cunnyAssetName": "",
                "releaseNotes": "",
                "releaseUrl": "",
                "error": str(e),
            }

    async def update_cunny_runtime(self, download_url: str, version: str = "") -> dict:
        if not _is_allowed_update_url(download_url):
            return {"ok": False, "version": "", "error": "Invalid CuNNy update URL"}

        staging = os.path.join(decky.DECKY_USER_HOME, ".cache", "galgame-cunny-runtime-update")
        url_name = urllib.parse.unquote(urllib.parse.urlparse(download_url).path.rsplit("/", 1)[-1])
        if not url_name.lower().endswith(ARCHIVE_EXTS):
            url_name = "CuNNy-4x16-NVL.tar.gz"
        archive_path = os.path.join(staging, url_name)

        try:
            if os.path.exists(staging):
                shutil.rmtree(staging)
            os.makedirs(staging, exist_ok=True)

            _http_download_file(download_url, archive_path)
            res = await self._install_cunny_archive(archive_path, version=version)
            if res.get("ok"):
                installed_ver = res.get("version", version.strip().lstrip("vV"))
                decky.logger.info(f"CuNNy runtime updated to version {installed_ver}")
                return {"ok": True, "version": installed_ver, "error": ""}
            return {"ok": False, "version": "", "error": res.get("error", "Failed to install CuNNy runtime")}
        except Exception as e:
            decky.logger.error(f"update_cunny_runtime failed: {e}")
            return {"ok": False, "version": "", "error": str(e)}
        finally:
            if os.path.exists(staging):
                shutil.rmtree(staging, ignore_errors=True)

    async def update_plugin(self, download_url: str) -> dict:
        if not _is_allowed_update_url(download_url):
            return {"ok": False, "version": "", "error": "Invalid update URL"}

        staging = os.path.join(decky.DECKY_USER_HOME, ".cache", "galgame-cunny-plugin-update")
        zip_path = os.path.join(staging, "plugin_update.zip")
        extract_dir = os.path.join(staging, "extracted")

        try:
            if os.path.exists(staging):
                shutil.rmtree(staging)
            os.makedirs(extract_dir, exist_ok=True)

            _http_download_file(download_url, zip_path)
            _extract_archive(zip_path, extract_dir)

            src_root = _find_plugin_root(extract_dir)
            if not src_root:
                return {
                    "ok": False,
                    "version": "",
                    "error": "Invalid plugin package: missing plugin.json or main.py",
                }

            plugin_dir = decky.DECKY_PLUGIN_DIR
            try:
                st = os.stat(plugin_dir)
                dir_uid, dir_gid = st.st_uid, st.st_gid
            except OSError:
                dir_uid, dir_gid = 0, 0

            new_dist = os.path.join(src_root, "dist")
            old_dist = os.path.join(plugin_dir, "dist")
            if os.path.isdir(new_dist) and os.path.isdir(old_dist):
                shutil.rmtree(old_dist, ignore_errors=True)

            for entry in os.listdir(src_root):
                if entry in (".git", "__pycache__", ".DS_Store"):
                    continue
                sp = os.path.join(src_root, entry)
                dp = os.path.join(plugin_dir, entry)
                if os.path.isdir(sp):
                    shutil.copytree(sp, dp, dirs_exist_ok=True, symlinks=True)
                    _chown_tree(dp, dir_uid, dir_gid)
                else:
                    shutil.copy2(sp, dp)
                    try:
                        os.lchown(dp, dir_uid, dir_gid)
                    except OSError:
                        pass

            new_version = _get_local_plugin_version()
            decky.logger.info(f"Plugin updated to version {new_version}")
            return {"ok": True, "version": new_version, "error": ""}
        except Exception as e:
            decky.logger.error(f"update_plugin failed: {e}")
            return {"ok": False, "version": "", "error": str(e)}
        finally:
            if os.path.exists(staging):
                shutil.rmtree(staging, ignore_errors=True)

    async def reload_plugin(self) -> dict:
        try:
            if shutil.which("systemctl"):
                subprocess.Popen(
                    ["sh", "-c", "sleep 1.2 && systemctl restart plugin_loader.service"],
                    start_new_session=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                return {"ok": True, "restarting": True, "error": ""}
            return {"ok": True, "restarting": False, "error": ""}
        except Exception as e:
            decky.logger.error(f"reload_plugin failed: {e}")
            return {"ok": False, "restarting": False, "error": str(e)}

    async def detect_game_engine(self, appid: str) -> dict:
        try:
            game_dir, primary_exe = _find_game_location(str(appid))
            if not game_dir:
                return {"found": False, "engine": "", "dx": "", "recommendWineD3D": False}
            return _detect_engine_and_dx(game_dir, primary_exe)
        except Exception as e:
            decky.logger.error(f"detect_game_engine failed: {e}")
            return {"found": False, "engine": "", "dx": "", "recommendWineD3D": False}

    def _read_json(self, path: str, fallback: dict) -> dict:
        if not os.path.isfile(path):
            return dict(fallback)
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    return data
        except Exception as e:
            decky.logger.error(f"Failed to read {path}: {e}")
        return dict(fallback)

    def _write_json(self, path: str, data: dict):
        os.makedirs(decky.DECKY_PLUGIN_SETTINGS_DIR, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    async def load_settings(self) -> dict:
        data = self._read_json(SETTINGS_FILE, DEFAULT_SETTINGS)
        defaults = dict(DEFAULT_SETTINGS["defaults"])
        if isinstance(data.get("defaults"), dict):
            defaults.update(data["defaults"])
        return {
            "selectedColId": data.get("selectedColId", DEFAULT_SETTINGS["selectedColId"]),
            "selectedAppId": data.get("selectedAppId", DEFAULT_SETTINGS["selectedAppId"]),
            "defaults": defaults,
        }

    async def save_settings(self, settings: dict) -> bool:
        if not isinstance(settings, dict):
            return False
        self._write_json(SETTINGS_FILE, settings)
        return True

    async def save_backup(self, appid: str, original_cmd: str) -> bool:
        backups = self._read_json(BACKUP_FILE, {})
        if appid not in backups and "cunny-run" not in original_cmd:
            backups[appid] = original_cmd
            self._write_json(BACKUP_FILE, backups)
        return True

    async def get_backup(self, appid: str) -> str:
        backups = self._read_json(BACKUP_FILE, {})
        return backups.get(appid, "")

    async def clear_backup(self, appid: str) -> bool:
        backups = self._read_json(BACKUP_FILE, {})
        if appid in backups:
            del backups[appid]
            self._write_json(BACKUP_FILE, backups)
        return True
