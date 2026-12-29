对于 URL 查询状态（标签页、筛选器、分页、深链接），请遵循 [.agents/skills/url-state/SKILL.md](../../ui/litellm-dashboard/.agents/skills/url-state/SKILL.md)

绝不要将 AI-SecurityGw 词元或 API 密钥放入 `localStorage`。`localStorage` 在浏览器关闭后仍然存在。优先使用 `httpOnly` cookie，或者最多使用 `sessionStorage`，并理解任何 Web 存储都可被注入脚本读取（XSS），只有 httpOnly cookie 不能被读取

当你修复 `eslint-suppressions.json` 中已获豁免的 lint 违规时，运行 `eslint . --prune-suppressions` 并提交更新后的基线，使门禁逐步收紧，而不是留下过时的抑制项

`src/lib/http/schema.d.ts` 由代理的 OpenAPI 规范生成。绝不要手工编辑它。在更改任何后端路由或请求/响应模型，或升级依赖之后，运行 `npm run gen:api` 并提交结果，因为规范包含每一条路由，而不仅仅是仪表板调用的路由（CI 的 `lint / ui-api-types` 会强制检查这一点）

测试分为三层，名称采用标准定义。`Foo.test.tsx` 是单元测试：一个模块，协作者由替身替代，没有多组件树，并且应在毫秒级运行。`Foo.integration.test.tsx` 用真实子组件渲染真实组件树，只桩掉网络边界。每个用例耗时数秒，因此它通过证明单元测试无法触达的接线关系来证明自己的价值。浏览器级测试位于 `tests/e2e/ui/`，是针对运行中代理的 Playwright 规范

不要测试 shadcn 和 Base UI 已经保证的内容，例如悬停时打开工具提示、弹窗相对触发器定位、对话框中的焦点陷阱和 Escape、菜单或 select 中的键盘移动，以及打开和关闭动画。那些是库的契约，测试它们只会在我们重新设置样式或移动页面时失败。测试我们放进原语中的内容，以及由此产生的结果，例如工具提示携带的文本、select 提供的选项，或确认按钮发送的请求。用最直接的方式触达这些内容，通过点击、键盘或页面渲染的数据，而不是通过悬停竞态。如果我们在 `src/components/ui/` 中改变了某个原语的行为，它的测试应作为 `*.test.tsx` 与该原语放在一起，绝不要放在借用页面作为宿主的页面规范中

当一个组件持有值得断言的逻辑时，把逻辑提取出来并在那里做单元测试，而不是通过渲染来驱动它。`CreateMCPServer` 就是范例：它的 payload 构造位于 `createServerPayload.ts`，带有 46 个在个位数毫秒内运行的单元测试，而 `CreateMCPServer.integration.test.tsx` 只保留证明表单字段到达正确 payload 键的用例。为了断言一个对象形状而渲染整个模态框的测试属于第一类，而不是第二类

大部分套件早于这种划分，尚未分类，因此一个没有后缀的 `*.test.tsx` 并不能证明该文件真的是单元测试。请对你触及的内容进行分类

断言用户能够感知的东西，并且要足够精确，使行为破坏时测试会失败。`eslint-plugin-testing-library` 和 `eslint-plugin-jest-dom` 强制执行其中的机械部分。启用的规则中有两条存在，是因为它们捕获的失败是静默的而非表面化的：`await-async-queries` 捕获未 await 的 `findBy*`，其返回的 Promise 永远为真，使整个断言空洞无效；`no-wait-for-side-effects` 捕获 `waitFor` 回调内部的工作，这些工作会在每次轮询时重试。优先使用 `findBy*`，而不是把 `getBy*` 包在 `waitFor` 里，并让 `waitFor` 回调只包含单个断言

