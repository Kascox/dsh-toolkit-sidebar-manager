# 侧栏管理器 · Sidebar Manager

`dsh-toolkit-sidebar-manager` · DeepSeek Harness 0.3.0-rc.2

在 DSH 插件管理中按包名添加并启用。打开**侧栏 → 更多 → 管理侧栏**：

- 取消勾选可隐藏面板入口，重新勾选即可恢复。隐藏不会卸载插件。
- 用 ↑ / ↓ 移动入口。「插件」入口不参与隐藏和排序。
- 「恢复默认顺序并显示全部」会重置所有工作区共用的布局。首次使用沿用现有固定状态。

布局只在同一浏览器来源的本地存储中保存面板 ID 的顺序和隐藏列表，不读取会话、文件或工作区路径，不发起网络请求。禁用时恢复启用前的固定状态和宿主顺序；如需清除自定义布局，先重置再禁用。

排序依赖此版本的侧栏内部接口。接口缺失时仅提供宿主固定操作；本地存储不可用时更改仅在当前页面生效。请勿同时启用多个控制侧栏排序的插件。

## English

Add and enable the package by name in DSH Plugins. Open **Sidebar → More → Manage sidebar**. Uncheck a launcher to hide it without uninstalling its plugin. Check it again to restore it. Use ↑ / ↓ to reorder launchers. Plugins stays fixed. **Reset order and show all** affects all workspaces.

The first run respects existing pins. Only ordered and hidden panel IDs are stored in browser local storage for this origin. No session, file or workspace path access and no network requests. Disabling restores the host order and previous pins; reset before disabling to discard customizations.

Sorting uses version-specific sidebar internals. If unavailable, only host pin controls remain. When storage is unavailable, changes last for this page only. Do not run multiple sidebar ordering plugins together.

## 验证 · Verification

```sh
node --test test/*.test.mjs
npm pack --dry-run --ignore-scripts --workspaces=false
```

## GitHub 安装 · DSH 0.3.0-rc.2

在插件页添加 `github:Kascox/dsh-toolkit-sidebar-manager`，启用后刷新。也可下载 [v0.1.0 安装包](https://github.com/Kascox/dsh-toolkit-sidebar-manager/releases/tag/v0.1.0)。请勿与同功能旧版同时启用。

命令行：`dsh plugin --profile <profile> add github:Kascox/dsh-toolkit-sidebar-manager`。

MIT License · 社区插件，非官方出品。
