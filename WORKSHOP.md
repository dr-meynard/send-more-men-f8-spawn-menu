[h1]F8刷兵点菜单 — F8 Spawn Point Menu[/h1]
[b]独立自动刷兵 Mod：F8 菜单 · 双方兵团定时刷兵 · 自动出生点 · 胜利延迟 · 一键 EXE 安装 · 英文 / 简体中文[/b]
[b]Standalone auto-spawn mod with a one-click EXE installer: F8 menu · timed spawn rules for both sides · auto spawn points · victory delay · English / Simplified Chinese[/b]

[h2]下载 / Download[/h2]
GitHub 仓库 / Repository: https://github.com/dr-meynard/send-more-men-f8-spawn-menu
Release v1.0.2: https://github.com/dr-meynard/send-more-men-f8-spawn-menu/releases/tag/v1.0.2

本创意工坊条目只作为分发页面（游戏创意工坊目前仅支持单位 Mod），完整 Mod 在 GitHub 安装包中。
This Workshop item is a distribution page only (the Workshop currently supports unit mods only). The full mod is in the GitHub package.

[h2]截图 / Screenshots[/h2]
[img]https://raw.githubusercontent.com/dr-meynard/send-more-men-f8-spawn-menu/main/assets/workshop/01_f8_menu_zh.jpg[/img]
[img]https://raw.githubusercontent.com/dr-meynard/send-more-men-f8-spawn-menu/main/assets/workshop/02_f8_menu_en.jpg[/img]
[img]https://raw.githubusercontent.com/dr-meynard/send-more-men-f8-spawn-menu/main/assets/workshop/03_f8_victory_hold.jpg[/img]
[img]https://raw.githubusercontent.com/dr-meynard/send-more-men-f8-spawn-menu/main/assets/workshop/04_f8_battle.jpg[/img]

[h2]中文说明与安装[/h2]
[b]F8 刷兵点菜单[/b] 是一个独立的自动刷兵 Mod：它不改变单位属性、贴图或战斗规则，只在战斗中加入一个 F8 菜单：
[list]
[*]左右双方各有独立的军团、兵种、刷新规则和自动刷兵开关；可把任意军团兵种混编到任一方。
[*]每条规则有独立的 [b]间隔（秒）[/b] 和 [b]数量[/b]（每波多少个），可随时修改并自动保存。
[*][b]自动刷兵: 开/关[/b]、[b]立即刷一次[/b]、[b]清除本阵营单位[/b]、[b]双方全部清除[/b]。
[*]出生点自动取该方初始部署区中心并贴合可行走网格；菜单实时显示双方场上单位数与出生点。
[*][b]胜利延迟[/b]：一方被全歼后可延迟结算（默认 30 秒），期间可继续刷兵，并可选择按胜利方规则继续刷胜利方。
[*]界面跟随游戏语言自动切换（简体中文 / English）；配置自动保存。
[*]安装器附带：每方 10,000 人上限与单位精灵图集修复，大量自动刷出的单位不会丢失贴图。
[/list]

[b]安装（中文）：[/b]
[list]
[*]先关闭游戏；下载并双击 [b]SMM-F8-SpawnMenu-Installer.exe[/b]（一键安装），或把 GitHub 仓库 / Release 压缩包解压到游戏目录之外。
[*]一键安装器会自动查找 Steam 游戏目录、备份 app.asar、打补丁并安装 Mod；源码安装则运行 [b]install_mod.bat[/b]。
[*]启动游戏，进入战斗后按 [b]F8[/b] 打开菜单，Esc 关闭。
[*]卸载：运行 [b]uninstall_mod.bat[/b]，或在 Steam → 属性 → 已安装文件 → 验证游戏文件完整性。
[*]注意：会修改 app.asar，请勿与其他修改 app.asar 的 Mod 叠加；游戏更新后重新运行一键安装器（或 install_mod.bat）。已在 v1.11.5 – v1.12.3 测试（1.11.7 于 2026-12-16 验证，1.12.3 于 2026-12-21 验证）。
[/list]

[h2]English description & install[/h2]
[b]F8 Spawn Point Menu[/b] is a standalone auto-spawn mod. It does not change unit stats, sprites or battle rules; it only adds an F8 menu in battle:
[list]
[*]Left and right sides each have their own army selector, unit list, spawn rules and auto-spawn switch. Any army/unit can be mixed into either side.
[*]Each rule has its own [b]interval (seconds)[/b] and [b]count[/b] (units per wave), editable inline and saved instantly.
[*][b]Auto: ON/OFF[/b], [b]Spawn now[/b], [b]Clear this side[/b], [b]Clear both sides[/b].
[*]Spawn points are chosen automatically at the centre of each side's deployment zone and snapped to walkable cells; live counts and the spawn point are shown in the menu.
[*][b]Victory delay[/b]: after a side is wiped, victory can be held (default 30 s) so you can keep spawning; optionally keep feeding the winning side with its rules.
[*]Menu language follows the game language (English / Simplified Chinese); config is saved automatically.
[*]The installer also raises the army cap to 10,000 per side and includes the unit sprite-atlas fix so thousands of spawned units keep their sprites.
[/list]

[b]Install (English):[/b]
[list]
[*]Close the game. Double-click [b]SMM-F8-SpawnMenu-Installer.exe[/b] (one-click install), or unzip the GitHub repository / Release zip outside the game folder.
[*]The one-click installer auto-detects the Steam library, backs up app.asar, patches the game and installs the mod; for source install run [b]install_mod.bat[/b].
[*]Launch the game, start a battle, press [b]F8[/b] to open the menu; Esc closes it.
[*]Uninstall: run [b]uninstall_mod.bat[/b], or Steam → Properties → Installed Files → Verify integrity of game files.
[*]Note: edits app.asar — do not stack it with other app.asar mods; re-run the installer (or install_mod.bat) after game updates. Tested on v1.11.5 - v1.12.3 (v1.11.7 verified 2026-12-16, v1.12.3 verified 2026-12-21).
[/list]
