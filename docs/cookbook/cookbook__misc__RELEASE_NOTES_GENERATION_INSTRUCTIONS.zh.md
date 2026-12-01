# LiteLLM 发布说明生成指南

本文档为 AI 智能体提供全面的指令，用于按照既定的格式和风格为 LiteLLM 生成发布说明。

## 必需输入

1. **发布版本**（例如 `v1.77.3-stable`）
2. **PR Diff/变更日志** - 包含标题和贡献者的 PR 列表
3. **上一版本提交哈希** - 用于比较模型定价变更
4. **参考发布说明** - 使用最近的稳定版本（v1.76.3-stable、v1.77.2-stable）作为模板，以保持格式一致

### 解析暂存 PR

GitHub 发布页面（例如 `https://github.com/BerriAI/litellm/releases/tag/v1.83.3-stable`）**不会**直接列出真正的变更日志。"What's Changed" 部分包含的是**暂存 PR**，每个暂存 PR 都打包了许多单独的提交/PR。例如：

- `Litellm oss staging 03 14 2026 by @RheagalFire in #23686`
- `Litellm ryan march 16 by @ryan-crabbe in #23822`

要获取真正的变更日志，您**必须**逐个点击进入每个暂存 PR（例如 `#23686`、`#23822`），打开其 **Commits** 选项卡，并提取每一个底层提交/PR（查找提交标题中的 `(#NNNNN)` 后缀）。发布说明中分类的是这些底层 PR——而不是暂存 PR。切勿将暂存 PR 的标题当作单条变更日志条目。

**重要——暂存 PR 并非完整的来源。** 某些 PR 会在暂存 PR *之前* 落入发布分支，因此无法通过 `gh api /pulls/<staging>/commits` 访问。GitHub 在发布页面上自动生成的 "What's Changed" 也会遗漏这些 PR。要捕获发布中的每个 PR，您**必须**额外遍历上一次发布的提交与本次发布的提交之间的完整 git log 范围：

```bash
git fetch origin --tags
git log <prev_release_commit>..<this_release_commit> --oneline | grep -oE '#[0-9]+' | sort -u
```

将暂存 PR 遍历得到的 PR 集合与 `git log` 得到的 PR 集合取并集。任何出现在 `git log` 中但不在您暂存展开集合中的 PR，几乎可以肯定是直接合并到发布分支的内容 PR——使用 `gh pr view <N>` 获取其标题/正文并对其进行分类。不要仅将 GH 发布正文或暂存 PR 当作权威列表。

**新贡献者的健全性检查。** GH 发布正文中的 "New Contributors" 列表只是一个*下限*，并不权威。对于出现在发布中的每个 PR 作者（包括来自暂存的底层 PR 以及仅通过 `git log` 发现的 PR），请通过运行以下命令核实其是否为首次贡献者：

```bash
gh api "search/issues?q=is:pr+author:<login>+repo:BerriAI/litellm+is:merged&sort=created&order=asc" --jq '.items[0] | {n:.number, merged:.closed_at}'
```

如果作者最早合并的 PR 编号与该发布窗口中的某个 PR 匹配，则他们是新贡献者。如果其最早合并的 PR 早于上一次发布标签，则他们不是。不要盲目复制 GH 发布正文的列表——它既可能遗漏贡献者（通过较旧的 dev 分支合并的 PR），也可能错误地纳入那些在此窗口中的"首个" PR 实际上并非其人生中首个 PR 的贡献者。

## 分步流程

### 1. 初始设置与分析

```bash
# 检查模型定价变更的 git diff
git diff <previous_commit_hash> HEAD -- model_prices_and_context_window.json
```

**关键分析要点：**
- 新增模型（查找新条目）
- 移除的弃用模型（查找已删除的条目）
- 定价更新（查找成本变更）
- 功能支持变更（工具调用、推理等）

### 2. 发布说明结构

遵循以下确切结构，基于最近的稳定版本（v1.76.3-stable、v1.77.2-stable、v1.77.5-stable）：

