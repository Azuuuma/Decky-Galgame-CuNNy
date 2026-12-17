import asyncio
import glob
import hashlib
import json
import os
import re
import shutil
import ssl
import stat
import subprocess
import urllib.parse
import urllib.request
import zipfile
import zlib
import decky

# =============================================================================
# 1. Configuration & Constants
# =============================================================================

BACKUP_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "launch_backups.json")
SETTINGS_FILE = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "settings.json")
LEGACY_PLUGIN_NAMES = ("CuNNy-4x16-NVL",)

GITHUB_REPO = "Azuuuma/Decky-Galgame-CuNNy"
GITHUB_LATEST_RELEASE_URL = f"https://api.github.com/repos/{GITHUB_REPO}/releases/latest"
ALLOWED_UPDATE_URL_PREFIXES = (
    f"https://github.com/{GITHUB_REPO}/",
    "https://objects.githubusercontent.com/",
    "https://release-assets.githubusercontent.com/",
)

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
    "nonGameAppIds": [],
    "defaults": {
        "model": "",
        "resolution": "1920 1080",
        "lang": "",
        "fpsLimit": "60",
        "useMangoHud": False,
        "useWineD3D": False,
    },
}

ARCHIVE_EXTS = (".zip",)

DX_REGEX = re.compile(
    rb"(?<![a-zA-Z0-9_])(ddraw|d3d8|d3dim700|d3dim|d3d9|d3dx9_\d+|d3d10|d3d11|d3d12|dxgi|opengl32|vulkan-1)\.dll",
    re.IGNORECASE,
)

SKIP_EXE_WORDS = (
    "unins",
    "setup",
    "config",
    "crash",
    "redist",
    "dxsetup",
    "vc_redist",
    "updater",
    "helper",
)

SKIP_DLL_PREFIXES = (
    "vcruntime",
    "msvcp",
    "msvcr",
    "ucrtbase",
    "api-ms-",
    "concrt",
    "vcomp",
    "steam_api",
    "d3dcompiler",
    "xaudio",
    "xinput",
    "x3daudio",
    "libogg",
    "libvorbis",
    "vorbis",
    "ogg",
    "avcodec",
    "avformat",
    "avutil",
    "swscale",
    "swresample",
    "libpng",
    "zlib",
    "libcurl",
    "libcrypto",
    "libssl",
    "openal",
    "fmod",
    "bass",
    "bink",
    "dbghelp",
    "symsrv",
    "icu",
    "qt5",
    "qt6",
    "ffmpeg",
)

ARCHIVE_SNIFF_EXTS = {
    ".pak",
    ".arc",
    ".dat",
    ".bin",
    ".pac",
    ".pck",
    ".pack",
    ".lib",
    ".xp3",
    ".rpa",
    ".pfs",
    ".ypf",
    ".cpz",
    ".afa",
    ".mpk",
    ".gxp",
    ".ykc",
    ".noa",
    ".lpk",
    ".iga",
    ".npa",
    ".alf",
    ".war",
    ".int",
    ".mrg",
    ".rgssad",
    ".rgss2a",
    ".rgss3a",
    ".vfs",
    ".aos",
    ".xfl",
    ".paz",
    ".fpk",
    ".odn",
    ".bun",
    ".dxa",
    ".alp",
    ".nsa",
    ".sar",
    ".pk",
    ".p",
}

MAX_ARCHIVE_SNIFF_FILES = 40

# =============================================================================
# 2. Engine Detection Rules (79), Archive Magic Signatures (36), Legacy Engines
# =============================================================================

LEGACY_ENGINES = {
    "AVG32",
    "rUGP",
    "RealLive",
    "Majiro",
    "SOFTPAL",
    "NScripter / ONScripter / Ponscripter",
    "LiveMaker",
    "LC-ScriptEngine",
    "Nexton LikeC",
    "ShiinaRio",
    "SystemNNN",
    "Silky's / AiWin",
    "Active Soft (AOS)",
    "F&C (FA2 / AdvWin32)",
    "C's ware",
    "Ivory / System-ε",
    "KID / SDR",
    "U-Me SOFT",
    "Studio e.go!",
    "Bruns",
    "Xuse",
    "GsWin / GSD",
    "Cyberworks / TinkerBell",
    "NekoSDK / NekoPack",
    "SoftHouseChara",
    "Tmr-Hiro",
    "SystemAoi",
    "Valkyria",
    "Selen / NekoNeko",
    "Interheart",
    "AIMS",
}

