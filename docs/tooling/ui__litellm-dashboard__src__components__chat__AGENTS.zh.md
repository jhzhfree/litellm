# Chat UI — Agent Instructions

请先阅读 `design.md`。该文件说明_是什么_（token、组件、模式）。本文件说明_何时以及如何使用_：针对模糊情况的决策树，以及完成前需要执行的检查清单。

此目录以前曾偏离自身规范——一个手写的 `<button>` 侧边栏导航项在一次会话中经历了五次临时配色尝试（不可见的 `bg-accent`、几乎看不见的阴影、不可见的 `bg-primary/10`、在圆角处被裁剪的 `border-l-2`），最后才找到真正的修复方案：使用 `bg-sidebar-accent`，这是一个早已存在却从未被检查的 token。下面每条规则都是为了防止这种特定失败模式：**伸手去拿看起来合理的 Tailwind 类，而不是检查设计系统已经提供了什么。**

---

## Decision tree: "I need a new UI element"

1. **`design.md` 是否已经展示了这个确切模式？** 请原样复制。不要为了“匹配”其他内容而重新设计它——如果需要外观不同，那应该是更新 `design.md`，而不是一次性偏离。
2. **它是可点击的元素吗？** 那就必须是 `Button`（某种变体/尺寸），没有例外。绝不使用原始 `<button>`。如果没有合适的变体，这说明应重新阅读 `design.md` 中的 Button 部分，而不是在 `<button>` 上手写类。
3. **是否需要为“selected”/“active”/“hover”设置颜色？** 在选择类之前：
   - 请读取 `src/app/globals.css` 中您即将使用的类的实际值。不要假定 `accent` ≠ `secondary` ≠ `muted`——在此主题中它们是相同的。请根据_实际容器_背景确认对比度，而不是依据您脑海中的通用 Tailwind 调色板。
   - 如果元素位于侧边栏内，请使用 `sidebar-*` token 系列（`bg-sidebar`、`bg-sidebar-accent`、`text-sidebar-accent-foreground`），而不是通用 token。
4. **您想使用的 shadcn 原语是否不在 `src/components/ui/` 中？** 请先查看 `design.md` 中的“Known gaps”列表——如果是 `Card`、`Textarea`、`sonner` 或 `Sidebar` 块，请使用文档记录的替代方案。如果是其他完全缺失的内容，请停止并提出标记。不要在聊天组件内手写并行实现。
5. **仍然不确定？** 在专门为 Chat 发明新模式之前，请先 grep 此目录和 `src/app/(dashboard)/`，查找相同 UI 概念的现有实例（例如“仪表盘其他部分如何渲染数据表”）。聊天 UI 应该看起来像应用的其他部分，而不是自己的产品。

## Decision tree: "I'm fixing a bug in an existing component"

1. 先复现问题——实际加载页面，不要仅从阅读代码推断。
2. 如果是视觉问题（颜色错误、间距错误、元素错位），请在修改类之前先检查_组件_本身是否是正确的原语。手写 `<button>` 出现颜色问题，通常将其替换为 `Button` 比修复颜色更好，因为颜色问题往往是缺少组件内置状态处理的症状。
3. 修复根本原因，而不是您看到的症状。“活动标签页的高亮不可见”直到_第二次_尝试才被正确修复——第一次修复（细微阴影）只处理了症状（不够明显），却没有追问为何 `bg-accent` 一开始就没有对比度。
4. 修复后，请在同一文件和同级文件中查找相同的错误模式。如果某个导航项存在对比度问题，请在认为完成之前检查该模式是否在其他位置被复用。

## When it's OK to deviate from `design.md`

- 该模式在此代码库中确实尚不存在，且添加缺失的 shadcn 组件（例如真正的 `Sidebar` 块、`Textarea`、`sonner`）超出当前变更范围。请使用“Known gaps”中文档记录的替代方案，不要因此阻塞任务——但也不要发明与书面记录_不同_的替代方案。
- 您正在更新 `design.md` 本身，因为原有模式是错误的（例如 `bg-secondary` 侧边栏搭配 `bg-accent` 活动项的组合，发布时零对比度）。在这种情况下，请在同一次变更中更新 `design.md`，并说明错误之处以及新模式为何正确——不要留下过时指引供下一个代理照抄。

绝不要静默偏离。如果您临场发挥，下一个代理（或六个月后的您）会将这种临场发挥当作标准照抄。

## Pre-commit checklist

在认定聊天 UI 变更完成之前，请逐项检查：

- [ ] 每个可点击元素都是 `Button` 变体，而不是原始 `<button>`——在 diff 中搜索 `<button`，并说明保留的每一项理由（聊天输入框中紧贴 textarea 的图标按钮及类似真正自定义控件是唯一可接受的例外，导航项和对话框操作不算）。
- [ ] 您添加的每个颜色类都确实与容器形成对比——已在 `globals.css` 中检查，而非假定。
- [ ] 侧边栏范围内的元素使用 `sidebar-*` token，而不是通用 `accent`/`secondary`/`muted`。
- [ ] 没有新增 `text-foreground/NN` 透明度技巧——请使用 `text-muted-foreground`。
- [ ] 加载状态使用 `Skeleton`，而不是裸 Spinner，除非是按钮自身的进行中状态。
- [ ] 如果是区块标签页，Tabs 使用 `variant="line"`。
- [ ] 破坏性操作通过 `AlertDialog` 进行。
- [ ] 对修改过的文件，`npx tsc --noEmit -p .` 无错误。
- [ ] 对所有手工编辑的文件运行 `npx prettier --write <files>`（不要让格式漂移导致二次评审）。
- [ ] 已在浏览器中实际打开页面并查看变更——即使按代码“应该”正确渲染，违反设计系统且实际未正确显示仍是错误。
- [ ] 如果您更改或发现了 `design.md` 中的缺口，请在同一次提交中更新 `design.md`，不要留到以后。
