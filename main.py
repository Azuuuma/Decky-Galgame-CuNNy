import asyncio
import hashlib
import json
import os
import re
import shutil
import ssl
import stat
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
import decky

_PLUGIN_BIN_DIR = os.path.join(decky.DECKY_PLUGIN_DIR, "bin")
if _PLUGIN_BIN_DIR not in sys.path:
    sys.path.insert(0, _PLUGIN_BIN_DIR)

import cunny_resolve as resolver

# =============================================================================
# 1. Configuration & Constants
# =============================================================================

BACKUP_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "launch_backups.json")
SETTINGS_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "settings.json")
UPDATE_CACHE_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "update_cache.json")
LEGACY_PLUGIN_NAMES = ("CuNNy-4x16-NVL",)

GITHUB_REPO = "Azuuuma/Decky-Galgame-CuNNy"
GITHUB_LATEST_RELEASE_URL = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
DEFAULT_PLUGIN_ASSET_NAME = "Decky-Galgame-CuNNy.zip"
AUTO_CHECK_COOLDOWN_SEC = 3 * 60 * 60
MANUAL_CHECK_COOLDOWN_SEC = 30
RATE_LIMIT_BACKOFF_SEC = 15 * 60
ALLOWED_UPDATE_URL_PREFIXES = (
    f"https://github.com/{GITHUB_REPO}/",
    "https://objects.githubusercontent.com/",
    "https://release-assets.githubusercontent.com/",
)

ARCHIVE_EXTS = (".zip",)
BUNDLED_RUNTIME_FILES = ("cunny-run", "gamescope-cunny", "cunny_resolve.py")
BUNDLED_EXEC_FILES = frozenset(("cunny-run", "gamescope-cunny"))

DEFAULT_SETTINGS = {
    "selectedAppId": None,
    "nonGameAppIds": [],
    "defaults": {
        "model": "4x16-NVL",
        "nestedRes": "720P",
        "lang": "",
        "fpsLimit": "60",
        "useWineD3D": False,
    },
}


# =============================================================================
# 2. Filesystem, Archive & HTTP Utilities
# =============================================================================


def _is_allowed_update_url(url: str) -> bool:
    if not url:
        return False
    low = url.lower()
    return low.startswith(tuple(p.lower() for p in ALLOWED_UPDATE_URL_PREFIXES))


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


def _extract_archive(archive_path: str, staging_dir: str):
    real_staging = os.path.realpath(staging_dir)
    with zipfile.ZipFile(archive_path, "r") as zf:
        for info in zf.infolist():
            dest_path = os.path.realpath(os.path.join(real_staging, info.filename))
            if os.path.commonpath([real_staging, dest_path]) != real_staging:
                raise ValueError(f"Unsafe archive entry path: {info.filename}")
            unix_mode = info.external_attr >> 16
            if unix_mode and stat.S_ISLNK(unix_mode):
                raise ValueError(f"Symlink entries are not permitted in plugin archive: {info.filename}")
        if shutil.which("unzip"):
            subprocess.run(["unzip", "-oq", archive_path, "-d", staging_dir], check=True)
            return
        for info in zf.infolist():
            extracted = zf.extract(info, staging_dir)
            unix_mode = info.external_attr >> 16
            if unix_mode:
                perms = stat.S_IMODE(unix_mode)
                if perms:
                    try:
                        os.chmod(extracted, perms)
                    except OSError:
                        pass


def _unwrap_single_dir(staging_dir: str) -> str:
    entries = [e for e in os.listdir(staging_dir) if not e.startswith(".")]
    if len(entries) == 1:
        cand = os.path.join(staging_dir, entries[0])
        if os.path.isdir(cand):
            return cand
    return staging_dir