# Ordered from higher specificity to broader fallbacks (79 engines total)
ENGINE_RULES = (
    # --- Modern & Cross-Platform Engines (18) ---
    (
        "Light.vn",
        lambda n, e: (
            "lightvn.exe" in n
            or "light.vn.exe" in n
            or "vndat.pak" in n
            or "vndata.pak" in n
            or ".mcdat" in e
            or ".vndat" in e
            or any("lightvn" in x or "light_vn" in x for x in n)
            or (
                "config" in n
                and "settings.xml" in n
                and ("data" in n or "scripts" in n)
                and ("sdl2.dll" in n or "fmod.dll" in n or "fmodstudio.dll" in n or "liblightvn.so" in n)
            )
        ),
    ),
    (
        "Kirikiri SDL2",
        lambda n, e: (
            "krkrsdl2.exe" in n
            or "krkrsdl2" in n
            or any("krkrsdl2" in x for x in n)
            or (".xp3" in e and ("sdl2.dll" in n or "libsdl2-2.0.so.0" in n))
        ),
    ),
    (
        "Kirikiri Z",
        lambda n, e: (
            any("krkrz" in x for x in n)
            or "krkrz.cf" in n
            or (".xp3" in e and ("libegl.dll" in n or "libglesv2.dll" in n))
        ),
    ),
    (
        "Kirikiri 2",
        lambda n, e: (
            ".xp3" in e
            or "krmovie.dll" in n
            or "krflash.dll" in n
            or "krdevui.dll" in n
            or "config.tjs" in n
            or "startup.tjs" in n
            or any("krkr" in x for x in n)
        ),
    ),
    (
        "Artemis",
        lambda n, e: (
            ".pfs" in e
            or "pfs.hdr" in n
            or "artemis.ini" in n
            or any(re.match(r"^(?:root|patch)\.pfs(?:\.\d{3})?$", x) for x in n)
        ),
    ),
    (
        "Ren'Py",
        lambda n, e: (
            "renpy" in n
            or ".rpa" in e
            or ".rpyc" in e
            or "librenpy.so" in n
            or ("game" in n and ("gui.rpy" in n or "script.rpy" in n or "options.rpy" in n))
        ),
    ),
    (
        "Unity",
        lambda n, e: (
            "unityplayer.dll" in n
            or "unitycrashhandler64.exe" in n
            or "unitycrashhandler32.exe" in n
            or "libunity.so" in n
            or "unityplayer.so" in n
            or "il2cpp_data" in n
            or ("managed" in n and "unityengine.dll" in n)
        ),
    ),
    (
        "WebGAL",
        lambda n, e: (
            "webgal" in n
            or any("webgal" in x for x in n)
            or ("game" in n and "config.txt" in n and "scene" in n and "figure" in n and "background" in n)
        ),
    ),
    (
        "BKEngine",
        lambda n, e: (
            ".bkarc" in e
            or ".bkscr" in e
            or ".bkbin" in e
            or "bkengine.exe" in n
            or "bkengine.dll" in n
            or "main.bkscr" in n
            or any("bkengine" in x for x in n)
        ),
    ),
    (
        "Visual Novel Maker",
        lambda n, e: (
            "vnmake" in n
            or any("visualnovelmaker" in x for x in n)
            or ("data" in n and "resources" in n and "gsdata" in n)
            or ("nw.exe" in n and "data" in n and "summary.json" in n and "game.json" in n)
        ),
    ),
    (
        "Tyrano / NW.js",
        lambda n, e: (
            "tyrano" in n
            or "tyranoscript.js" in n
            or any("tyrano" in x for x in n)
            or ("nw.exe" in n and ("package.nw" in n or "nw.dll" in n or "nw_elf.dll" in n))
        ),
    ),
    (
        "WOLF RPG Editor",
        lambda n, e: (
            ".wolf" in e
            or "data.wolf" in n
            or "gamebasic.wolf" in n
            or "guru2.dll" in n
        ),
    ),
    (
        "SRPG Studio",
        lambda n, e: (
            "data.dts" in n
            or "runtime.rts" in n
            or any("srpgstudio" in x for x in n)
            or (".dts" in e and "game.ini" in n)
        ),
    ),
    (
        "RPG Maker",
        lambda n, e: (
            "rpg_rt.exe" in n
            or "game.rgssad" in n
            or "game.rgss2a" in n
            or "game.rgss3a" in n
            or any(x.startswith("rgss") and x.endswith(".dll") for x in n)
            or ("www" in n and "rpg_core.js" in n)
            or ("js" in n and ("rmmz_core.js" in n or "rpg_core.js" in n))
        ),
    ),
    (
        "Electron / HTML5 VN",
        lambda n, e: (
            ("resources" in n and ("app.asar" in n or "electron.asar" in n))
            or "electron.exe" in n
            or ("resources.pak" in n and "icudtl.dat" in n and ("index.html" in n or "app.asar" in n))
            or ("libffmpeg.so" in n and "chrome_100_percent.pak" in n)
        ),
    ),
    (
        "DxLib",
        lambda n, e: (
            ".dxa" in e
            or "dxlib.dll" in n
            or "dxlib_x64.dll" in n
            or any(x.startswith("dxlib") and x.endswith(".dll") for x in n)
        ),
    ),
    (
        "Godot",
        lambda n, e: (
            any("godot" in x for x in n)
            or "project.godot" in n
            or (".pck" in e and "godot.pck" in n)
        ),
    ),
    (
        "Unreal Engine",
        lambda n, e: (
            any(x.startswith("ue4") or x.startswith("ue5") for x in n)
            or ("engine" in n and "binaries" in n and (".pak" in e or ".ucas" in e or ".utoc" in e))
        ),
    ),
    # --- Mainstream & Classic Commercial Galgame Engines (61) ---
    (
        "SiglusEngine",
        lambda n, e: (
            "siglusengine.exe" in n
            or "siglusengine2.exe" in n
            or "scene.pck" in n
            or "gameexe.dat" in n
            or ".omv" in e
            or any(x.startswith("siglusengine") for x in n)
        ),
    ),
    (
        "RealLive",
        lambda n, e: (
            "reallive.exe" in n
            or "realliveen.exe" in n
            or "reallive_en.exe" in n
            or ".g00" in e
            or ".nwa" in e
            or ".ovk" in e
            or ".koe" in e
            or ("seen.txt" in n and ".pdt" not in e)
        ),
    ),
    (
        "AVG32",
        lambda n, e: (
            "avg32.exe" in n
            or "avg3216m.exe" in n
            or "avg3217m.exe" in n
            or any(x.startswith("avg32") and x.endswith(".exe") for x in n)
            or ".pdt" in e
            or ("gameexe.ini" in n and "pdt" in n)
        ),
    ),
    (
        "rUGP",
        lambda n, e: (
            "rugp.exe" in n
            or "univui.dll" in n
            or "vm60.dll" in n
            or ".rio" in e
            or ".r64" in e
            or ".r32" in e
            or any(x.startswith("rugp") for x in n)
            or any(x.startswith("muvluv") and x.endswith(".exe") for x in n)
        ),
    ),
    (
        "LucaSystem",
        lambda n, e: (
            ("files.pak" in n and "script.pak" in n)
            or any(ext in e for ext in (".cz0", ".cz1", ".cz2", ".cz3", ".cz4"))
            or "lucasystem.exe" in n
            or ("pak" in n and "info.txt" in n and "script.pak" in n)
        ),
    ),
    (
        "Leaf / Aquaplus",
        lambda n, e: (
            "wa2.exe" in n
            or ("bak.pak" in n and "char.pak" in n)
            or ("fnt.pak" in n and "scr.pak" in n)
            or ".lac" in e
            or ".lgf" in e
        ),
    ),
    (
        "BGI / Ethornell",
        lambda n, e: (
            "bgi.exe" in n
            or "bgi.gdb" in n
            or "sysgrp.arc" in n
            or "sysprg.arc" in n
            or "bgi.dll" in n
            or "ethornell.exe" in n
            or "data01000.arc" in n
            or "._bp" in e
        ),
    ),
    (
        "CatSystem2",
        lambda n, e: (
            "cs2.exe" in n
            or ".hg3" in e
            or ".hg2" in e
            or ".cst" in e
            or (".int" in e and ("zt.dll" in n or ".fes" in e or "scene.int" in n or "image.int" in n))
        ),
    ),
    (
        "Majiro",
        lambda n, e: (
            "majiro.ini" in n
            or ".mjres" in e
            or ".rct" in e
            or ".rc8" in e
            or ".mjo" in e
            or ("data.arc" in n and "stream.arc" in n)
            or ("scenario.arc" in n and "voice.arc" in n and "fastdata.arc" in n)
        ),
    ),
    (
        "SOFTPAL",
        lambda n, e: (
            "pal.dll" in n
            or "pal.ini" in n
            or "pgd.dll" in n
            or ".pgd" in e
            or ("script.src" in n and ".pac" in e)
            or ("text.dat" in n and "script.src" in n)
        ),
    ),
    (
        "YU-RIS",
        lambda n, e: ".ypf" in e or ".ybn" in e or ".ycg" in e or "yuris.exe" in n,
    ),
    (
        "Silky's / AiWin",
        lambda n, e: (
            ("mes.arc" in n and "chip.arc" in n)
            or any("ai6win" in x or "ai5win" in x or "silky" in x for x in n)
            or ".akb" in e
            or ".gp4" in e
        ),
    ),
    (
        "AdvHD / WillPlus",
        lambda n, e: (
            "advhd.exe" in n
            or "rio.arc" in n
            or "wsc.arc" in n
            or "rio.ini" in n
            or ".pna" in e
            or ".mos" in e
            or ("chip.arc" in n and ("scr.arc" in n or "bgm.arc" in n or "se.arc" in n))
        ),
    ),
    (
        "QLIE",
        lambda n, e: (
            "key.fkey" in n
            or ".abmp" in e
            or (
                ".pack" in e
                and (
                    "gamedata" in n
                    or "bup.pack" in n
                    or "bg.pack" in n
                    or "script.pack" in n
                    or "data0.pack" in n
                )
            )
        ),
    ),
    (
        "CMVS",
        lambda n, e: (
            ".cpz" in e
            or "cmvs32.exe" in n
            or "cmvs64.exe" in n
            or "cmvs.exe" in n
            or ".pb3" in e
            or ".ps3" in e
        ),
    ),
    (
        "ExHIBIT",
        lambda n, e: "resident.dll" in n or ".rld" in e or ".gyu" in e or "exhibit.exe" in n,
    ),
    (
        "System4 (AliceSoft)",
        lambda n, e: (
            "system40.ini" in n
            or "alicestart.ini" in n
            or "alice.ini" in n
            or ".afa" in e
            or ".ald" in e
            or ".ain" in e
            or ".alk" in e
            or ".qnt" in e
            or ".ajp" in e
        ),
    ),
    (
        "Eushully (AGERC)",
        lambda n, e: (
            ".alf" in e
            or ".agf" in e
            or any(x in n for x in ("sys5ini.bin", "sys4ini.bin", "sys3ini.bin", "age.exe"))
        ),
    ),
    (
        "Nitroplus (N2System)",
        lambda n, e: ".npa" in e or "n2system.dll" in n or ("nss" in n and ".npk" in e),
    ),
    (
        "MAGES. / 5pb.",
        lambda n, e: (
            "c0data.cpk" in n
            or (
                ".mpk" in e
                and any(
                    x in n
                    for x in ("script.mpk", "bg.mpk", "bgm.mpk", "chara.mpk", "system.mpk", "voice.mpk")
                )
            )
        ),
    ),
    (
        "Innocent Grey",
        lambda n, e: ".iga" in e or "igengine.exe" in n,
    ),
    (
        "Lucifen",
        lambda n, e: ".lpk" in e or ".elg" in e,
    ),
    (
        "Favorite (FVP)",
        lambda n, e: ".hcb" in e or ".nvsg" in e,
    ),
    (
        "Circus",
        lambda n, e: ".crx" in e or ("advdata" in n and (".pck" in e or ".mes" in e)),
    ),
    (
        "NeXAS",
        lambda n, e: (
            ("fnt.pac" in n and "grp.pac" in n)
            or ("script.pac" in n and "grp.pac" in n and "se.pac" in n)
            or ".nexas" in e
        ),
    ),
    (
        "Entis GLS",
        lambda n, e: (
            ".noa" in e
            or ".eri" in e
            or ".mio" in e
            or "eri.dll" in n
            or "gls.dll" in n
            or "entisgls.dll" in n
        ),
    ),
    (
        "Malie",
        lambda n, e: (
            "malie.ini" in n
            or "malie.exe" in n
            or ".mgf" in e
            or ("data0.lib" in n and "data1.lib" in n)
        ),
    ),
    (
        "ShiinaRio",
        lambda n, e: ".war" in e or ".s25" in e or "shiinario.dll" in n,
    ),
    (
        "SystemNNN",
        lambda n, e: "nnnconfig.exe" in n or "nnndir" in n or ".dwq" in e,
    ),
    (
        "AZSystem",
        lambda n, e: ".asb" in e or ".cpb" in e or "azsystem.ini" in n,
    ),
    (
        "Escude",
        lambda n, e: (
            ("voc.bin" in n and "gfx.bin" in n and "bgm.bin" in n)
            or "escude.ini" in n
            or ".esf" in e
        ),
    ),
    (
        "PJADV",
        lambda n, e: (
            "gamdat.pak" in n
            or "gamedat.pak" in n
            or ("graphic.pak" in n and "scenario.pak" in n)
            or ".epa" in e
        ),
    ),
    (
        "LC-ScriptEngine",
        lambda n, e: "lcsebody.exe" in n or "lcse.ini" in n or (".snx" in e and ".lst" in e),
    ),
    (
        "Nexton LikeC",
        lambda n, e: (
            ".snt" in e
            or any("nexton" in x or "likec" in x for x in n)
            or ("bgm.lst" in n and "bgm.dat" in n)
            or ("grp.lst" in n and "grp.dat" in n)
        ),
    ),
    (
        "Atelier Kaguya",
        lambda n, e: (
            ".alp" in e
            or ".ap3" in e
            or ".ap2" in e
            or ".ap0" in e
            or ("message.dat" in n and "arc0.arc" in n)
            or ("ari.arc" in n and "scr.arc" in n)
        ),
    ),
    (
        "NScripter / ONScripter / Ponscripter",
        lambda n, e: (
            "arc.nsa" in n
            or "arc1.nsa" in n
            or "nscript.dat" in n
            or "nscr.exe" in n
            or "onscripter.exe" in n
            or "ponscr.exe" in n
            or "ponscripter.exe" in n
            or ".nsa" in e
            or ".sar" in e
        ),
    ),
    (
        "LiveMaker",
        lambda n, e: ".gal" in e or ".lsb" in e or ".lpm" in e or "livemaker.exe" in n,
    ),
    (
        "YukaSystem2",
        lambda n, e: ".ykc" in e or ".ykg" in e or ".yks" in e or "yukasystem.ini" in n,
    ),
    (
        "Musica (minori)",
        lambda n, e: ".paz" in e or "musica.exe" in n,
    ),
    (
        "GsWin / GSD",
        lambda n, e: (
            ".gsd" in e
            or ".gsx" in e
            or ".gsp" in e
            or "gswin.exe" in n
            or any("gswin" in x for x in n)
            or ("scw.pak" in n and "grp.pak" in n)
        ),
    ),
    (
        "Liar-soft",
        lambda n, e: ".xfl" in e or ".wcg" in e or ".lwg" in e or ".gsc" in e,
    ),
    (
        "Astronauts (GXP)",
        lambda n, e: ".gxp" in e,
    ),
    (
        "Propeller",
        lambda n, e: (
            ".mgr" in e
            or ".mpx" in e
            or ("msc.mpk" in n and "grp.mpk" in n)
            or any("propeller" in x for x in n)
        ),
    ),
    (
        "Cyberworks / TinkerBell",
        lambda n, e: (
            (".d00" in e and ".d01" in e)
            or ".b00" in e
            or ("arc0.dat" in n and "arc1.dat" in n and "arc0.idx" in n)
            or "bell.exe" in n
            or any("cyberworks" in x or "tinkerbell" in x for x in n)
        ),
    ),
    (
        "F&C (FA2 / AdvWin32)",
        lambda n, e: (
            ".mr2" in e
            or ".mrg" in e
            or "advwin32.exe" in n
            or "fa2.exe" in n
            or any("advwin32" in x for x in n)
        ),
    ),
    (
        "NekoSDK / NekoPack",
        lambda n, e: (
            any("nekosdk" in x or "nekopack" in x for x in n)
            or ("system.pak" in n and "script.pak" in n and "voice.pak" in n and "graphic.pak" in n)
        ),
    ),
    (
        "Active Soft (AOS)",
        lambda n, e: ".aos" in e,
    ),
    (
        "Bruns",
        lambda n, e: (
            ".ebm" in e
            or ".eenc" in e
            or "bruns.exe" in n
            or any("bruns" in x for x in n)
            or ("e_data.pak" in n and "e_cg.pak" in n)
        ),
    ),
    (
        "Xuse",
        lambda n, e: ".xarc" in e or ".wag" in e or ".4ag" in e or "xuse.ini" in n,
    ),
    (
        "Studio e.go!",
        lambda n, e: (
            ".ego" in e
            or ".egp" in e
            or "ego.ini" in n
            or any("studioego" in x or "egosys" in x for x in n)
        ),
    ),
    (
        "SoftHouseChara",
        lambda n, e: ".bun" in e or ".daf" in e or "shc.ini" in n,
    ),
    (
        "Tmr-Hiro",
        lambda n, e: (
            ".grd" in e
            or ("grd.pac" in n and "snr.pac" in n)
            or ("cg.pac" in n and "snr.pac" in n)
            or any("tmr-hiro" in x or "tmrhiro" in x for x in n)
        ),
    ),
    (
        "Ivory / System-ε",
        lambda n, e: (
            "fscript.pk" in n
            or "fgraph.pk" in n
            or "fvoice.pk" in n
            or any("ivory" in x or "system_e" in x for x in n)
        ),
    ),
    (
        "SystemAoi",
        lambda n, e: (
            "aoi.exe" in n
            or "aoibox.exe" in n
            or ".aog" in e
            or ".iph" in e
            or (".vfs" in e and ("script.vfs" in n or "bg.vfs" in n or "cg.vfs" in n))
            or any("systemaoi" in x or "aoibox" in x for x in n)
        ),
    ),
    (
        "KID / SDR",
        lambda n, e: (
            ".waf" in e
            or ".cps" in e
            or ".prt" in e
            or "sdr.exe" in n
            or "kid.ini" in n
            or ("script.dat" in n and "bg.dat" in n and "chara.dat" in n and "sys.dat" in n)
        ),
    ),
    (
        "C's ware",
        lambda n, e: ".dl1" in e or ".da1" in e or "dl1.arc" in n or any("csware" in x for x in n),
    ),
    (
        "Valkyria",
        lambda n, e: (
            ".odn" in e
            or ".mg2" in e
            or "data01.odn" in n
            or any("valkyria" in x and x.endswith(".dll") for x in n)
        ),
    ),
    (
        "U-Me SOFT",
        lambda n, e: (
            ".gr2" in e
            or ("bgm.pk" in n and "cg.pk" in n)
            or "ums.ini" in n
            or any("umesoft" in x for x in n)
        ),
    ),
    (
        "Interheart",
        lambda n, e: ".fpk" in e or ".kg" in e,
    ),
    (
        "Selen / NekoNeko",
        lambda n, e: (
            ".gpc" in e
            or ".sdat" in e
            or "neko.ini" in n
            or any("nekoneko" in x or "selen" in x for x in n)
        ),
    ),
    (
        "AIMS",
        lambda n, e: (
            ".aims" in e
            or "aims.exe" in n
            or "aims.dll" in n
            or (".mus" in e and ".p" in e)
            or ("engine.dll" in n and "script.p" in n)
        ),
    ),
)