```markdown
---
title: "v1.77.X-stable - [关键主题]"
slug: "v1-77-X"
date: YYYY-MM-DDTHH:mm:ss
authors: [standard author block]
hide_table_of_contents: false
---

## 部署此版本
[Docker 和 pip 安装选项卡]

## 主要亮点
[3-5 条重大功能要点 - 优先突出 MCP OAuth 2.0、定时密钥轮换和重大模型更新]

## 新提供商与端点

### 新提供商
[包含 Provider、Supported Endpoints、Description 列的表格]

### 新 LLM API 端点
[可选表格，用于新增端点，包含 Endpoint、Method、Description、Documentation 列]

## 新模型 / 更新的模型
#### 新模型支持
[模型定价表]

#### 功能
[按提供商组织的特定提供商功能]

### 错误修复
[按提供商组织的特定提供商错误修复]

## LLM API 端点
#### 功能
[按 API 类型组织的特定 API 功能]

#### 错误
[常规错误修复]

## 管理端点 / UI
#### 功能
[UI 和管理功能 - 按 Proxy CLI Auth、Virtual Keys、Models + Endpoints 等功能分组]

#### 错误
[与管理相关的错误修复]

## AI 集成

### 日志
[按提供商组织的日志集成，附带正确的文档链接，包含 General 子章节]

### 防护栏
[防护栏相关的功能和修复]

### 提示词管理
[提示词管理集成，如 BitBucket]

### 密钥管理器
[密钥管理器集成 - AWS、HashiCorp Vault、CyberArk 等]

## 支出跟踪、预算与限流
[成本跟踪、服务层级定价、限流改进]

## MCP 网关
[MCP 相关功能、OAuth 2.0、配置改进]

## 性能 / 负载均衡 / 可靠性改进
[基础设施改进、内存修复、性能优化]

## 文档更新
[文档改进、指南、更正 - 单独成节以提高可见性]

## 新贡献者
[首次贡献者列表]

## 完整变更日志
[指向 GitHub 比较的链接]
```

### 3. 分类规则

**性能改进：**
- RPS 提升
- 内存优化
- CPU 使用优化
- 超时控制
- Worker 配置
- 内存泄漏修复
- 缓存性能改进
- 数据库连接管理
- 依赖管理（fastuuid 等）
- 配置管理

**新模型/更新的模型：**
- 从 model_prices_and_context_window.json 的 diff 中提取
- 创建包含以下列的表格：Provider、Model、Context Window、Input Cost、Output Cost、Features
- **结构：**
  - `#### New Model Support` - 定价表
  - `#### Features` - 按提供商组织并附带文档链接
  - `### Bug Fixes` - 特定提供商的错误修复
  - `#### New Provider Support` - 重大新提供商集成
- 按提供商分组并附带正确的文档链接：`**[Provider Name](../../docs/providers/[provider])**`
- 在每位提供商下对多个功能使用项目符号
- 清晰区分功能与错误修复

**LLM API 端点：**
- **结构：**
  - `#### Features` - 按 API 类型组织（Responses API、Batch API 等）
  - `#### Bugs` - **General** 类别下的常规错误修复
- **API 类别：**
  - Responses API
  - Batch API
  - CountTokens API
  - Images API
  - Video Generation（如适用）
  - General（杂项改进）
- 为每种 API 类型使用正确的文档链接

**UI/管理：**
- 认证变更
- Dashboard 改进
- 团队管理
- 密钥管理
- Proxy CLI 认证与改进
- 虚拟密钥管理与定时轮换
- SSO 配置修复
- 管理员设置更新
- 管理路由与端点

**AI 集成：**
- **结构：**
  - `### Logging` - 按集成提供商组织并附带正确的文档链接，包含 **General** 子章节
  - `### Guardrails` - 防护栏相关的功能和修复
  - `### Prompt Management` - 提示词管理集成
  - `### Secret Managers` - 密钥管理器集成