def _file_sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def _can_user_access(path: str, uid: int, gid: int, need_read: bool = True, need_exec: bool = True) -> bool:
    try:
        st = os.stat(path)
    except OSError:
        return False
    mode = st.st_mode
    if st.st_uid == uid:
        r_bit, x_bit = stat.S_IRUSR, stat.S_IXUSR
    elif st.st_gid == gid:
        r_bit, x_bit = stat.S_IRGRP, stat.S_IXGRP
    else:
        r_bit, x_bit = stat.S_IROTH, stat.S_IXOTH
    if need_read and not (mode & r_bit):
        return False
    if need_exec and not (mode & x_bit):
        return False
    return True


def _is_dir_traversable(target_dir: str, uid: int, gid: int) -> bool:
    cur = os.path.abspath(target_dir)
    home = os.path.abspath(decky.DECKY_USER_HOME)
    while True:
        if not _can_user_access(cur, uid, gid, need_read=False, need_exec=True):
            return False
        if cur == home or cur == os.path.dirname(cur):
            break
        cur = os.path.dirname(cur)
    return True


def _atomic_install_file(src_path: str, dst_path: str, mode: int, uid: int, gid: int, is_root: bool):
    dst_dir = os.path.dirname(dst_path)
    os.makedirs(dst_dir, exist_ok=True)
    tmp_path = f"{dst_path}.tmp.{os.getpid()}"
    try:
        shutil.copyfile(src_path, tmp_path)
        os.chmod(tmp_path, mode)
        if is_root:
            try:
                os.lchown(tmp_path, uid, gid)
            except OSError:
                pass
        os.replace(tmp_path, dst_path)
    except PermissionError:
        # Non-root Decky Loader v4 owns the plugin root directory as root:root 0755
        # while existing files are deck:deck writable; fall back to in-place overwrite.
        if os.path.isfile(dst_path) and not os.path.islink(dst_path):
            with open(src_path, "rb") as fsrc, open(dst_path, "wb") as fdst:
                shutil.copyfileobj(fsrc, fdst)
            try:
                os.chmod(dst_path, mode)
            except OSError:
                pass
        else:
            raise
    finally:
        if os.path.lexists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


def _copy_tree_safe(
    src_dir: str,
    dst_dir: str,
    is_root: bool,
    dir_uid: int,
    dir_gid: int,
    exec_names: frozenset = frozenset(),
):
    os.makedirs(dst_dir, exist_ok=True)
    if is_root:
        try:
            os.chown(dst_dir, dir_uid, dir_gid)
        except OSError:
            pass
    for root, dirs, files in os.walk(src_dir):
        rel = os.path.relpath(root, src_dir)
        target_dir = dst_dir if rel == "." else os.path.join(dst_dir, rel)
        os.makedirs(target_dir, exist_ok=True)
        if is_root:
            try:
                os.chown(target_dir, dir_uid, dir_gid)
            except OSError:
                pass
        for d in dirs:
            dp = os.path.join(target_dir, d)
            os.makedirs(dp, exist_ok=True)
            if is_root:
                try:
                    os.chown(dp, dir_uid, dir_gid)
                except OSError:
                    pass
        for fn in files:
            sp = os.path.join(root, fn)
            dp = os.path.join(target_dir, fn)
            if os.path.islink(sp):
                if os.path.lexists(dp):
                    os.unlink(dp)
                os.symlink(os.readlink(sp), dp)
                if is_root:
                    try:
                        os.lchown(dp, dir_uid, dir_gid)
                    except OSError:
                        pass
            else:
                src_mode = stat.S_IMODE(os.stat(sp).st_mode)
                if exec_names:
                    target_mode = 0o755 if fn in exec_names else 0o644
                else:
                    target_mode = src_mode | 0o644
                _atomic_install_file(sp, dp, target_mode, dir_uid, dir_gid, is_root)


def _format_launch_path(path: str) -> str:
    if not path:
        return ""
    home = decky.DECKY_USER_HOME.rstrip("/")
    prefix = home + "/"
    if path.startswith(prefix) and not re.search(r"\s", path):
        return "~/" + path[len(prefix) :]
    return path