# 36 archive binary magic header signatures (sniffed from first 32 bytes)
ARCHIVE_MAGIC_SIGNATURES = (
    (b"XP3\r\n \n\x1a\x8b\x67\x01", "Kirikiri 2"),
    (b"RPA-", "Ren'Py"),
    (b"pf8", "Artemis"),
    (b"pf6", "Artemis"),
    (b"NEKOPACK", "NekoSDK / NekoPack"),
    (b"BurikoCompiledScript", "BGI / Ethornell"),
    (b"BURIKO ARC20", "BGI / Ethornell"),
    (b"PackFile    ", "BGI / Ethornell"),
    (b"GXP\x00", "Astronauts (GXP)"),
    (b"YKC001", "YukaSystem2"),
    (b"FilePackVer", "QLIE"),
    (b"CPZ5", "CMVS"),
    (b"CPZ6", "CMVS"),
    (b"CPZ7", "CMVS"),
    (b"AFAH", "System4 (AliceSoft)"),
    (b"MPK\x00", "MAGES. / 5pb."),
    (b"YPF\x00", "YU-RIS"),
    (b"KIF\x00", "CatSystem2"),
    (b"MajiroArcV", "Majiro"),
    (b"LEAFPACK", "Leaf / Aquaplus"),
    (b"IGA0", "Innocent Grey"),
    (b"LPK1", "Lucifen"),
    (b"Entis\x1a\x00\x00", "Entis GLS"),
    (b"LIBP", "Malie"),
    (b"LIBU", "Malie"),
    (b"NPA\x01", "Nitroplus (N2System)"),
    (b"WARC 1.", "ShiinaRio"),
    (b"GAMEDAT PAC", "PJADV"),
    (b"ESC-ARC", "Escude"),
    (b"DataPack5", "GsWin / GSD"),
    (b"S5IC", "Eushully (AGERC)"),
    (b"S4IC", "Eushully (AGERC)"),
    (b"WFL1", "Atelier Kaguya"),
    (b"mrg0", "F&C (FA2 / AdvWin32)"),
    (b"RGSSAD\x00", "RPG Maker"),
    (b"GDPC", "Godot"),
)

