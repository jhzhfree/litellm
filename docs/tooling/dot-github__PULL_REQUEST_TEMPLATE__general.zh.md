<!-- 整份描述的受众是人类，而非 AI agent：请用平实、简单、
     日常的工程语言书写，极易于解析且一目了然。TLDR、User Flow 和 Caveats 部分尤其如此。
     没有任何内容可写的章节请全部删除，连标题一起删：最终描述中不得出现空空的
     "## Relevant issues" 或 "## Affected release" -->

## 手写 1-3 句描述

<!-- 作者用自己的话写这段，可以留空。AI agent 绝不在此处书写，保持下方的
     占位行原样；更新现有 PR 时，保留作者写过的任何内容。保留此标题
     先说明 PR 为用户做了什么以及为什么，然后写任何保证其长期可用的内容（同步任务、有人负责的配置）
     此处不要用项目符号、表格或代码名称。其他所有内容都放在下方的 Details 块中 -->

[insert handwritten description here]

<details>
<summary>Details</summary>

## TLDR

<!-- 填写下方的项目符号，每条保持简短具体：每条一行，最多约 10 个词
     如果 PR 有意改变现有用户看到的内容或某个界面的行为，请在项目符号下方加一行，以 "Intentional product change:" 开头，描述改变了什么、为什么以及用户失去了什么。审阅者绝不应从 diff 中自行推断出有意做出的 UX 变更 -->

本 PR 解决的问题：

- <blah>
- ...

解决方式：

- <blah>
- ...

## User Flow

<!-- 两个有序列表，Before 和 After，带同一最终用户走完同一任务，严格从该用户的视角书写
     先阅读链接的 issue、工单或客户对话，使流程反映真实应用及其用户实际访问的路由；不要编造通用场景
     每个列表以一句平实的句子开头，说明流程在哪里失败（Before）或成功（After），然后是编号步骤
     保持精简：每个列表目标 3 到 5 步，每步一行，最多约 20 个词，绝不用填充步骤把较短的流程凑数。覆盖 PR 改变的那一条路径，并将变体（大小写、其他字段、第二个端点）作为从句并入其所属步骤，而非单独列步。下方的示例即为目标长度
     每一步都是用户所做或所观察到的事：他们访问的 HTTP 方法和完整 URL、发送的内容，以及可见的返回内容（状态码、错误文本、ID 的形状）。UI 步骤要写出页面 URL 和屏幕上的内容
     不要写 AI-SecurityGw 内部细节：绝不提及函数、文件、数据库表、配置类、钩子、回调或代码路径。"上传返回一个看起来像 OpenAI 自家 `file-abc123` 的 ID，而不是网关返回的乱序 ID" 是正确的；"没有注册 managed-file 行" 是错误的
     在两个列表分叉之前保持逐步完全一致，使改变的步骤一目了然
     如果该 bug 涉及安全或授权后果，请在两个列表末尾写明另一个用户能够或不再能够做什么
     每当新提交改变了 PR 的行为时，都要重新生成本节（包括截图），使其绝不描述较旧的版本
     如果 PR 改变了 Admin UI 页面显示的内容，请在该列表之后紧接着嵌入该页面的前后截图，在同一 URL、同一数据上截取，并将改变的行、字段或控件用红框标出，使读者无需阅读步骤即可发现差异。这些也是 Screenshots / Proof of Fix 的 UI 截图：在此处嵌入一次，并让该章节的 Before 和 After 步骤回指它们，而不是重复图片 -->

示例：

Before：某个应用的流式聊天补全拿不到词元计数，因此其成本面板显示为零

1. 他们发送 POST https://litellm-domain/v1/chat/completions，带有 `"stream": true` 且没有 `stream_options`
2. 最后一个 SSE 数据块带着 `"usage": null` 到达，因此其应用记录为 0 个提示词元和 0 个补全词元
3. 他们打开 https://litellm-domain/ui/?page=logs，看到该请求被记录为 $0 支出

After：同一请求返回了真实的词元计数，因此面板显示真实支出

1. 网关管理员设置 `always_include_stream_usage: true` 并重启网关
2. 开发者发送同样的 POST https://litellm-domain/v1/chat/completions，带有 `"stream": true` 且没有 `stream_options`
3. 最后一个 SSE 数据块现在带有一个 `usage` 对象，其中包含真实的提示词元和补全词元计数
4. https://litellm-domain/ui/?page=logs 显示该请求的支出非零
-->