def _ensure_bundled_runtime() -> dict:
    """Resolve and verify built-in runtime executables and helper scripts inside bin/."""
    bundled_dir = os.path.join(decky.DECKY_PLUGIN_DIR, "bin")
    bundled_files = {name: os.path.join(bundled_dir, name) for name in BUNDLED_RUNTIME_FILES}
    bundled_run = bundled_files["cunny-run"]
    bundled_gs = bundled_files["gamescope-cunny"]

    if not all(os.path.isfile(fp) for fp in bundled_files.values()):
        return {
            "cunny_run": os.path.isfile(bundled_run),
            "gamescope_bin": os.path.isfile(bundled_gs),
            "cunny_path": "",
        }

    uid, gid = _get_user_ids()
    is_root = os.geteuid() == 0

    for name, fp in bundled_files.items():
        need_exec = name != "cunny_resolve.py"
        if not _can_user_access(fp, uid, gid, need_read=True, need_exec=need_exec):
            try:
                os.chmod(fp, 0o755 if need_exec else 0o644)
            except OSError:
                pass

    if _is_dir_traversable(bundled_dir, uid, gid) and all(
        _can_user_access(fp, uid, gid, need_read=True, need_exec=(name != "cunny_resolve.py"))
        for name, fp in bundled_files.items()
    ):
        return {
            "cunny_run": True,
            "gamescope_bin": True,
            "cunny_path": _format_launch_path(bundled_run),
        }

    # Fallback: if plugin directory is read-only without +x bits, sync runtime files to runtime data dir
    runtime_root = getattr(decky, "DECKY_PLUGIN_RUNTIME_DIR", "") or os.path.join(
        decky.DECKY_USER_HOME,
        "homebrew",
        "data",
        os.path.basename(decky.DECKY_PLUGIN_DIR) or "Decky-Galgame-CuNNy",
    )
    runtime_bin = os.path.join(runtime_root, "bin")
    try:
        os.makedirs(runtime_bin, exist_ok=True)
        if is_root:
            _chown_tree(runtime_root, uid, gid)
        for name, src_fp in bundled_files.items():
            dst_fp = os.path.join(runtime_bin, name)
            need_exec = name != "cunny_resolve.py"
            target_mode = 0o755 if need_exec else 0o644
            need_copy = (
                not os.path.isfile(dst_fp)
                or os.path.getsize(dst_fp) != os.path.getsize(src_fp)
                or _file_sha256(dst_fp) != _file_sha256(src_fp)
                or not _can_user_access(dst_fp, uid, gid, need_read=True, need_exec=need_exec)
            )
            if need_copy:
                _atomic_install_file(src_fp, dst_fp, target_mode, uid, gid, is_root)

        dst_run = os.path.join(runtime_bin, "cunny-run")
        dst_gs = os.path.join(runtime_bin, "gamescope-cunny")
        dst_res = os.path.join(runtime_bin, "cunny_resolve.py")
        run_ok = _can_user_access(dst_run, uid, gid, need_read=True, need_exec=True)
        gs_ok = _can_user_access(dst_gs, uid, gid, need_read=True, need_exec=True)
        res_ok = _can_user_access(dst_res, uid, gid, need_read=True, need_exec=False)
        return {
            "cunny_run": run_ok and res_ok,
            "gamescope_bin": gs_ok,
            "cunny_path": _format_launch_path(dst_run) if (run_ok and gs_ok and res_ok) else "",
        }
    except Exception as e:
        decky.logger.error(f"Failed to prepare bundled CuNNy runtime: {e}")
        return {
            "cunny_run": False,
            "gamescope_bin": False,
            "cunny_path": "",
        }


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