# =============================================================================
# 3. Native Resolution & FPS Configuration Readers
# =============================================================================

GAMEEXE_SCREENSIZE_MOD_MAP = {
    0: (640, 480),
    1: (800, 600),
    2: (1024, 768),
}


def _valid_res(w: int, h: int) -> bool:
    return 320 <= w <= 7680 and 240 <= h <= 4320


def _valid_fps(fps: int) -> bool:
    return 15 <= fps <= 240


def _read_text_auto(path: str, max_bytes: int = 512 * 1024) -> str:
    try:
        with open(path, "rb") as f:
            raw = f.read(max_bytes)
    except OSError:
        return ""
    if not raw:
        return ""
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")) or b"\x00" in raw[:256]:
        for enc in ("utf-16", "utf-16-le", "utf-16-be"):
            try:
                return raw.decode(enc)
            except UnicodeDecodeError:
                continue
    for enc in ("utf-8-sig", "cp932", "gbk", "latin-1"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="ignore")


def _find_file_ci(base_dir: str, *parts: str) -> str:
    cur = base_dir
    for part in parts:
        target = part.lower()
        exact = os.path.join(cur, part)
        if os.path.exists(exact):
            cur = exact
            continue
        try:
            entries = os.listdir(cur)
        except OSError:
            return ""
        matched = ""
        for entry in entries:
            if entry.lower() == target:
                matched = os.path.join(cur, entry)
                break
        if not matched:
            return ""
        cur = matched
    return cur if os.path.isfile(cur) else ""


