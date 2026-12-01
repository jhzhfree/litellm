# Chat UI Design Reference

构建聊天 UI 功能的实操指南。请原样复制模式，不要自行发挥间距、颜色或组件。

独立的 `/ui/chat` 工作区共享仪表盘的导航原语、页头、账户菜单、排版和主题 token。之前的 Moyai 玻璃拟态处理使 Chat 看起来像另一个产品。请将 Chat 的会话工具和特定路由导航保持在共享视觉语言之内。

> **代理：** 请连同此文件一起阅读 `AGENTS.md`。其中包含决策树、提交前检查清单，以及决定何时使用此处每种模式的规则。本文件说明_是什么_；`AGENTS.md` 说明_何时以及如何使用_。

---

## Stack

- **Next.js 16** App Router、TypeScript
- **Tailwind CSS v4** — 共享原语和工具类，Chat 特定的内容布局位于 `moyai/moyai-chat.css`（主页、输入框和会话记录）
- **shadcn/ui**：从 `@/components/ui/*` 导入。当前可用：`alert-dialog`、`badge`、`bubble`、`button`、`card`、`collapsible`、`dialog`、`input`、`input-group`、`label`、`popover`、`scroll-area`、`select`、`separator`、`sheet`、`skeleton`、`sonner`、`switch`、`table`、`tabs`、`textarea`、`tooltip`。组合聊天功能时请使用这些共享原语
- **lucide-react** — 唯一的图标库，UI 中不要使用 emoji
- 仪表盘字体，从应用根目录继承。不要单独下载字体，也不要使用 Chat 专用调色板

---

## Tokens

切勿硬编码十六进制值。请通过 Tailwind 类使用这些 CSS 变量，所有变量均已确认存在于 `src/app/globals.css` 中。

`ChatShell` 和 portal 对话框仅在 Chat 特有的消息和编辑器别名上使用 `.chat-theme`。不要覆盖共享的前景色、背景色、侧边栏、主色或字体 token。浅色和深色模式均使用仪表盘主题。

### Surfaces

内容区域使用纯色 `bg-background`，导航使用 `bg-sidebar`，分隔线使用 `border-border`。不要使用玻璃效果、点阵/网格背景、渐变或装饰性阴影。输入框应有低调的边框和可见的焦点状态。模型选择、附件、工具和发送按钮仍位于其操作行中。

欢迎视图包含标题、输入框和紧凑的提示词快捷方式。快捷方式仅填充草稿而不提交。最近的会话应放在侧边栏中，不要显示空计数区域。运行和存储警告仅在适用时显示，不要作为常驻的空闲帮助文本。

独立的 `ChatModelPicker` 从输入框操作行中展示账户的聊天模型和图像生成模型。其 portal popover 带有 `.chat-theme`；请确保模型名称、能力和选中状态在两种主题下均清晰可读。附件和 MCP 工具保留在输入框旁边。

侧边栏中的 **Models** 目标会在同一外壳内打开 `/ui/chat/models`。它以只读 `chat` 变体复用现有的 Model Hub 目录、筛选器、定价和详情。管理员看到经过身份验证的目录，其他用户看到已发布的目录，与仪表盘现有的访问规则一致。该页面使用 `.moyai-models-page` 实现滚动，使用 `.chat-model-hub-card` 呈现带边框的仪表盘表面。Portal 模型详情带有 `.chat-theme`；目录管理和其他 hub 标签页保留在仪表盘中。

在模型搜索旁的单选下拉列表中显示可用提供商。“All providers” 会清除提供商筛选条件，同时保留其他筛选条件。下拉列表包含提供商徽标，并在其 portal 中使用 Chat 主题。提供商徽标复用现有资源映射；白色徽标底板可在两种主题下保留原始资源的颜色和对比度。未知或加载失败的徽标回退为提供商首字母。模型列表使用紧凑的搜索和能力控件、低调的分隔线，并在模型名称旁显示提供商标识。请将这些样式限定在 Chat 范围内。

### Colors