class _RateLimitError(RuntimeError):
    """Raised when GitHub returns HTTP 429 or a rate-limit HTTP 403."""


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _http_head_probe(url: str) -> tuple:
    """Send a single 0-byte HEAD request without following redirects.

    Returns (status_code, location_header).
    """
    if shutil.which("curl"):
        res = subprocess.run(
            [
                "curl",
                "-sS",
                "-I",
                "--connect-timeout",
                "15",
                "--max-time",
                "20",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                url,
            ],
            capture_output=True,
            text=True,
        )
        if res.returncode != 0:
            err = (res.stderr or "").strip() or f"curl exit {res.returncode}"
            raise RuntimeError(f"Network error: {err}")
        status = 0
        location = ""
        for line in res.stdout.splitlines():
            line_s = line.strip()
            if not line_s:
                continue
            if line_s.upper().startswith("HTTP/"):
                parts = line_s.split()
                if len(parts) >= 2 and parts[1].isdigit():
                    status = int(parts[1])
            elif ":" in line_s:
                k, v = line_s.split(":", 1)
                if k.strip().lower() == "location":
                    location = v.strip()
        return status, location

    opener = urllib.request.build_opener(
        urllib.request.HTTPSHandler(context=_build_ssl_context()),
        _NoRedirectHandler(),
    )
    req = urllib.request.Request(
        url, method="HEAD", headers={"User-Agent": "Decky-Galgame-CuNNy"}
    )
    try:
        with opener.open(req, timeout=20) as resp:
            return resp.getcode(), resp.headers.get("Location", "")
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get("Location", "")


def _http_get_text(url: str) -> str:
    if shutil.which("curl"):
        res = subprocess.run(
            [
                "curl",
                "-sSL",
                "--connect-timeout",
                "15",
                "--max-time",
                "30",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                "-w",
                "\n%{http_code}",
                url,
            ],
            capture_output=True,
            text=True,
        )
        if res.returncode != 0:
            err = (res.stderr or "").strip() or f"curl exit {res.returncode}"
            raise RuntimeError(f"Network error: {err}")
        body, _, code_str = res.stdout.rpartition("\n")
        status = int(code_str.strip()) if code_str.strip().isdigit() else 0
        if status == 429 or (status == 403 and "rate limit" in body.lower()):
            raise _RateLimitError(f"GitHub rate limit reached (HTTP {status}), please try again later")
        if status < 200 or status >= 300:
            raise RuntimeError(f"HTTP {status} while fetching {url}")
        return body

    req = urllib.request.Request(url, headers={"User-Agent": "Decky-Galgame-CuNNy"})
    try:
        with urllib.request.urlopen(req, timeout=30, context=_build_ssl_context()) as resp:
            return resp.read().decode("utf-8", errors="ignore")
    except urllib.error.HTTPError as e:
        if e.code == 429 or e.code == 403:
            raise _RateLimitError(f"GitHub rate limit reached (HTTP {e.code}), please try again later") from e
        raise RuntimeError(f"HTTP {e.code} while fetching {url}") from e