def _parse_lightvn_settings(game_dir: str) -> dict:
    for rel in (("Config", "settings.xml"), ("data", "Config", "settings.xml"), ("settings.xml",)):
        path = _find_file_ci(game_dir, *rel)
        if not path:
            continue
        text = _read_text_auto(path)
        if not text:
            continue
        cleaned = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
        w, h, fps = 0, 0, 0

        m_attr = re.search(
            r"<(?:Resolution|ScreenResolution|WindowSize|Size|Screen)\b[^>]*?\b(?:width|w)\s*=\s*[\"'](\d{3,4})[\"'][^>]*?\b(?:height|h)\s*=\s*[\"'](\d{3,4})[\"']",
            cleaned,
            re.IGNORECASE,
        )
        if not m_attr:
            m_attr = re.search(
                r"<(?:Resolution|ScreenResolution|WindowSize|Size|Screen)\b[^>]*?\b(?:height|h)\s*=\s*[\"'](\d{3,4})[\"'][^>]*?\b(?:width|w)\s*=\s*[\"'](\d{3,4})[\"']",
                cleaned,
                re.IGNORECASE,
            )
            if m_attr:
                cw, ch = int(m_attr.group(2)), int(m_attr.group(1))
                if _valid_res(cw, ch):
                    w, h = cw, ch
        else:
            cw, ch = int(m_attr.group(1)), int(m_attr.group(2))
            if _valid_res(cw, ch):
                w, h = cw, ch

        if not (w and h):
            m_inline = re.search(
                r"<(?:Resolution|ScreenResolution|WindowSize|Size|Screen)\b[^>]*>\s*(\d{3,4})\s*[xX,]\s*(\d{3,4})\s*<",
                cleaned,
                re.IGNORECASE,
            )
            if m_inline:
                cw, ch = int(m_inline.group(1)), int(m_inline.group(2))
                if _valid_res(cw, ch):
                    w, h = cw, ch

        if not (w and h):
            for m_w in re.finditer(
                r"<(?:Screen|Window|Game|Resolution)?Width\b[^>]*>\s*(\d{3,4})\s*</(?:Screen|Window|Game|Resolution)?Width>",
                cleaned,
                re.IGNORECASE,
            ):
                cw = int(m_w.group(1))
                if 320 <= cw <= 7680:
                    w = cw
                    break
            for m_h in re.finditer(
                r"<(?:Screen|Window|Game|Resolution)?Height\b[^>]*>\s*(\d{3,4})\s*</(?:Screen|Window|Game|Resolution)?Height>",
                cleaned,
                re.IGNORECASE,
            ):
                ch = int(m_h.group(1))
                if 240 <= ch <= 4320:
                    h = ch
                    break
            if not _valid_res(w, h):
                w, h = 0, 0

        mf = re.search(
            r"<(?:Target|Max)?(?:FPS|FrameRate|RefreshRate)\b[^>]*>\s*(\d{2,3})\s*</(?:Target|Max)?(?:FPS|FrameRate|RefreshRate)>",
            cleaned,
            re.IGNORECASE,
        )
        if not mf:
            mf = re.search(
                r"\b(?:targetFps|maxFps|fps|frameRate|refreshRate)\s*=\s*[\"'](\d{2,3})[\"']",
                cleaned,
                re.IGNORECASE,
            )
        if mf and _valid_fps(int(mf.group(1))):
            fps = int(mf.group(1))

        if (w and h) or fps:
            return {
                "width": w,
                "height": h,
                "fps": fps,
                "source": "/".join(rel),
                "inferred_engine": "Light.vn" if "light" in cleaned.lower() or rel[0] == "Config" else "",
            }
    return {}