| Token                         | Tailwind 类                           | 用途                                                       |
| ----------------------------- | ------------------------------------- | ---------------------------------------------------------- |
| `--background`                | `bg-background`                       | 主内容区域、输入表面                                       |
| `--foreground`                | `text-foreground`                     | 主要文本                                                   |
| `--card`                      | `bg-card`                             | 卡片、popover 和对话框表面                                 |
| `--muted`                     | `bg-muted`                            | 表头行、轻微填充                                           |
| `--muted-foreground`          | `text-muted-foreground`               | 次要/辅助文本、时间戳                                      |
| `--border`                    | `border-border`（或单独的 `border`）  | 所有 1px 分隔线                                            |
| `--primary`                   | `bg-primary` / `text-primary`         | 发送按钮、勾选标记、活动链接                               |
| `--destructive`               | `bg-destructive` / `text-destructive` | 删除、错误操作                                             |
| `--sidebar`                   | `bg-sidebar`                          | **左侧侧边栏背景——使用此项，而非 `bg-secondary`**          |
| `--sidebar-foreground`        | `text-sidebar-foreground`             | 侧边栏文本                                                 |
| `--sidebar-accent`            | `bg-sidebar-accent`                   | 活动/悬停导航项填充                                        |
| `--sidebar-accent-foreground` | `text-sidebar-accent-foreground`      | 活动导航项文本                                             |
| `--sidebar-border`            | `border-sidebar-border`               | 侧边栏自身的分隔线/右边框                                  |

**已知陷阱：** 在仪表盘主题中，通用 `--accent`、`--secondary` 和 `--muted` 的值可能相同。请始终使用侧边栏专用 token，而不要依赖通用 token 偶然产生的对比度。规则：

- 侧边栏容器：`bg-sidebar`，绝不使用 `bg-secondary` 或 `bg-accent`。
- 活动/选中的导航项：`bg-sidebar-accent text-sidebar-accent-foreground`，绝不在侧边栏内单独使用 `bg-accent`。
- 在其他任何使用 `bg-accent`/`bg-muted` 表示悬停/选中状态的地方，发布前请确认容器本身不是 `bg-accent`/`bg-secondary`/`bg-muted`——检查 `globals.css` 中的值，不要靠猜测。

### Status colors (semantic — don't substitute)

| 状态                | 类                                                       | 用途                        |
| ------------------- | -------------------------------------------------------- | --------------------------- |
| 成功/已连接         | `text-emerald-600 dark:text-emerald-400`                 | 已完成、已连接、就绪        |
| 运行中/警告         | `text-amber-600 dark:text-amber-400`                     | 进行中、即将过期            |
| 错误                | `text-red-600 dark:text-red-400`（或 `text-destructive`） | 失败、已过期                |
| 信息                | `text-muted-foreground`                                  | 提示信息                    |

---

## Typography

```tsx
// Page/greeting heading
<header className="moyai-chat-home-header">
  <h1>What are we working on?</h1>
</header>

// Section heading (panel titles: "Your API Keys", "Your Usage")
<h2 className="text-base font-semibold tracking-tight">Your Usage</h2>

// Body text
<p className="text-sm text-foreground">Body</p>

// Secondary / helper text
<p className="text-xs text-muted-foreground">Helper</p>

// Table header
<th className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Col</th>

// Monospace (keys, IDs, JSON, tool args)
<span className="font-mono text-xs">sk-...abcd</span>
```

**规则：**

- 标题使用 `tracking-tight`
- 切勿为次要文本设置 `text-foreground/50` 或 `text-foreground/70`，请使用 `text-muted-foreground`
- 等宽字体用于：脱敏密钥、会话/工具调用 ID、工具参数、JSON 值

---

## Spacing

4px 基础网格。

| 场景                               | 值                                          |
| ---------------------------------- | ------------------------------------------- |
| 侧边栏外边距                       | `p-3`                                       |
| 导航项内边距                       | `px-2.5 py-2`                               |
| 行内图标与标签间距                 | 导航项中使用 `gap-2.5`，其他位置使用 `gap-1.5` |
| 区块分隔线外边距                   | `mx-2`                                      |
| 面板内容内边距                     | `px-8 py-8`                                 |
| 卡片/带边框 div 的内部内边距       | `p-4`                                       |
| 对话框主体内边距                   | `px-6 pb-6`                                 |

---

## Border Radius

```tsx
rounded - md; // 8px — buttons, inputs, nav items, bordered divs
rounded - lg; // 10px — panel cards, table containers
rounded - xl; // 12px — shared panels
rounded - lg; // 8px — user message bubbles
rounded - full; // pills, avatars, status dots
```

---

## Components

### Button

始终使用 shadcn `Button`，绝不使用手写 Tailwind 的原始 `<button>`，即使只是图标触发器。如果某个元素是否算“按钮”存在争议（例如导航行、建议药丸标签），也应为其指定 `variant`。

```tsx
import { Button } from "@/components/ui/button"

<Button>Send</Button>
<Button variant="outline">Cancel</Button>
<Button variant="ghost">Nav item / low-emphasis</Button>
<Button variant="destructive">Delete</Button>
<Button variant="ghost" size="icon"><Settings className="size-4" /></Button>

// Loading
<Button disabled={loading}>
  {loading && <Loader2 className="size-4 animate-spin" />}
  Save
</Button>
```