不要信任这两个插件的 `eslint --fix`。批量修复套件产生了七种不同的损坏输出。四种会大声失败：`no-wait-for-side-effects` 和 `no-wait-for-multiple-assertions` 把语句提升到 `waitFor` 回调之外，却留下它读取的 `const` 在回调内；`prefer-enabled-disabled` 在主体带有类型断言时丢掉一个右括号；`prefer-presence-queries` 换成了一个从未解构的查询；`prefer-in-document` 在值仍被当作数组索引时把 `getAllBy*` 收敛为 `getBy*`。两种会静默失败，这更糟：`prefer-checked` 把 `checked` 属性换成 `.checked` 属性，而单选框可以设置其中一个却不设置另一个；`prefer-to-have-text-content` 把任意字符串包进 `new RegExp()` 而不转义，因此 `toContain("100K+ requests")` 变成了意为“100 后跟一个或多个 K”的模式。最后这种能编译、能干净通过 lint，并且一直通过，却不再断言它所说的内容。给 `toHaveTextContent` 传入普通字符串，它本来就是子字符串匹配。分批对少量文件运行修复器并阅读 diff

`jest-dom/prefer-to-have-value` 保持关闭，因为它的修复器在这里是错的，而不只是吵闹。它匹配名称中包含 “value” 的任意属性，因此会把 `toHaveAttribute("aria-valuenow", n)` 重写为 `toHaveValue(n)`，而 jest-dom 的 `toHaveValue` 只支持表单控件，所以该断言会在仪表板渲染的 `role="meter"` 元素上失败。请使用 `toHaveAttribute` 断言 ARIA value 属性

当测试只需要某个字段持有一个值时，使用 `fireEvent.change` 而不是 `user.type`。`user.type` 为每个字符派发一个事件，并且每次都重新渲染整个表单，这就是为什么一个表单测试可能耗掉七秒。在输入本身就是要测试的行为时保留 `user.type`：逐键过滤的自动补全、防抖、按键处理器，或任何 Base UI combobox，它们的过滤状态由真实键盘输入驱动，不会对原始 change 事件做出反应

只有当组件库没有暴露可查询的角色、标签、标题或 ARIA 状态时，测试才可以触达该组件库自身的 CSS 类。先检查：shadcn 原语会转发角色和 `aria-label`，共享表单字段会把标签与控件关联起来，因此两者都可通过无障碍方式触达。当没有无障碍标识能识别元素时，优先使用 `data-slot` 属性，原语会有意设置它并将其视为稳定。当标签无法解析时，怀疑控件而不是测试，因为一个解构 props 却未展开的自定义包装器会丢掉字段生成的 `id`，使渲染出的标签指向空处

超出已启用集合的规则是针对整个套件评估后决定关闭的，而不是记录在预算文件中，因为允许任意处违规的上限比诚实的缺口更糟。`no-node-access` 和 `no-container` 是首先值得重新审视的，因为它们能捕获上面那些规则只是劝阻的 DOM 考古行为。`prefer-implicit-assert` 和 `prefer-explicit-assert` 互相矛盾，因此两者都未启用

绝不要运行完整单元测试套件（不带路径的 `npx vitest run`）。它有 380 个文件和数千个测试，会让机器饱和数分钟，而且 CI 无论如何都会运行它。只运行你的改动触及的测试文件，加上任何其失败可能由你的改动解释的文件，通过传入显式路径来实现

类型测试是 `*.test-d.ts` 文件，由 `types` vitest 项目运行（`npm run test:types`）。不要把它们放在 `src/app/(dashboard)/` 路由组中。Vitest 按路径将 tsc 错误匹配回测试文件，括号会破坏该匹配，然后 `ignoreSourceErrors: true` 会把错误当作来自源文件而丢弃。测试仍然会收集，仍然报告通过，因此括号目录下方的 `.test-d.ts` 无论断言什么都是绿色的。通过破坏它所守护的类型并观察它失败，确认任何新测试确实有效

<!-- BEGIN:nextjs-agent-rules -->

## 这不是你所了解的 Next.js

此版本包含破坏性变更 —— API、约定和文件结构都可能与你的训练数据不同。在编写任何代码之前，请阅读 `node_modules/next/dist/docs/` 中的相关指南（从该文件所在目录解析；在 monorepo 中，`next` 包可能在仓库根目录不可见）。注意弃用通知。

此块由 `next dev` 编写并重新添加 —— 可在 `node_modules/next/dist/server/lib/generate-agent-files.js` 验证。从 diff 中移除它只会重新产生未提交的变更；随你的工作一起提交它才能保持工作树干净。

<!-- END:nextjs-agent-rules -->