def _parse_gameexe_ini(game_dir: str) -> dict:
    for rel in (("Gameexe.ini",), ("data", "Gameexe.ini")):
        path = _find_file_ci(game_dir, *rel)
        if not path:
            continue
        text = _read_text_auto(path)
        if not text:
            continue
        w, h, fps = 0, 0, 0
        mod_val = None

        for raw_line in text.splitlines():
            line = re.sub(r"(?:;|//).*$", "", raw_line).strip()
            if not line.startswith("#"):
                continue

            if not (w and h):
                m_size = re.match(
                    r"^#(?:SCREEN_?SIZE(?:_MOD_CUSTOM|_EX)?|WINDOW_?SIZE)\s*=\s*\(?\s*(\d{3,4})\s*[,xX×\s]\s*(\d{3,4})\s*\)?",
                    line,
                    re.IGNORECASE,
                )
                if m_size:
                    cw, ch = int(m_size.group(1)), int(m_size.group(2))
                    if _valid_res(cw, ch):
                        w, h = cw, ch
                        continue

            m_mod_ext = re.match(r"^#SCREENSIZE_MOD\s*=\s*999\s*,\s*(\d{3,4})\s*,\s*(\d{3,4})", line, re.IGNORECASE)
            if m_mod_ext and not (w and h):
                cw, ch = int(m_mod_ext.group(1)), int(m_mod_ext.group(2))
                if _valid_res(cw, ch):
                    w, h = cw, ch
                    continue

            m_mod = re.match(r"^#SCREENSIZE_MOD\s*=\s*(\d+)", line, re.IGNORECASE)
            if m_mod:
                mod_val = int(m_mod.group(1))
                continue

            if not fps:
                m_fps = re.match(r"^#(?:FRAME_?RATE|MAX_?FPS|FPS|REFRESH_?RATE)\s*=\s*(\d{2,3})", line, re.IGNORECASE)
                if m_fps and _valid_fps(int(m_fps.group(1))):
                    fps = int(m_fps.group(1))

        if not (w and h) and mod_val in GAMEEXE_SCREENSIZE_MOD_MAP:
            w, h = GAMEEXE_SCREENSIZE_MOD_MAP[mod_val]

        if (w and h) or fps:
            return {"width": w, "height": h, "fps": fps, "source": "/".join(rel)}
    return {}


def _parse_alicesoft_ini(game_dir: str) -> dict:
    for rel in (("System40.ini",), ("AliceStart.ini",), ("Alice.ini",)):
        path = _find_file_ci(game_dir, *rel)
        if not path:
            continue
        text = _read_text_auto(path)
        if not text:
            continue
        w, h, fps = 0, 0, 0
        for raw_line in text.splitlines():
            line = re.sub(r"(?:;|//).*$", "", raw_line).strip()
            if not line:
                continue
            mw = re.match(r"^(?:View|Screen|Window|Game)Width\s*=\s*(\d{3,4})\b", line, re.IGNORECASE)
            if mw and not w:
                w = int(mw.group(1))
                continue
            mh = re.match(r"^(?:View|Screen|Window|Game)Height\s*=\s*(\d{3,4})\b", line, re.IGNORECASE)
            if mh and not h:
                h = int(mh.group(1))
                continue
            mr = re.match(r"^Resolution\s*=\s*(\d{3,4})\s*[xX×,]\s*(\d{3,4})\b", line, re.IGNORECASE)
            if mr and not (w and h):
                cw, ch = int(mr.group(1)), int(mr.group(2))
                if _valid_res(cw, ch):
                    w, h = cw, ch
                continue
            mf = re.match(r"^(?:MaxFPS|TargetFPS|FrameRate|FPS|RefreshRate)\s*=\s*(\d{2,3})\b", line, re.IGNORECASE)
            if mf and not fps and _valid_fps(int(mf.group(1))):
                fps = int(mf.group(1))
        if not _valid_res(w, h):
            w, h = 0, 0
        if (w and h) or fps:
            return {"width": w, "height": h, "fps": fps, "source": "/".join(rel)}
    return {}


def _parse_kirikiri_config_tjs(game_dir: str) -> dict:
    candidates = (
        ("Config.tjs",),
        ("data", "system", "Config.tjs"),
        ("system", "Config.tjs"),
        ("patch", "Config.tjs"),
        ("data", "Config.tjs"),
    )
    for rel in candidates:
        path = _find_file_ci(game_dir, *rel)
        if not path:
            continue
        text = _read_text_auto(path)
        if not text:
            continue
        # Remove /* ... */ block comments and //... line comments, preserving leading ';'
        cleaned = re.sub(r"/\*.*?\*/", "", text, flags=re.DOTALL)
        cleaned = re.sub(r"//[^\r\n]*", "", cleaned)

        w, h, fps = 0, 0, 0
        for w_key, h_key in (
            ("scWidth", "scHeight"),
            ("exWidth", "exHeight"),
            ("screenWidth", "screenHeight"),
            ("windowWidth", "windowHeight"),
        ):
            mw = re.search(rf"(?:^|[\s;]){w_key}\s*=\s*(\d{{3,4}})\b", cleaned, re.MULTILINE)
            mh = re.search(rf"(?:^|[\s;]){h_key}\s*=\s*(\d{{3,4}})\b", cleaned, re.MULTILINE)
            if mw and mh:
                cw, ch = int(mw.group(1)), int(mh.group(1))
                if _valid_res(cw, ch):
                    w, h = cw, ch
                    break

        mf = re.search(
            r"(?:^|[\s;])(?:maxFPS|targetFPS|frameRate|fps)\s*=\s*(\d{2,3})\b",
            cleaned,
            re.IGNORECASE | re.MULTILINE,
        )
        if mf and _valid_fps(int(mf.group(1))):
            fps = int(mf.group(1))

        if (w and h) or fps:
            return {"width": w, "height": h, "fps": fps, "source": "/".join(rel)}
    return {}


def _parse_renpy_gui(game_dir: str) -> dict:
    w, h, fps = 0, 0, 0
    source = ""
    for rel in (("game", "gui.rpy"), ("game", "options.rpy")):
        path = _find_file_ci(game_dir, *rel)
        if not path:
            continue
        text = _read_text_auto(path)
        if not text:
            continue
        # Remove # comments per line
        lines = [re.sub(r"#.*$", "", ln) for ln in text.splitlines()]
        cleaned = "\n".join(lines)

        if not (w and h):
            m_init = re.search(
                r"\bgui\.init\s*\(\s*(?:width\s*=\s*)?(\d{3,4})\s*,\s*(?:height\s*=\s*)?(\d{3,4})",
                cleaned,
            )
            if m_init:
                cw, ch = int(m_init.group(1)), int(m_init.group(2))
                if _valid_res(cw, ch):
                    w, h = cw, ch
                    source = "/".join(rel)
            else:
                mw = re.search(r"\bconfig\.screen_width\s*=\s*(\d{3,4})\b", cleaned)
                mh = re.search(r"\bconfig\.screen_height\s*=\s*(\d{3,4})\b", cleaned)
                if mw and mh:
                    cw, ch = int(mw.group(1)), int(mw.group(2))
                    if _valid_res(cw, ch):
                        w, h = cw, ch
                        source = "/".join(rel)

        if not fps:
            mf = re.search(r"\bconfig\.(?:gl_)?framerate\s*=\s*(\d{2,3})\b", cleaned)
            if mf and _valid_fps(int(mf.group(1))):
                fps = int(mf.group(1))
                if not source:
                    source = "/".join(rel)

        if w and h and fps:
            break

    if (w and h) or fps:
        return {"width": w, "height": h, "fps": fps, "source": source}
    return {}