尺寸：`default`（h-9）、`sm`（h-8）、`xs`（h-6）、`lg`（h-10）、`icon`（size-9）、`icon-sm`（size-8）、`icon-xs`（size-6）。

### Sidebar nav item

使用 `components/shared/Sidebar` 中的 `Sidebar`、`SidebarContent`、`SidebarFooter` 和 `SidebarMenuButton`。两个工作区均使用 `SidebarBrand`、`ViewSwitcher` 和 `DashboardHeader`。Chat 具有紧凑的账户菜单，保留现有身份、Settings 和 Sign out 操作。主题位于共享顶栏中。网关账户偏好设置和管理员控件保留在网关中。保持共享的展开宽度 280px、折叠宽度 72px、页头 56px 和移动端断点 768px。

空白输入框使用一个 New Chat 操作；不要通过 Chats 目标重复该操作。Chat 保留 Models、Integrations、Workspace 和会话历史。Chat 没有网关级的页头搜索或 worker 选择器。侧边栏中的搜索会话拥有 Cmd/Ctrl+K，包括侧边栏折叠或移动端场景。移动端导航使用与仪表盘相同的 Sheet 处理。

会话标题显示在共享页头中。请勿在第二个内容页头中重复显示。路由页面保留其内容特定的标题和操作。

### Routed panel (Integrations, Credentials, API Keys, Usage)

```tsx
<div className="flex-1 min-h-0 overflow-auto w-full py-8 px-8">
  <PanelComponent />
</div>
```

面板内容不设置最大宽度限制，与仪表盘其他页面保持一致（已验证：`(dashboard)/api-keys/ApiKeysDashboard.tsx` 没有宽度限制）。此处之前使用较窄的 `max-w-[800px]`，导致宽表格（Keys）在真实显示器上显得局促；请勿重新引入。

---

## Icons

仅使用 `lucide-react`。行内/导航使用 `size-4`（16px），独立操作使用 `size-5`（20px），徽标/小按钮内使用 `size-3.5`（14px）。

---

## Dos and Don'ts

| 要做                                                                   | 不要做                                                                            |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 每个可点击控件都使用 `Button`（任意变体）                              | 使用手写 Tailwind 的原始 `<button>`                                               |
| 侧边栏表面使用 `bg-sidebar` / `bg-sidebar-accent`                      | 侧边栏表面使用 `bg-secondary` / `bg-accent`（值相同，零对比度）                   |
| 区块标签页使用 `Tabs variant="line"`                                  | 默认 `Tabs` 变体 + 手动 `border-b-2` 覆盖                                         |
| 面板/列表内容使用 Skeleton 加载占位                                    | 获取数据时使用 Spinner 或空白屏幕                                                 |
| 次要文本使用 `text-muted-foreground`                                   | `text-foreground/50`、`text-foreground/60`、`text-foreground/70`                  |
| 破坏性确认使用 `AlertDialog`                                           | 立即删除，或手写确认逻辑                                                          |
| 使用前确认 prop/变体存在于 `components/ui/*.tsx` 中                    | 因为另一个 shadcn 应用有该 prop，就假定它存在                                     |
| 使用由根 sonner 实例支撑的 `@/lib/toast` 中的 `toast`                   | 引入第二个相互竞争的 toast 库                                                     |

---

## Known gaps (tracked, not blockers)

Card、Textarea 和 sonner 均已安装。本文档早期版本将它们列为缺失并鼓励并行实现；请使用上述共享实现。

共享侧边栏原语位于 `components/shared/Sidebar` 中。请使用它们，而不要手写单独的侧边栏轨道。

## File Structure

```
src/components/chat/
  ChatShell.tsx          # Desktop navigation / mobile Sheet, shared across all /chat/* routes
  ConversationList.tsx   # Date-grouped chat list and conversation search
  ChatMessages.tsx       # Shared list and single-message rendering (user, assistant, tool)
  MCPAppsPanel.tsx       # Integrations grid + detail view
  MCPConnectPicker.tsx   # MCP server toggle popover
  MCPCredentialsTab.tsx  # OAuth credentials table
  KeysPanel.tsx          # API key viewing + rotation
  UsagePanel.tsx         # Spend/usage analytics
  types.ts               # Shared TypeScript types
  useChatHistory.ts      # Chat persistence hook
  design.md              # This file
  AGENTS.md              # When/how to apply this file
../../contexts/ChatShellContext.tsx  # Cross-route state: MCP server selection, conversation history
../../app/chat/                      # Route tree: page.tsx (chats), layout.tsx (auth gate + shell),
                                      # integrations/, credentials/, api-keys/, usage/
```