def _fetch_latest_release_via_web(current_version: str = "") -> dict:
    latest_url = f"https://github.com/{GITHUB_REPO}/releases/latest"
    status, location = _http_head_probe(latest_url)
    if status == 429 or status == 403:
        raise _RateLimitError(f"GitHub rate limit reached (HTTP {status}), please try again later")
    if status not in (301, 302, 303, 307, 308) or not location:
        raise RuntimeError(f"Unexpected response (HTTP {status}) from {latest_url}")

    final_url = urllib.parse.urljoin(latest_url, location)
    m = re.search(r"/releases/tag/([^/?#]+)", final_url)
    if not m:
        raise RuntimeError(f"No latest release tag found at {final_url}")
    tag = urllib.parse.unquote(m.group(1))
    latest = tag.lstrip("vV") or tag

    # Stop after a single 0-byte HEAD request when already up to date.
    if current_version and not _is_newer_version(latest, current_version):
        return {
            "tag_name": tag,
            "assets": [],
            "body": "",
            "html_url": final_url,
        }

    # Probe the canonical direct ZIP URL with HEAD before scraping expanded_assets HTML.
    quoted_tag = urllib.parse.quote(tag, safe="")
    direct_url = (
        f"https://github.com/{GITHUB_REPO}/releases/download/"
        f"{quoted_tag}/{DEFAULT_PLUGIN_ASSET_NAME}"
    )
    try:
        d_status, _ = _http_head_probe(direct_url)
        if d_status in (200, 301, 302, 303, 307, 308):
            return {
                "tag_name": tag,
                "assets": [
                    {
                        "name": DEFAULT_PLUGIN_ASSET_NAME,
                        "browser_download_url": direct_url,
                    }
                ],
                "body": "",
                "html_url": final_url,
            }
    except _RateLimitError:
        raise
    except Exception:
        pass

    assets_url = f"https://github.com/{GITHUB_REPO}/releases/expanded_assets/{quoted_tag}"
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
        assets.append(
            {
                "name": name,
                "browser_download_url": f"https://github.com{rel}",
            }
        )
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
                "-sSL",
                "--connect-timeout",
                "15",
                "--max-time",
                "30",
                "-H",
                "Accept: application/vnd.github+json",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                "-w",
                "\n%{http_code}",
                url,
            ],
            capture_output=True,
            text=True,
        )
        if res.returncode != 0:
            err = (res.stderr or "").strip() or f"curl exit {res.returncode}"
            raise RuntimeError(f"Network error: {err}")
        body, _, code_str = res.stdout.rpartition("\n")
        status = int(code_str.strip()) if code_str.strip().isdigit() else 0
        if status == 429 or (status == 403 and "rate limit" in body.lower()):
            raise _RateLimitError(f"GitHub API rate limit reached (HTTP {status}), please try again later")
        if status < 200 or status >= 300:
            raise RuntimeError(f"GitHub API returned HTTP {status}")
        return json.loads(body)

    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "User-Agent": "Decky-Galgame-CuNNy",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=30, context=_build_ssl_context()) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        if e.code == 429 or e.code == 403:
            raise _RateLimitError(f"GitHub API rate limit reached (HTTP {e.code}), please try again later") from e
        raise RuntimeError(f"GitHub API returned HTTP {e.code}") from e


def _fetch_latest_release(current_version: str = "") -> dict:
    try:
        return _fetch_latest_release_via_web(current_version)
    except _RateLimitError:
        raise
    except Exception:
        return _http_get_json(GITHUB_LATEST_RELEASE_URL)


def _select_plugin_asset(assets: list):
    for pred in (
        lambda low: low.endswith(".zip") and "decky" in low,
        lambda low: low.endswith(".zip") and "4x16" not in low,
        lambda low: low.endswith(".zip"),
    ):
        for asset in assets:
            low = str(asset.get("name", "")).lower()
            if pred(low):
                return asset
    return None


def _http_download_file(url: str, dest_path: str):
    if shutil.which("curl"):
        res = subprocess.run(
            [
                "curl",
                "-sSL",
                "--connect-timeout",
                "15",
                "--max-time",
                "120",
                "-H",
                "User-Agent: Decky-Galgame-CuNNy",
                "-w",
                "%{http_code}",
                "-o",
                dest_path,
                url,
            ],
            capture_output=True,
            text=True,
        )
        status_str = (res.stdout or "").strip()
        status = int(status_str) if status_str.isdigit() else 0
        if res.returncode != 0:
            err = (res.stderr or "").strip() or f"curl exit {res.returncode}"
            raise RuntimeError(f"Download failed: {err}")
        if status == 429 or status == 403:
            raise _RateLimitError(f"GitHub rate limit reached (HTTP {status}), please try again later")
        if status < 200 or status >= 300:
            raise RuntimeError(f"Download failed (HTTP {status})")
        return

    req = urllib.request.Request(url, headers={"User-Agent": "Decky-Galgame-CuNNy"})
    try:
        with urllib.request.urlopen(req, timeout=120, context=_build_ssl_context()) as resp:
            with open(dest_path, "wb") as f:
                shutil.copyfileobj(resp, f)
    except urllib.error.HTTPError as e:
        if e.code == 429 or e.code == 403:
            raise _RateLimitError(f"GitHub rate limit reached (HTTP {e.code}), please try again later") from e
        raise RuntimeError(f"Download failed (HTTP {e.code})") from e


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