def _detect_native_config(game_dir: str, engine: str) -> dict:
    readers = [
        ("lightvn", _parse_lightvn_settings),
        ("gameexe", _parse_gameexe_ini),
        ("alicesoft", _parse_alicesoft_ini),
        ("kirikiri", _parse_kirikiri_config_tjs),
        ("renpy", _parse_renpy_gui),
    ]

    preferred_key = ""
    if engine == "Light.vn":
        preferred_key = "lightvn"
    elif engine in ("RealLive", "SiglusEngine", "AVG32"):
        preferred_key = "gameexe"
    elif engine == "System4 (AliceSoft)":
        preferred_key = "alicesoft"
    elif engine.startswith("Kirikiri"):
        preferred_key = "kirikiri"
    elif engine == "Ren'Py":
        preferred_key = "renpy"

    if preferred_key:
        readers.sort(key=lambda pair: 0 if pair[0] == preferred_key else 1)

    best = {"width": 0, "height": 0, "fps": 0, "source": "", "inferred_engine": ""}
    for _, reader in readers:
        try:
            res = reader(game_dir)
        except Exception:
            continue
        if not res:
            continue
        if not (best["width"] and best["height"]) and res.get("width") and res.get("height"):
            best["width"] = res["width"]
            best["height"] = res["height"]
            best["source"] = res.get("source", "")
            if not best["inferred_engine"] and res.get("inferred_engine"):
                best["inferred_engine"] = res["inferred_engine"]
        if not best["fps"] and res.get("fps"):
            best["fps"] = res["fps"]
            if not best["source"]:
                best["source"] = res.get("source", "")
        if best["width"] and best["height"] and best["fps"]:
            break

    return best


# =============================================================================
# 4. Filesystem, Archive & HTTP Utilities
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
    if shutil.which("unzip"):
        subprocess.run(["unzip", "-oq", archive_path, "-d", staging_dir], check=True)
        return
    with zipfile.ZipFile(archive_path, "r") as zf:
        for info in zf.infolist():
            extracted = zf.extract(info, staging_dir)
            unix_mode = info.external_attr >> 16
            if unix_mode and not stat.S_ISLNK(unix_mode):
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
    finally:
        if os.path.lexists(tmp_path):
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