- **日志类别：**
  - **[DataDog](../../docs/proxy/logging#datadog)** - 将全部 DataDog 相关变更归组
  - **[Langfuse](../../docs/proxy/logging#langfuse)** - Langfuse 特定功能
  - **[Prometheus](../../docs/proxy/logging#prometheus)** - 监控改进
  - **[PostHog](../../docs/observability/posthog)** - 可观测性集成
  - **[SQS](../../docs/proxy/logging#sqs)** - SQS 日志功能
  - **[Opik](../../docs/proxy/logging#opik)** - Opik 集成改进
  - **[Arize Phoenix](../../docs/observability/arize_phoenix)** - Arize Phoenix 集成
  - **General** - 杂项日志功能，如回调控制、敏感数据脱敏
  - 其他日志提供商并附带正确的文档链接
- **防护栏类别：**
  - LakeraAI、Presidio、Noma、Grayswan、IBM Guardrails 及其他防护栏提供商
- **提示词管理：**
  - BitBucket、GitHub 及其他提示词管理集成
  - 提示词版本控制、测试和 UI 功能
- **密钥管理器：**
  - **[AWS Secrets Manager](../../docs/secret_managers)** - AWS 密钥管理器功能
  - **[HashiCorp Vault](../../docs/secret_managers)** - Vault 集成
  - **[CyberArk](../../docs/secret_managers)** - CyberArk 集成
  - **General** - 跨密钥管理器功能
- 在每位提供商下对多个功能使用项目符号
- 清晰区分日志、防护栏、提示词管理和密钥管理器

### 4. 文档链接策略

**在以下情况下链接到文档：**
- 新增提供商支持
- 重大功能新增
- API 端点变更
- 集成新增

**链接格式：** `../../docs/[category]/[specific_doc]`

**常用文档路径：**
- `../../docs/providers/[provider]` - 特定提供商文档
- `../../docs/image_generation` - 图像生成
- `../../docs/video_generation` - 视频生成（如存在）
- `../../docs/response_api` - Responses API
- `../../docs/proxy/logging` - 日志集成
- `../../docs/proxy/guardrails` - 防护栏
- `../../docs/pass_through/[provider]` - 透传端点

### 5. 模型表格生成

根据 git diff 分析，创建如下表格：

```markdown
| Provider | Model | Context Window | Input ($/1M tokens) | Output ($/1M tokens) | Features |
| -------- | ----- | -------------- | ------------------- | -------------------- | -------- |
| OpenRouter | `openrouter/openai/gpt-4.1` | 1M | $2.00 | $8.00 | Chat completions with vision |
```

**从 JSON 中提取：**
- `max_input_tokens` → Context Window
- `input_cost_per_token` × 1,000,000 → 输入成本
- `output_cost_per_token` × 1,000,000 → 输出成本
- `supports_*` 字段 → Features
- 用于生成模型的特殊定价字段（按图像、按秒）

### 6. PR 分类逻辑

**按 PR 标题中的关键字：**
- `[Perf]`、`Performance`、`RPS` → 性能改进
- `[Bug]`、`[Bug Fix]`、`Fix` → 错误修复章节
- `[Feat]`、`[Feature]`、`Add support` → 功能章节
- `[Docs]` → 文档更新章节
- 提供商名称（Gemini、OpenAI 等）→ 归入对应提供商
- `MCP`、`oauth`、`Model Context Protocol` → MCP 网关
- `service_tier`、`priority`、`cost tracking` → 支出跟踪、预算与限流

**按 PR 内容分析：**
- 新增模型 → 新模型章节
- UI 变更 → 管理端点/UI
- 日志/可观测性 → 日志/防护栏/提示词管理集成
- 限流/预算 → 支出跟踪、预算与限流
- 认证 → 管理端点/UI
- MCP 相关变更 → MCP 网关
- 文档更新 → 文档更新
- 性能/内存修复 → 性能/负载均衡/可靠性改进

**特殊分类规则：**
- **服务层级定价**（OpenAI priority/flex）→ 支出跟踪章节（而非提供商功能）
- **日志中的成本明细** → 支出跟踪章节
- **MCP 配置/OAuth** → MCP 网关（而非常规 Proxy 改进）
- **所有文档 PR** → 文档更新章节以提高可见性
- **回调控制/日志功能** → AI 集成 > 日志 > General
- **密钥管理器功能** → AI 集成 > 密钥管理器
- **基于标签的视频生成路由** → LLM API 端点 > Video Generation API

### 7. 写作风格指南

**语气：**
- 专业但通俗易懂
- 聚焦用户影响
- 清晰突出破坏性变更
- 使用主动语态

**格式：**
- 使用一致的 markdown 格式
- 包含 PR 链接：`[PR #XXXXX](https://github.com/BerriAI/litellm/pull/XXXXX)`
- 配置示例使用代码块
- 加粗重要术语和章节标题

**警告/说明：**
- 为破坏性变更添加警告框
- 必要时包含迁移说明
- 为默认变更提供覆盖选项

### 8. 质量检查

**在定稿之前：**
- 验证所有 PR 链接可用
- 检查文档链接有效
- 确保模型定价准确
- 确认提供商名称一致
- 检查拼写错误和格式问题
- **按章节统计 PR 数量** - 提供类似以下的最终计数：
  ```
  ## MM/DD/YYYY
  * New Models / Updated Models: XX
  * LLM API Endpoints: XX
  * Management Endpoints / UI: XX
  * Logging / Guardrail / Prompt Management Integrations: XX
  * Spend Tracking, Budgets and Rate Limiting: XX
  * MCP Gateway: XX
  * Performance / Loadbalancing / Reliability improvements: XX
  * Documentation Updates: XX
  ```

### 9. 应遵循的常见模式

**性能变更：**
```markdown
- **+400 RPS 性能提升** - 描述 - [PR #XXXXX](link)
```

**新模型：**
始终包含定价表和功能亮点

**破坏性变更：**
```markdown
:::warning
This release has a known issue...
:::
```

**提供商功能（新模型 / 更新的模型章节）：**
```markdown
#### Features

- **[Provider Name](../../docs/providers/provider)**
    - 功能描述 - [PR #XXXXX](link)
    - 另一项功能描述 - [PR #YYYYY](link)
```

**API 功能（LLM API 端点章节）：**
```markdown
#### Features

- **[API Name](../../docs/api_path)**
    - 功能描述 - [PR #XXXXX](link)
    - 另一项功能 - [PR #YYYYY](link)
- **General**
    - 杂项改进 - [PR #ZZZZZ](link)
```

**集成功能（日志 / 防护栏集成章节）：**
```markdown
#### Features

- **[Integration Name](../../docs/proxy/logging#integration)**
    - 功能描述 - [PR #XXXXX](link)
    - 错误修复描述 - [PR #YYYYY](link)
```

**错误修复模式：**
```markdown
### Bug Fixes

- **[Provider/Component Name](../../docs/providers/provider)**
    - 错误修复描述 - [PR #XXXXX](link)
```

### 10. 缺失文档检查

**检查缺失的文档：**
- 没有文档的新提供商
- 没有示例的新 API 端点
- 没有指南的复杂功能
- 集成设置说明

**标记文档需求：**
- 新的提供商集成
- 重大 API 变更
- 复杂的配置选项
- 迁移要求

### 11. 新增章节与类别（v1.77.5 中添加）

**MCP 网关章节：**
- 所有 MCP 相关变更都放在此处（不要放在常规 Proxy 改进中）
- OAuth 2.0 流程改进
- MCP 配置和工具
- 服务器管理功能

**支出跟踪、预算与限流章节：**
- 服务层级定价（OpenAI priority/flex 定价）
- 成本跟踪和明细功能
- 限流改进（Parallel Request Limiter v3）
- 优先级预留修复
- 限流的元数据管理

**文档更新章节：**
- 为所有文档改进创建单独章节
- 包含提供商文档修复
- 模型参考更新
- 新指南和教程
- 文档更正与澄清
- 使文档变更获得应有的可见性

**管理端点 / UI 分组：**
- 将相关功能归入子类别：
  - **Proxy CLI Auth** - CLI 认证改进
  - **Virtual Keys** - 密钥轮换与管理
  - **Models + Endpoints** - 提供商与端点管理

**AI 集成章节扩展：**
- 从 "Logging / Guardrail / Prompt Management Integrations" 更名为 "AI Integrations"
- 由四个主要子章节构成：
  - **Logging** - 带有用于杂项日志功能的 **General** 子章节
  - **Guardrails** - 与日志功能分开
  - **Prompt Management** - BitBucket、GitHub 集成、版本控制功能
  - **Secret Managers** - AWS、HashiCorp Vault、CyberArk 等

**新提供商与端点章节：**
- 在主要亮点之后、新模型 / 更新的模型之前添加该章节
- 包含以下表格：
  - **New Providers** - 提供商名称、支持的端点、描述
  - **New LLM API Endpoints**（可选）- 端点、方法、描述、文档链接
- 仅包含重大新提供商集成，而非次要的提供商更新
- **重要**：添加新提供商时，还需更新仓库根目录中的 `provider_endpoints_support.json`（见第 13 节）

### 12. 章节标题中的计数

**始终在以下章节标题中包含计数：**
- **New Providers** - 在括号中添加计数：`### New Providers (X new providers)`
- **New LLM API Endpoints** - 在括号中添加计数：`### New LLM API Endpoints (X new endpoints)`
- **New Model Support** - 在括号中添加计数：`#### New Model Support (X new models)`

**格式：**
```markdown
### New Providers (4 new providers)

| Provider | Supported LiteLLM Endpoints | Description |
| -------- | --------------------------- | ----------- |
...

### New LLM API Endpoints (2 new endpoints)

| Endpoint | Method | Description | Documentation |
| -------- | ------ | ----------- | ------------- |
...

#### New Model Support (32 new models)

| Provider | Model | Context Window | Input ($/1M tokens) | Output ($/1M tokens) | Features |
| -------- | ----- | -------------- | ------------------- | -------------------- | -------- |
...
```

**计数规则：**
- 统计表格中的每一行（不含表头行）
- 对于模型，统计定价表中的每个模型条目
- 对于提供商，统计每个新增的提供商
- 对于端点，统计每个新增的 API 端点

### 13. 更新 provider_endpoints_support.json

**添加新提供商或端点时，您还必须更新仓库根目录中的 `provider_endpoints_support.json`。**

该文件记录每个 LiteLLM 提供商支持哪些端点，并用于生成文档。

**必需步骤：**
1. 对于发布说明中添加的每个新提供商，在 `provider_endpoints_support.json` 中添加对应条目
2. 对于添加的每个新端点类型，更新 schema 注释并将端点添加到相关提供商

**提供商条目格式：**
```json
"provider_slug": {
  "display_name": "Provider Name (`provider_slug`)",
  "url": "https://docs.litellm.ai/docs/providers/provider_slug",
  "endpoints": {
    "chat_completions": true,
    "messages": true,
    "responses": true,
    "embeddings": false,
    "image_generations": false,
    "audio_transcriptions": false,
    "audio_speech": false,
    "moderations": false,
    "batches": false,
    "rerank": false,
    "a2a": true
  }
}
```

**可用的端点类型：**
- `chat_completions` - `/chat/completions` 端点
- `messages` - `/messages` 端点（Anthropic 格式）
- `responses` - `/responses` 端点（OpenAI/Anthropic 统一）
- `embeddings` - `/embeddings` 端点
- `image_generations` - `/image/generations` 端点
- `audio_transcriptions` - `/audio/transcriptions` 端点
- `audio_speech` - `/audio/speech` 端点
- `moderations` - `/moderations` 端点
- `batches` - `/batches` 端点
- `rerank` - `/rerank` 端点
- `ocr` - `/ocr` 端点
- `search` - `/search` 端点
- `vector_stores` - `/vector_stores` 端点
- `a2a` - `/a2a/{agent}/message/send` 端点（A2A Protocol）

**检查清单：**
- [ ] 发布说明中的所有新提供商都已添加到 `provider_endpoints_support.json`
- [ ] 端点支持标志准确反映提供商能力
- [ ] 文档 URL 指向正确的提供商文档页面

## 示例命令工作流

```bash
# 1. 获取模型变更
git diff <commit> HEAD -- model_prices_and_context_window.json

# 2. 分析 PR 列表以进行分类
# 3. 按照模板创建发布说明
# 4. 链接到相应的文档
# 5. 检查缺失的文档需求
```

## 输出要求

- 遵循参考文档中的确切 markdown 结构
- 包含所有 PR 链接和贡献者
- 提供准确的模型定价表
- 链接到相关文档
- 用警告突出破坏性变更
- 包含部署说明
- 以完整变更日志链接结尾

此流程确保发布说明的一致性和全面性，帮助用户理解变更并顺利升级。