## 相关 issue

<!-- 例如 "Fixes #000"。如果没有就删除本节 -->

## 受影响的版本

<!-- 仅适用于已发布或 rc 版本中回归问题的修复（性能、内存、崩溃或行为）：写出发生回归的版本，例如 "regression in v1.100.0" 或 "since v1.101.0-rc.1"。仅当回归是 P0 时才添加 `backport-stable` 标签，即其 Linear 工单为 Urgent（无论多小的安全漏洞、数据丢失，或该版本上每个用户的崩溃或中断），因为每个带标签的 PR 都必须在 stable 打标签前 cherry-pick 到烘焙中的 rc 分支；其他所有回归修复都在下一个 rc 中不带标签发布。否则删除本节 -->

## Linear 工单

<!-- 如果你是内部贡献者，请添加 "Resolves " 后跟 Linear 工单号，例如 "Resolves LIT-1234"，以将 Linear 工单链接到 GitHub PR。如果没有，请删除本节而不要猜测 -->

## 提交前检查清单

**在请求 AI-SecurityGw 维护者审阅你的 PR 之前，请完成所有项目**

- [ ] 我添加了有意义的测试
- [ ] 覆盖我改动的那几个测试文件在本地通过，例如 `uv run pytest tests/unit/<your_test_file>.py -v`。将整套测试（`make test-unit-*`、`make test-unit`）留给 CI：它在约 15 分钟内完成，而笔记本电脑可能需要一小时或更久
- [ ] 我的 PR 通过所有必需的 CI/CD 检查（例如 lint、schema.d.ts 同步检查等）
- [ ] 我的 PR 范围尽可能独立；它只解决 1 个具体问题
- [ ] 我 PR 最新提交上的每一次自动审阅都已完成，并且在请求维护者审阅之前，我已处理或回复了其中的每一条发现

## PR 合并延迟？

