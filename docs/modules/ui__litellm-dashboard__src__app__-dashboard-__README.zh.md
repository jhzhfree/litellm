# 为 LiteLLM UI 做贡献

LiteLLM UI 目前正在进行重构/重写，以减少开发摩擦。请阅读本文档，了解对新贡献的期望。

项目遵循严格的 NextJS 文件结构。站点上的所有页面（由侧边栏决定）都放在各自独立的文件夹中，路由由 NextJS 根据文件结构自动处理。

例如，当用户访问 `/settings/admin-settings` 时，NextJS 会自动渲染 admin settings 页面

```
.
├── settings
    ├── admin-settings
        └── page.tsx
```

可以在目录名外加上括号来将其从用户路由中隐藏，例如 `(dashboard)`，同时仍可享受 `layout` 和文件结构带来的好处。

### 文件结构

每个页面都必须遵循以下文件结构模式。

```
├── teams
│   ├── TeamsView.tsx
│   ├── components
│   │   ├── TeamsFilters.tsx
│   │   ├── TeamsHeaderTabs.tsx
│   │   ├── TeamsTable
│   │   │   ├── ModelsCell.tsx
│   │   │   └── TeamsTable.tsx
│   │   └── modals
│   │       ├── CreateTeamModal.tsx
│   │       └── DeleteTeamModal.tsx
│   ├── hooks
│   │   └── useFetchTeams.ts
│   └── page.tsx
```

### 组件文件

理想情况下，所有组件文件都应尽可能“哑”（dumb）。它们唯一的工作就是从 hook 或 props 中获取所需数据并渲染到 UI 上。如果某个组件文件变得过大（超过 `300` 行左右），**请将其拆分**为更小的组件。

组件只应放在它会被使用的地方。例如，如果某个组件只被 `teams` 页面使用，它就应该放在 `teams/components` 文件夹中。

**通用组件应移动到最低公共祖先的 components 文件夹中。**

### Hooks

所有 hook 都应是专门的 `hooks` 文件夹中的纯 `.ts` 文件，除非它们充当上下文管理器。

**通用 hook 应移动到最低公共祖先的 hooks 文件夹中。**

### Utils

处理数据所需的任何纯 `.ts` 函数都应放在本地的 `utils.ts` 文件中。
