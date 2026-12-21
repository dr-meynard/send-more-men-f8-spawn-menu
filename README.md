# SEND MORE MEN — F8 Spawn Point Menu

**F8 Spawn Point Menu** — a standalone **auto-spawn** mod for SEND MORE MEN (Steam AppID 5571410, tested on v1.11.5 - v1.12.3): press **F8** in battle to feed either or both sides. Pick any army and unit per side, set an interval and unit count per rule, use automatic spawn points, live counts, spawn-now and clear buttons, plus an optional victory delay that keeps the fight going. Includes the 10,000-per-side cap boost and the unit sprite-atlas fix. One-click EXE installer, bilingual (English / Simplified Chinese).

* **Chinese documentation:** [README.zh-CN.md](README.zh-CN.md)
* **Steam Workshop description:** [WORKSHOP.md](WORKSHOP.md)
* **Steam Workshop page:** https://steamcommunity.com/sharedfiles/filedetails/?id=3856660175
* **Repository:** [dr-meynard/send-more-men-f8-spawn-menu](https://github.com/dr-meynard/send-more-men-f8-spawn-menu)
* **Release:** [v1.0.2](https://github.com/dr-meynard/send-more-men-f8-spawn-menu/releases/tag/v1.0.2)

All menu text follows the game language (**English / Simplified Chinese**).

![F8 Spawn Point Menu](assets/workshop/01_f8_menu_zh.jpg)

## Features

* **F8 / menu toggle** — presses F8 to open or close the menu at any time; **Esc** closes it. The menu does not swallow battle input.
* **Two sides, two independent armies** — left and right side each have their own army selector, unit list, rules and auto-spawn switch. You can mix any army/unit from the game into either side.
* **Timed unit rules** — for each side, pick a unit and click **Add**: every rule has an **interval (seconds)** and a **count** per wave. Both values are editable inline and are saved immediately.
* **Auto spawn ON / OFF** — one switch per side. **Spawn now** fires all current rules once, **Clear this side** / **Clear both sides** removes spawned units instantly.
* **Automatic spawn points** — the spawn origin is picked automatically at the centre of each side's initial deployment zone and snapped to walkable nav cells, so early waves do not get stuck in walls. The current spawn point is shown in the menu.
* **Live counters** — the menu shows live unit counts for both sides and, if active, the remaining victory-delay time.
* **Victory delay** — optional (default 30 s): when a side is wiped, the victory is held in the fight phase for the configured time, so you can keep spawning, and the winning side can be fed during the hold (using its rules, or a custom interval/count). Turn it off to let normal victory happen instantly.
* **Persistent config** — stored in `localStorage` (`smm-autospawn-cfg`).
* **Large-battle support included** — the installer lifts the vanilla 1,000-per-side army cap to 10,000 and applies the unit sprite-atlas fix (visible-only atlas cells + wider 4096 atlas), so thousands of auto-spawned units keep their sprites.
* **Public API** — `window.__smmAutoSpawn` exposes menu state, per-side rules, spawn/clear functions, spawn centres, victory hold state and reserved multi-wave hooks for future mods.

![F8 menu · English](assets/workshop/02_f8_menu_en.jpg)

## Install

1. **Close SEND MORE MEN.**
2. **One-click:** download **`SMM-F8-SpawnMenu-Installer.exe`** from [Releases](https://github.com/dr-meynard/send-more-men-f8-spawn-menu/releases/tag/v1.0.2) (or the repository root) and double-click it. It auto-detects the Steam library, backs up `app.asar`, patches the game and copies `mods/` into the game folder. Wait for **DONE**.
3. Alternative: unzip this repository **outside** the game folder and run **`install_mod.bat`** (Windows).
4. Launch the game from Steam. In a battle press **F8** to open the menu.
5. To uninstall run **`uninstall_mod.bat`** (restores `app.asar` from the backup and removes `mods/`), or use Steam → Properties → Installed Files → Verify integrity of game files.

Notes:

* The installer modifies `resources/app.asar`; after a **game update** simply run the installer again (or `install_mod.bat`; it refreshes its vanilla backup automatically).
* Do **not** stack it with other mods that patch `app.asar`; use one package at a time.
* Tested on SEND MORE MEN **v1.11.5 - v1.12.3** (Windows; v1.11.7 verified 2026-12-16, v1.12.3 verified 2026-12-21).

## Quick usage

1. Start any battle.
2. Press **F8** → pick the side tab (left/right).
3. Choose the **Army**, filter/select a unit, set **Every(s)** and **Count**, click **Add**.
4. Click **Auto: ON** for that side (repeat for the other side if wanted).
5. Optional: enable **Delay victory by** N seconds, and **Feed the winning side during the delay**.

## Uninstall

Run `uninstall_mod.bat` or verify game files in Steam.

## Files

* `installer/patch_asar.ps1` — installer/uninstaller (PowerShell 5.1+)
* `SMM-F8-SpawnMenu-Installer.exe` — one-click installer (self-extracting; same contents as this repository)
* `install_mod.bat` / `uninstall_mod.bat` — double-click entry points
* `mods/loader.js` — mod loader (shared bridge loader)
* `mods/autospawn/index.js` — the F8 menu mod
* `assets/workshop/` — screenshots and Workshop preview
* `WORKSHOP.md` — bilingual Steam Workshop description