def _migrate_legacy_settings():
    target_dir = getattr(decky, "DECKY_PLUGIN_SETTINGS_DIR", "")
    if not target_dir:
        return
    os.makedirs(target_dir, exist_ok=True)
    target_real = os.path.abspath(target_dir)
    settings_parent = os.path.dirname(target_real)
    if not settings_parent or not os.path.isdir(settings_parent):
        return

    for legacy_name in LEGACY_PLUGIN_NAMES:
        legacy_dir = os.path.abspath(os.path.join(settings_parent, legacy_name))
        if legacy_dir == target_real or not os.path.isdir(legacy_dir):
            continue
        for filename in ("settings.json", "launch_backups.json"):
            src = os.path.join(legacy_dir, filename)
            dst = os.path.join(target_dir, filename)
            if os.path.isfile(src) and not os.path.exists(dst):
                try:
                    shutil.copy2(src, dst)
                    decky.logger.info(
                        f"Migrated legacy {filename} from {legacy_name} to {target_dir}"
                    )
                except Exception as e:
                    decky.logger.warning(
                        f"Failed to migrate legacy {filename} from {legacy_dir}: {e}"
                    )


# =============================================================================
# 3. Decky Plugin Class
# =============================================================================


class Plugin:
    async def _main(self):
        os.makedirs(decky.DECKY_PLUGIN_SETTINGS_DIR, exist_ok=True)
        _migrate_legacy_settings()
        env_status = _ensure_bundled_runtime()
        decky.logger.info(
            f"Galgame-CuNNy plugin loaded. Settings: {SETTINGS_FILE}, Runtime: {env_status.get('cunny_path') or 'missing'}"
        )

    async def _unload(self):
        decky.logger.info("Galgame-CuNNy plugin unloaded.")

    async def check_cunny_env(self) -> dict:
        return _ensure_bundled_runtime()

    async def get_installed_games(self) -> list:
        try:
            return resolver.scan_installed_games(decky.DECKY_USER_HOME)
        except Exception as e:
            decky.logger.error(f"get_installed_games failed: {e}")
            return []

    async def check_plugin_update(self, force: bool = False) -> dict:
        current = _get_local_plugin_version()
        now = time.time()
        cache = self._read_json(UPDATE_CACHE_FILE, {})
        cached_res = cache.get("result") if isinstance(cache.get("result"), dict) else None
        checked_at = float(cache.get("checkedAt", 0) or 0)
        backoff_until = float(cache.get("backoffUntil", 0) or 0)

        def _reuse_cached():
            if not cached_res or not cached_res.get("ok"):
                return None
            latest = str(cached_res.get("latestVersion", "")).strip()
            has_update = bool(latest and _is_newer_version(latest, current))
            download_url = str(cached_res.get("downloadUrl", ""))
            # If a newer version is indicated but no download URL was cached, refetch.
            if has_update and not download_url:
                return None
            return {
                "ok": True,
                "currentVersion": current,
                "latestVersion": latest,
                "hasUpdate": has_update,
                "downloadUrl": download_url if has_update else "",
                "assetName": str(cached_res.get("assetName", "")) if has_update else "",
                "releaseNotes": str(cached_res.get("releaseNotes", "")),
                "releaseUrl": str(cached_res.get("releaseUrl", "")),
                "error": "",
            }

        cooldown = MANUAL_CHECK_COOLDOWN_SEC if force else AUTO_CHECK_COOLDOWN_SEC
        if checked_at > 0 and (now - checked_at) < cooldown:
            reused = _reuse_cached()
            if reused is not None:
                return reused

        if not force and now < backoff_until:
            reused = _reuse_cached()
            if reused is not None:
                return reused
            return {
                "ok": False,
                "currentVersion": current,
                "latestVersion": "",
                "hasUpdate": False,
                "downloadUrl": "",
                "assetName": "",
                "releaseNotes": "",
                "releaseUrl": "",
                "error": "GitHub rate limit backoff active, please try again later",
            }

        try:
            release = await asyncio.to_thread(_fetch_latest_release, current)
            tag = str(release.get("tag_name", "")).strip()
            latest = tag.lstrip("vV") or tag
            assets = release.get("assets") or []

            chosen_plugin = _select_plugin_asset(assets)
            download_url = str(chosen_plugin.get("browser_download_url", "")) if chosen_plugin else ""
            asset_name = str(chosen_plugin.get("name", "")) if chosen_plugin else ""
            has_update = bool(latest and _is_newer_version(latest, current))
            result = {
                "ok": True,
                "currentVersion": current,
                "latestVersion": latest,
                "hasUpdate": has_update,
                "downloadUrl": download_url,
                "assetName": asset_name,
                "releaseNotes": str(release.get("body", "")).strip(),
                "releaseUrl": str(release.get("html_url", "")),
                "error": "",
            }
            try:
                self._write_json(
                    UPDATE_CACHE_FILE,
                    {
                        "checkedAt": now,
                        "backoffUntil": 0,
                        "result": result,
                    },
                )
            except Exception:
                pass
            return result
        except _RateLimitError as e:
            decky.logger.warning(f"check_plugin_update rate-limited: {e}")
            try:
                self._write_json(
                    UPDATE_CACHE_FILE,
                    {
                        "checkedAt": checked_at,
                        "backoffUntil": now + RATE_LIMIT_BACKOFF_SEC,
                        "result": cached_res or {},
                    },
                )
            except Exception:
                pass
            return {
                "ok": False,
                "currentVersion": current,
                "latestVersion": "",
                "hasUpdate": False,
                "downloadUrl": "",
                "assetName": "",
                "releaseNotes": "",
                "releaseUrl": "",
                "error": str(e),
            }
        except Exception as e:
            decky.logger.error(f"check_plugin_update failed: {e}")
            return {
                "ok": False,
                "currentVersion": current,
                "latestVersion": "",
                "hasUpdate": False,
                "downloadUrl": "",
                "assetName": "",
                "releaseNotes": "",
                "releaseUrl": "",
                "error": str(e),
            }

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

            await asyncio.to_thread(_http_download_file, download_url, zip_path)
            _extract_archive(zip_path, extract_dir)

            src_root = _find_plugin_root(extract_dir)
            if not src_root:
                return {
                    "ok": False,
                    "version": "",
                    "error": "Invalid plugin package: missing plugin.json or main.py",
                }

            plugin_dir = decky.DECKY_PLUGIN_DIR
            is_root = os.geteuid() == 0
            try:
                file_uid, file_gid = _get_user_ids()
            except OSError:
                file_uid, file_gid = 0, 0
            try:
                st = os.stat(plugin_dir)
                meta_uid, meta_gid = st.st_uid, st.st_gid
            except OSError:
                meta_uid, meta_gid = 0, 0

            critical_entries = {"main.py", "package.json", "dist", "bin"}
            for entry in os.listdir(src_root):
                if entry in (".git", "__pycache__", ".DS_Store", "node_modules"):
                    continue
                sp = os.path.join(src_root, entry)
                dp = os.path.join(plugin_dir, entry)

                if entry == "plugin.json" and os.path.isfile(dp):
                    try:
                        with open(sp, "rb") as f1, open(dp, "rb") as f2:
                            if f1.read() == f2.read():
                                continue
                    except OSError:
                        pass

                if entry == "dist" and os.path.isdir(sp) and os.path.isdir(dp):
                    for child in os.listdir(dp):
                        cp = os.path.join(dp, child)
                        try:
                            if os.path.isdir(cp) and not os.path.islink(cp):
                                shutil.rmtree(cp, ignore_errors=True)
                            else:
                                os.remove(cp)
                        except OSError:
                            pass

                try:
                    if os.path.isdir(sp):
                        _copy_tree_safe(
                            sp,
                            dp,
                            is_root=is_root,
                            dir_uid=file_uid,
                            dir_gid=file_gid,
                            exec_names=BUNDLED_EXEC_FILES if entry == "bin" else frozenset(),
                        )
                    else:
                        src_mode = stat.S_IMODE(os.stat(sp).st_mode) | 0o644
                        target_uid = meta_uid if entry == "plugin.json" else file_uid
                        target_gid = meta_gid if entry == "plugin.json" else file_gid
                        _atomic_install_file(sp, dp, src_mode, target_uid, target_gid, is_root)
                except PermissionError:
                    if entry in critical_entries:
                        raise
                    decky.logger.warning(f"Skipping read-only entry during self-update: {entry}")

            _ensure_bundled_runtime()
            if os.path.lexists(UPDATE_CACHE_FILE):
                try:
                    os.unlink(UPDATE_CACHE_FILE)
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
            if os.geteuid() == 0 and shutil.which("systemctl"):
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
            appid_str = str(appid)
            game_dir, primary_exe = resolver.find_game_location(appid_str, decky.DECKY_USER_HOME)
            if not game_dir:
                return resolver.empty_detect_result()
            return resolver.detect_engine_and_dx(game_dir, primary_exe)
        except Exception as e:
            decky.logger.error(f"detect_game_engine failed: {e}")
            return resolver.empty_detect_result()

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
        try:
            os.chmod(decky.DECKY_PLUGIN_SETTINGS_DIR, 0o755)
        except OSError:
            pass
        tmp_path = f"{path}.tmp.{os.getpid()}"
        try:
            with open(tmp_path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            try:
                os.chmod(tmp_path, 0o644)
                if os.geteuid() == 0:
                    uid, gid = _get_user_ids()
                    os.lchown(tmp_path, uid, gid)
            except OSError:
                pass
            os.replace(tmp_path, path)
        finally:
            if os.path.lexists(tmp_path):
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass

    async def load_settings(self) -> dict:
        data = self._read_json(SETTINGS_FILE, DEFAULT_SETTINGS)
        defaults = dict(DEFAULT_SETTINGS["defaults"])
        if isinstance(data.get("defaults"), dict):
            for key in defaults:
                if key in data["defaults"]:
                    defaults[key] = data["defaults"][key]
        if not defaults.get("model"):
            defaults["model"] = DEFAULT_SETTINGS["defaults"]["model"]
        raw_non_games = data.get("nonGameAppIds")
        non_game_ids = []
        if isinstance(raw_non_games, list):
            seen = set()
            for item in raw_non_games:
                if isinstance(item, int) and not isinstance(item, bool):
                    if item not in seen:
                        seen.add(item)
                        non_game_ids.append(item)
                elif isinstance(item, str) and item.isdigit():
                    val = int(item)
                    if val not in seen:
                        seen.add(val)
                        non_game_ids.append(val)
        return {
            "selectedAppId": data.get("selectedAppId", DEFAULT_SETTINGS["selectedAppId"]),
            "nonGameAppIds": non_game_ids,
            "defaults": defaults,
        }

    async def save_settings(self, settings: dict) -> bool:
        if not isinstance(settings, dict):
            return False
        self._write_json(SETTINGS_FILE, settings)
        return True

    async def save_backup(self, appid: str, original_cmd: str) -> bool:
        key = str(appid)
        cmd = str(original_cmd or "")
        backups = self._read_json(BACKUP_FILE, {})
        if key not in backups and "cunny-run" not in cmd:
            backups[key] = cmd
            self._write_json(BACKUP_FILE, backups)
        return True

    async def get_backup(self, appid: str) -> str:
        backups = self._read_json(BACKUP_FILE, {})
        return backups.get(str(appid), "")

    async def get_all_backups(self) -> dict:
        return self._read_json(BACKUP_FILE, {})

    async def clear_backup(self, appid: str) -> bool:
        key = str(appid)
        backups = self._read_json(BACKUP_FILE, {})
        if key in backups:
            del backups[key]
            self._write_json(BACKUP_FILE, backups)
        return True

    async def clear_backups(self, appids: list) -> bool:
        if not isinstance(appids, list):
            return False
        backups = self._read_json(BACKUP_FILE, {})
        changed = False
        for appid in appids:
            key = str(appid)
            if key in backups:
                del backups[key]
                changed = True
        if changed:
            self._write_json(BACKUP_FILE, backups)
        return True