def _copy_tree_safe(src_dir: str, dst_dir: str, is_root: bool, dir_uid: int, dir_gid: int, force_exec: bool = False):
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
                target_mode = 0o755 if force_exec else (src_mode or 0o644)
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
    """Resolve and verify built-in bin/cunny-run and bin/gamescope-cunny inside the plugin."""
    bundled_dir = os.path.join(decky.DECKY_PLUGIN_DIR, "bin")
    bundled_run = os.path.join(bundled_dir, "cunny-run")
    bundled_gs = os.path.join(bundled_dir, "gamescope-cunny")

    if not (os.path.isfile(bundled_run) and os.path.isfile(bundled_gs)):
        return {
            "cunny_run": os.path.isfile(bundled_run),
            "gamescope_bin": os.path.isfile(bundled_gs),
            "cunny_path": "",
        }

    uid, gid = _get_user_ids()
    is_root = os.geteuid() == 0

    # Ensure executable permissions directly inside plugin bin/ when possible
    for fp in (bundled_run, bundled_gs):
        if not _can_user_access(fp, uid, gid, need_read=True, need_exec=True):
            try:
                os.chmod(fp, 0o755)
            except OSError:
                pass

    if (
        _is_dir_traversable(bundled_dir, uid, gid)
        and _can_user_access(bundled_run, uid, gid, need_read=True, need_exec=True)
        and _can_user_access(bundled_gs, uid, gid, need_read=True, need_exec=True)
    ):
        return {
            "cunny_run": True,
            "gamescope_bin": True,
            "cunny_path": _format_launch_path(bundled_run),
        }

    # Fallback: if plugin directory is read-only without +x bits, sync executables into plugin runtime data dir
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
        for name, src_fp in (("cunny-run", bundled_run), ("gamescope-cunny", bundled_gs)):
            dst_fp = os.path.join(runtime_bin, name)
            need_copy = (
                not os.path.isfile(dst_fp)
                or os.path.getsize(dst_fp) != os.path.getsize(src_fp)
                or _file_sha256(dst_fp) != _file_sha256(src_fp)
                or not _can_user_access(dst_fp, uid, gid, need_read=True, need_exec=True)
            )
            if need_copy:
                _atomic_install_file(src_fp, dst_fp, 0o755, uid, gid, is_root)

        dst_run = os.path.join(runtime_bin, "cunny-run")
        dst_gs = os.path.join(runtime_bin, "gamescope-cunny")
        run_ok = _can_user_access(dst_run, uid, gid, need_read=True, need_exec=True)
        gs_ok = _can_user_access(dst_gs, uid, gid, need_read=True, need_exec=True)
        return {
            "cunny_run": run_ok,
            "gamescope_bin": gs_ok,
            "cunny_path": _format_launch_path(dst_run) if (run_ok and gs_ok) else "",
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


def _fetch_latest_release() -> dict:
    try:
        return _fetch_latest_release_via_web()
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


# =============================================================================
# 5. Steam Library & Binary VDF Scanning
# =============================================================================


def _parse_binary_vdf(data: bytes) -> dict:
    pos = 0
    n = len(data)

    def read_cstr() -> str:
        nonlocal pos
        end = data.find(b"\x00", pos)
        if end == -1:
            end = n
        s = data[pos:end].decode("utf-8", errors="ignore")
        pos = min(end + 1, n)
        return s

    def read_wstr() -> str:
        nonlocal pos
        start = pos
        while pos + 1 < n and not (data[pos] == 0 and data[pos + 1] == 0):
            pos += 2
        s = data[start:pos].decode("utf-16-le", errors="ignore")
        pos = min(pos + 2, n)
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
                if pos + 4 > n:
                    break
                res[key] = int.from_bytes(data[pos : pos + 4], "little", signed=False)
                pos += 4
            elif t in (0x03, 0x04, 0x06):
                if pos + 4 > n:
                    break
                pos += 4
            elif t == 0x05:
                res[key] = read_wstr()
            elif t in (0x07, 0x0A):
                if pos + 8 > n:
                    break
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


def _find_game_location(appid: str):
    steam_root = _get_steam_root()
    libs = _get_steam_library_folders()

    for lib in libs:
        acf = os.path.join(lib, "steamapps", f"appmanifest_{appid}.acf")
        if os.path.isfile(acf):
            try:
                with open(acf, "r", encoding="utf-8", errors="ignore") as f:
                    text = f.read()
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


# =============================================================================
# 6. Engine, DirectX & Native Config Detection Pipeline
# =============================================================================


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
    for engine_name, matcher in ENGINE_RULES:
        if matcher(names, exts):
            return engine_name
    return ""


def _sniff_archive_magic(archive_paths: list) -> str:
    for path in archive_paths[:MAX_ARCHIVE_SNIFF_FILES]:
        try:
            with open(path, "rb") as f:
                head = f.read(32)
                if len(head) < 3:
                    continue
                for sig, engine_name in ARCHIVE_MAGIC_SIGNATURES:
                    if len(sig) >= 6:
                        if sig in head:
                            return engine_name
                    elif head.startswith(sig):
                        return engine_name

                # QLIE also commonly stores FilePackVer in the trailing footer
                f.seek(0, os.SEEK_END)
                size = f.tell()
                if size > 64:
                    f.seek(max(0, size - 64))
                    tail = f.read(64)
                    if b"FilePackVer" in tail:
                        return "QLIE"
        except OSError:
            continue
    return ""


def _empty_detect_result() -> dict:
    return {
        "found": False,
        "engine": "",
        "dx": "",
        "recommendWineD3D": False,
        "nativeWidth": 0,
        "nativeHeight": 0,
        "nativeRes": "",
        "nativeFps": 0,
        "configSource": "",
    }


def _detect_engine_and_dx(game_dir: str, primary_exe: str) -> dict:
    names = set()
    exts = set()
    exes = []
    dlls = []
    archive_candidates = []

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
            elif ext in ARCHIVE_SNIFF_EXTS and len(archive_candidates) < MAX_ARCHIVE_SNIFF_FILES * 2:
                try:
                    sz = os.path.getsize(full)
                    if sz >= 16:
                        archive_candidates.append((depth, -sz, full))
                except OSError:
                    pass
        if count > 1500:
            break

    engine = _identify_engine(names, exts)
    if not engine and archive_candidates:
        archive_candidates.sort()
        engine = _sniff_archive_magic([p for _, _, p in archive_candidates])

    native_cfg = _detect_native_config(game_dir, engine)
    if not engine and native_cfg.get("inferred_engine"):
        engine = native_cfg["inferred_engine"]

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

    native_w = int(native_cfg.get("width") or 0)
    native_h = int(native_cfg.get("height") or 0)
    native_res = f"{native_w} {native_h}" if (native_w and native_h) else ""
    native_fps = int(native_cfg.get("fps") or 0)
    config_source = str(native_cfg.get("source") or "")

    return {
        "found": bool(engine or dx_label or native_res or native_fps),
        "engine": engine,
        "dx": dx_label,
        "recommendWineD3D": recommend,
        "nativeWidth": native_w,
        "nativeHeight": native_h,
        "nativeRes": native_res,
        "nativeFps": native_fps,
        "configSource": config_source,
    }


# =============================================================================
# 7. Decky Plugin Class
# =============================================================================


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
            return _scan_installed_games()
        except Exception as e:
            decky.logger.error(f"get_installed_games failed: {e}")
            return []

    async def get_plugin_version(self) -> str:
        return _get_local_plugin_version()

    async def check_plugin_update(self) -> dict:
        current = _get_local_plugin_version()
        try:
            release = await asyncio.to_thread(_fetch_latest_release)
            tag = str(release.get("tag_name", "")).strip()
            latest = tag.lstrip("vV") or tag
            assets = release.get("assets") or []

            chosen_plugin = _select_plugin_asset(assets)
            download_url = str(chosen_plugin.get("browser_download_url", "")) if chosen_plugin else ""
            asset_name = str(chosen_plugin.get("name", "")) if chosen_plugin else ""
            has_update = bool(latest and _is_newer_version(latest, current))
            return {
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
                st = os.stat(plugin_dir)
                dir_uid, dir_gid = st.st_uid, st.st_gid
            except OSError:
                dir_uid, dir_gid = 0, 0

            new_dist = os.path.join(src_root, "dist")
            old_dist = os.path.join(plugin_dir, "dist")
            if os.path.isdir(new_dist) and os.path.isdir(old_dist):
                for child in os.listdir(old_dist):
                    cp = os.path.join(old_dist, child)
                    try:
                        if os.path.isdir(cp) and not os.path.islink(cp):
                            shutil.rmtree(cp, ignore_errors=True)
                        else:
                            os.remove(cp)
                    except OSError:
                        pass

            critical_entries = {"main.py", "package.json", "dist", "bin"}
            for entry in os.listdir(src_root):
                if entry in (".git", "__pycache__", ".DS_Store"):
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

                try:
                    if os.path.isdir(sp):
                        _copy_tree_safe(
                            sp,
                            dp,
                            is_root=is_root,
                            dir_uid=dir_uid,
                            dir_gid=dir_gid,
                            force_exec=(entry == "bin"),
                        )
                    else:
                        src_mode = stat.S_IMODE(os.stat(sp).st_mode) or 0o644
                        _atomic_install_file(sp, dp, src_mode, dir_uid, dir_gid, is_root)
                except PermissionError:
                    if entry in critical_entries:
                        raise
                    decky.logger.warning(f"Skipping read-only entry during self-update: {entry}")

            _ensure_bundled_runtime()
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
            game_dir, primary_exe = _find_game_location(str(appid))
            if not game_dir:
                return _empty_detect_result()
            return _detect_engine_and_dx(game_dir, primary_exe)
        except Exception as e:
            decky.logger.error(f"detect_game_engine failed: {e}")
            return _empty_detect_result()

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
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        try:
            os.chmod(path, 0o644)
        except OSError:
            pass

    async def load_settings(self) -> dict:
        data = self._read_json(SETTINGS_FILE, DEFAULT_SETTINGS)
        defaults = dict(DEFAULT_SETTINGS["defaults"])
        if isinstance(data.get("defaults"), dict):
            defaults.update(data["defaults"])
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
            "selectedColId": data.get("selectedColId", DEFAULT_SETTINGS["selectedColId"]),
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
        backups = self._read_json(BACKUP_FILE, {})
        if appid not in backups and "cunny-run" not in original_cmd:
            backups[appid] = original_cmd
            self._write_json(BACKUP_FILE, backups)
        return True

    async def get_backup(self, appid: str) -> str:
        backups = self._read_json(BACKUP_FILE, {})
        return backups.get(appid, "")

    async def get_all_backups(self) -> dict:
        return self._read_json(BACKUP_FILE, {})

    async def clear_backup(self, appid: str) -> bool:
        backups = self._read_json(BACKUP_FILE, {})
        if appid in backups:
            del backups[appid]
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