如果你的 PR 合并出现延迟，请在 [Slack (#pr-review)](https://join.slack.com/t/litellmossslack/shared_invite/zt-3o7nkuyfr-p_kbNJj8taRfXGgQI1~YyA) 上联系 AI-SecurityGw 团队。

## 截图 / 修复证明

<!-- 包含截图、录屏，或命令（例如 curl）+ 输出，以证明你的改动按预期工作
     简单 PR 例外（2026-10-28, #49030）。完全由聚焦检查证明的机械性改动可以跳过前后 e2e。遵循 AGENTS.md 的资格规则，追踪调用方，并验证 bug 修复的回归敏感性。在此记录 <tip SHA>、范围、理由、命令和结果。仅此例外可用测试/静态检查代替。保留 CI 和机器人门禁，重新评估改动的 diff，并遵守明确的 e2e 请求。对于例外，省略 Before/After 框架
     否则证明必须是完整的 e2e，不得使用 mock，在适用处使用真实提供商调用。仅靠 pytest 是不够的。以下格式适用于真实证明
     只展示最新的证明。Before 使用 merge base，After 使用被测试的 tip。行为改变后重新运行受影响的 QA。已验证无变化的 diff 可以携带证明，包括被测试的 SHA、当前 tip、等价性理由和聚焦检查，遵循 AGENTS.md 和 /qa
     使用匹配的 Before/After 大小写标题，带编号的命令和观察到的输出。将共享设置放在它们上方。只有一个 case 时，省略 case 标题
     审阅者必须仅凭正文就能重跑每个 case，因此共享设置要给出网关启动命令、config.yaml、环境变量名（绝不含值）以及所用的客户端代码或 curl，全部与实际运行完全一致。任何超过约 20 行的块都用一行摘要折叠进 <details> 中

### Before (<hash>)

#### <case 1>

1. ...
2. ...

#### <case 2>

1. ...

### After (<hash>)

#### <case 1>

1. ...
2. ...

#### <case 2>

1. ...

     对于 bug 修复：Before 展示复现，After 展示同样的步骤通过
     对于新功能：Before 展示该能力缺失，After 展示其端到端可用
     如果改动适用于全部三个 LLM 端点（/v1/responses、/v1/chat/completions、/v1/messages），请让每个端点各自成为一个 case，而不只是合并成一个
     对于 UI 改动：在相同标题下放置前后截图
     如果主要用例通过 Claude Code 或 Codex 之类的编码工具运行，请像用户一样以交互方式驱动该工具（绝不使用 `claude -p`、`codex exec` 或单独的 curl），并在相同标题下嵌入其面板的前后截图；curl 重放和无头运行可作为额外 case 跟随，但绝不能作为唯一证明 -->

## 类型

<!-- 选择 Pull Request 的类型 -->
<!-- 只保留必要的类型 -->

🆕 新功能
🐛 Bug 修复
🧹 重构
📖 文档
🚄 基础设施
✅ 测试

## 注意事项（如有）

<!-- 按严重程度子标题分组注意事项（### Severe、### High、### Medium、### Low），每组内用简短的项目符号，就像 TLDR 一样：每条一行，最多约 10 个词
     指出已知限制、后续工作，或审阅者应注意的任何事项
     只包含有注意事项的层级；删除空层级
     - Severe：PR 有意交付内容所固有的，即使代码按预期工作也存在：
       它可能使运行中的部署降级或宕机（例如缓慢或锁表的启动迁移），
       按设计重写数据、有意破坏现有工作流，或改变认证行为。运维人员必须在上线前围绕它做好规划
     - High：非预期的漏洞：正确性、安全、数据丢失或向后兼容性 bug，
       按现状发布不安全
     - Medium：有人可能遇到的真实缺口，但有变通方法或影响范围较窄
     - Low：其他值得注意的事项：命名、清理、无人遇到的边缘情况
     只要对人类读者更清晰，项目符号可以任意层级嵌套：层级优于一长行
     如果你假设了某件事而非测试过它，例如"仅在开启 X 时复现"或"没有用户可观察的行为差异"，
       也请在此列出，并说明如果假设错误会出什么问题
     如果没有，请删除本节 -->

## QA 运行手册

<!-- 仅当你的 PR 修改 tests/e2e 时才需要；否则删除本节

对于你添加或修改的每个 e2e 测试，列出审阅者可以手动对照真实网关复现的步骤，与测试断言 1:1 对应：每个测试一个顶层项目符号，给出其 pytest node id，然后用平实语言说明它证明了什么，接着是一个嵌套的 "- [ ]" 清单，其中每一项都是具体动作（路由、请求体、预期响应），最后一项是示例中所示的健全性检查步骤。注明环境前提（提供商凭据、配置标志）以及手动运行会遇到的任何细节。完整示例见 PR #32914 和 #32963

示例检查清单：

- tests/e2e/quota_management/ratelimit/test_rate_limit_e2e.py::TestKeyRateLimits::test_rpm_limit_blocks_over_limit - 一个每分钟允许 2 次请求的密钥恰好服务 2 次并拒绝第 3 次
  - [ ] 生成一个受限密钥：curl -X POST http://localhost:4000/key/generate -H "Authorization: Bearer $AI_SECURITYGW_MASTER_KEY" -d '{"rpm_limit": 2}'
  - [ ] 在一分钟内用该密钥发送三次 /v1/chat/completions 请求
  - [ ] 期望前两次返回 200，第三次返回 429 并指明 rpm 限制
  - [ ] 健全性检查：添加此测试是有意义的，不是敷衍了事（例如断言实际预期支出而非仅 spend > 0），也不太可能不稳定

- tests/e2e/management/test_management_e2e.py::TestModelRoutes::test_model_create_appears_in_ui - 通过 API 创建的部署出现在 Admin UI 模型页面
  - [ ] 用主密钥、一个 bedrock 模型和 aws_region_name 执行 POST /model/new（需要 STORE_MODEL_IN_DB=True 和 AWS 凭据）
  - [ ] 打开 http://localhost:4000/ui/?page=models，期望看到一个显示返回的 model id 的部署行
  - [ ] 健全性检查：添加此测试是有意义的，不是敷衍了事（例如断言实际预期支出而非仅 spend > 0），也不太可能不稳定
-->

## 最终确认

- [ ] 测试检查了正确的内容，包括边缘情况，并且在此 PR 之后，相应真实客户用例中的回归不再可能发生

</details>
