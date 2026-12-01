---
name: url-state
description: Read or write dashboard URL query state (tabs, filters, pagination, deep links, demo flags) with nuqs instead of raw history or URLSearchParams
metadata:
  internal: true
---

# URL 状态

仪表板会响应的查询参数应通过 nuqs 处理：使用 `useQueryState` 或 `useQueryStates`，并配合来自 `"nuqs"` 的解析器。不要为这些状态调用 `window.history.pushState` 或 `replaceState`、手工编辑 `URLSearchParams`，或解析 `useSearchParams().get(...)`。原始写入会绕过 nuqs，导致同一键上的其他 hook 过期，并且排队中的 nuqs 更新可能覆盖它们

在解析器中校验，而不是读取后再校验。对枚举使用 `parseAsStringLiteral`，对列表使用 `parseAsInteger`、`parseAsBoolean`、`parseAsArrayOf`，对默认值使用 `.withDefault`，当线上格式是自定义格式时（例如 `demo=1`）使用 `createParser`。将解析器映射保存在模块常量中，并在同一键的所有读取方和写入方之间共享

用 `setter(null)` 清除参数；nuqs 会保留无关参数和 hash。更新默认替换历史记录，当该变更应当成为后退按钮的一步时传入 `{ history: "push" }`。到达时只消费一次的参数（深链接或 OAuth 返回标记）会在 hook 值的 `useState` 初始化器中捕获，然后在挂载 effect 中用 setter 清除

对于永不因 URL 变化而重新渲染的一次性读取，原始读取是可以的：OAuth 回调页面、登录、旧版 `?page=` 重定向和 `networking.tsx`

在添加 hook 之前先复用现有辅助函数：`src/hooks/useUrlTab.ts` 中的 `useUrlTab`、`src/components/shared/DataTable` 中的 `useUrlTableState`，以及路由模块 `src/components/lens/route.ts` 和 `src/components/logs/request/logDetailRouting.ts`

在测试中，使用 `tests/test-utils.tsx` 中的 `renderWithProviders` 渲染，传入 `searchParams` 作为初始 URL，并用 `onUrlUpdate` 断言写入。当测试直接断言 `window.location` 时，将渲染包在来自 `nuqs/adapters/react` 的 `NuqsAdapter` 中；写入是异步刷新的，因此要在 `waitFor` 中断言。对于绑定到 URL 状态的输入，用一次 `fireEvent.change` 设置值，而不是 `user.type`，因为按键之间的重新渲染移动焦点会导致不稳定

关于解析器和选项详情，请参阅 [nuqs docs](https://nuqs.dev/docs)
