# SEND MORE MEN — F8 刷兵点菜单

**F8 刷兵点菜单** —— 适用于 **SEND MORE MEN**（Steam AppID 5571410，已在 v1.11.5 – v1.12.3 测试）的独立自动刷兵 Mod：战斗中按 **F8** 打开菜单，左右双方都能混编任意兵团与兵种、按自定义间隔和数量持续刷兵；自带自动出生点、实时计数、立即刷一次与一键清场、可选胜利延迟，并附带 10,000 人上限和单位贴图图集修复。支持一键 EXE 安装包，中英双语。

* **英文文档：** [README.md](README.md)
* **Steam 创意工坊说明：** [WORKSHOP.md](WORKSHOP.md)
* **Steam 创意工坊页面：** https://steamcommunity.com/sharedfiles/filedetails/?id=3856660175
* **GitHub 仓库：** [dr-meynard/send-more-men-f8-spawn-menu](https://github.com/dr-meynard/send-more-men-f8-spawn-menu)
* **Release 下载：** [v1.0.2](https://github.com/dr-meynard/send-more-men-f8-spawn-menu/releases/tag/v1.0.2)

界面文字跟随游戏语言自动切换（**简体中文 / English**）。

![F8 刷兵点菜单（中文）](assets/workshop/01_f8_menu_zh.jpg)

## 功能

* **F8 / 菜单开关** — 战斗中按 **F8** 打开/关闭菜单，**Esc** 关闭。菜单内不拦截战斗输入。
* **左右双方独立** — 左右方各有独立的军团、兵种列表、刷新规则和自动刷兵开关；任意军团/兵种都可以混编到任一方。
* **定时刷新规则** — 选好兵种后点 **添加单位**：每条规则都有 **间隔（秒）** 与 **数量**（每波多少个），可直接在规则表里修改，立即生效并自动保存。
* **自动刷兵开关** — 每方一个开关，另有 **立即刷一次**（所有规则各刷一波）、**清除本阵营单位**、**双方全部清除**。
* **自动出生点** — 出生点自动取该方初始部署区中心并贴合可行走网格，避免前几波卡墙；菜单里实时显示当前出生点。
* **实时统计** — 显示双方场上单位数量；启用胜利延迟时显示剩余倒计时。
* **胜利延迟** — 可选（默认 30 秒）：一方被全歼时不立刻胜利，而是在战斗阶段继续保持一段时间，可继续刷兵，并可选择在延迟期间按胜利方的规则继续为其刷兵（也可自定义间隔/数量）。关闭时按原版立即结算。
* **配置保存** — 保存在 `localStorage`（`smm-autospawn-cfg`）。
* **附带大场面支持** — 安装器把原版每方 1,000 人上限提升到 10,000，并应用单位精灵图集修复（只给可见单位分配、图集宽度 4096），数千个自动刷出的单位不会丢失贴图。
* **公共 API** — `window.__smmAutoSpawn` 暴露菜单状态、每方规则、刷兵/清除、出生点、胜利延迟状态以及预留的多波次接口，方便以后扩展 Mod。

![F8 menu · English](assets/workshop/02_f8_menu_en.jpg)

## 安装

1. **先关闭 SEND MORE MEN。**
2. **一键安装：** 下载并双击 **`SMM-F8-SpawnMenu-Installer.exe`**（从 [Releases](https://github.com/dr-meynard/send-more-men-f8-spawn-menu/releases/tag/v1.0.2) 或仓库根目录），等待 **DONE** —— 自动查找 Steam 游戏、备份 `app.asar`、打补丁并复制 `mods/`。
3. 备选：把本仓库解压到**游戏目录之外**，运行 **`install_mod.bat`**（Windows）。
4. 从 Steam 启动游戏，进入战斗后按 **F8** 打开菜单。
5. 卸载：运行 **`uninstall_mod.bat`**（从备份恢复 `app.asar` 并删除 `mods/`），或在 Steam 属性 → 已安装文件 → 验证游戏文件完整性。

注意：

* 安装器会修改 `resources/app.asar`；**游戏更新后重新运行一次一键安装器（或 `install_mod.bat`）** 即可（它会自动刷新原版备份）。
* 请勿与其他修改 `app.asar` 的 Mod 叠加使用，一次只装一个包。
* 已在 SEND MORE MEN **v1.11.5 – v1.12.3**（Windows）测试（1.11.7 于 2026-12-16 验证，1.12.3 于 2026-12-21 验证）。

## 快速使用

1. 开始任意战斗。
2. 按 **F8** → 选择左/右标签页。
3. 选择 **兵团**，筛选/选择兵种，设置 **间隔(秒)** 与 **数量**，点 **添加单位**。
4. 点击该方的 **自动刷兵: 开**（另一方同理）。
5. 可选：勾选 **开启：胜利后延迟** N 秒，以及 **延迟期间为胜利方刷兵**。

## 卸载

运行 `uninstall_mod.bat`，或在 Steam 中验证游戏文件完整性。

## 文件说明

* `installer/patch_asar.ps1` — 安装/卸载补丁脚本（PowerShell 5.1+）
* `SMM-F8-SpawnMenu-Installer.exe` — 一键安装器（自解压 exe，内容与本仓库相同）
* `install_mod.bat` / `uninstall_mod.bat` — 双击入口
* `mods/loader.js` — Mod 加载器（共享桥接）
* `mods/autospawn/index.js` — F8 刷兵点菜单 Mod 本体
* `assets/workshop/` — 游戏内截图与工坊预览图
* `WORKSHOP.md` — Steam 工坊双语介绍
