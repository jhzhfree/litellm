# 变更日志

本文件记录本项目中所有值得注意的变更。

格式基于 [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)。

直到 `0.4.0` 之前，该提供商都有自己的版本线，从本文件的标题中截取。现在它随 **AI-SecurityGw 版本**一起发布，在每个 AI-SecurityGw 发布渠道上，与代理从同一个 commit 构建（参见 `RELEASING.md`）。下面的标题不再驱动发布；它们记录发生了哪些变化以及哪条 AI-SecurityGw 版本线最先包含该变化。破坏现有配置或状态的变更必须在此醒目地指出，因为版本号不再能发出这种信号。

## [Unreleased]

### 新增

- **credential、model、mcp_server**：只写（write-only）的机密属性，使机密永远不会落入 Terraform 状态（需要 Terraform 1.11 或更高版本）。`litellm_credential` 新增 `credential_values_wo`（一个 JSON 对象，`jsonencode({...})`，因为 SDK 无法将 map 标记为只写）以及 `credential_values_wo_version`，同时 `credential_values` 变为可选，两者中必须恰好提供一个。`litellm_model` 新增 `model_api_key_wo`、`aws_secret_access_key_wo` 和 `vertex_credentials_wo`，每个都配有 `_wo_version` 伴随属性，且每个都与状态中的对应属性冲突。`litellm_mcp_server` 新增 `client_id`、`client_secret_wo` 和 `auth_value_wo`（均带 `_wo_version` 伴随属性），作为 `credentials` 发送给代理，`auth_type` 现在接受代理支持的所有值（`oauth2`、`api_key`、`bearer_token` 等）。每个 `_wo` 值在每次 apply 时都从配置发送，且不会产生差异，因此要推送轮换后的机密，请提升其 `_wo_version`。当 `litellm_vector_store.litellm_params` 带有看起来像机密的 key（例如 `api_key`）时，会在 plan 阶段发出警告
- **team**：`litellm_team` 上新增可选的 `team_member_model_max_budget` 参数，这是一个按模型预算的 JSON 字符串，应用于每个团队成员，并在 `/team/new` 和 `/team/update` 上以 `team_member_model_max_budget` 发送；从 `/team/info` 的 `team_member_budget_table.model_max_budget` 读回，以便带外更改显示为漂移，其中 `budget_limit`/`time_period` 被视为等同于代理存储的 `max_budget`/`budget_duration` 拼写；移除该参数会发送 `{}`，清除每个成员的所有按模型预算；`tpm_limit`/`rpm_limit` 会在 plan 阶段被拒绝，因为代理会拒绝团队预算中的这些字段。需要包含 [#43887](https://github.com/BerriAI/litellm/pull/43887) 的代理：v1.105.0 和 v1.106.0-rc.1 接受该字段但静默丢弃，因此每次 plan 都会显示差异
- **model**：`litellm_model` 上新增可选的 `display_name` 参数，以 `model_info.display_name` 发送，并由 `/v1/models` 以 `display_name` 返回，使客户端模型选择器显示可读名称；更改也会通过 `/model/{id}/update` 持久化，因为比本提供商更旧的代理会丢弃发送给 `/model/update` 的 `model_info`；同时由 `litellm_model` 和 `litellm_models` 数据源导出
- **key**：`litellm_key` 上新增计算属性 `server_metadata`，暴露代理存储的每个 metadata 条目，因此在 Terraform 之外创建的 metadata 在状态中可见，其漂移会在刷新时显示，而 `metadata` 继续只跟踪声明的条目，更新时保留未声明的条目
- **team_member_add**：`litellm_team_member_add` 上新增 `tpm_limit`、`rpm_limit`、`budget_duration` 和 `allowed_models` 属性，应用于该资源的每个成员；`budget_duration` 和 `allowed_models` 通过 `/team/member_add` 传递，而限制通过 `/team/member_update` 发送，代理正是在那里接受它们
- **team**：`litellm_team` 上新增可选的 `team_id` 参数，使团队可以用稳定的、人类可读的 ID 创建，而不是由提供商生成的 UUID；更改它会强制替换
- `litellm_jwt_key_mapping` 接受 `token_id` 作为 `key` 的替代，因此映射可以通过代理存储的 SHA-256 哈希而不是明文来命名其虚拟密钥。两者中必须恰好提供一个。这使得映射可以引用同一配置中管理的密钥（`token_id = litellm_key.foo.token_id`），而 `key` 无法做到这一点，因为 `litellm_key` 将其生成的密钥标记为只写，引用它会在 plan 阶段失败。`POST /jwt/key/mapping/new` 和 `/jwt/key/mapping/update` 新增了匹配的 `token` 字段，校验为 64 个小写十六进制字符，这样误发的明文密钥会被拒绝，而不是被二次哈希
- **jwt_key_mapping**：新增 `litellm_jwt_key_mapping` 资源，用于代理的 JWT 到虚拟密钥映射，使通过某个 claim（`client_id`、`azp`、`sub`）识别的 JWT 客户端映射到虚拟密钥，并继承其模型、预算和限流。支持 `description` 和 `is_active`，可就地对映射的密钥进行轮换，并在 claim 名称或值更改时强制替换
- **team**：`litellm_team` 上新增 `soft_budget`、`tags` 和 `soft_budget_alerting_emails` 属性，与 `/team/new` 和 `/team/update` 已接受的内容匹配；`soft_budget_alerting_emails` 在 `metadata` 下发送，代理从那里读取
- **user**：新增 `litellm_user` 资源以及 `litellm_user` / `litellm_users` 数据源，用于管理内部 user
- **budget**：新增 `litellm_budget` 资源以及 `litellm_budget` / `litellm_budgets` 数据源，用于可复用的预算对象
- **tag**：新增 `litellm_tag` 资源以及 `litellm_tag` / `litellm_tags` 数据源，用于支出和路由标签
- **project**：新增 `litellm_project` 资源以及 `litellm_project` / `litellm_projects` 数据源
- **guardrail**：新增 `litellm_guardrail` 资源以及 `litellm_guardrail` / `litellm_guardrails` 数据源；`litellm_params` 是敏感属性，绝不会回读到状态中
- **prompt**：新增 `litellm_prompt` 资源以及 `litellm_prompt` / `litellm_prompts` 数据源，用于提示词模板
- **agent**：新增 `litellm_agent` 资源以及 `litellm_agent` / `litellm_agents` 数据源，用于 A2A 智能体
- **search_tool**：新增 `litellm_search_tool` 资源以及 `litellm_search_tool` / `litellm_search_tools` 数据源
- **access groups**：新增 `litellm_access_group` 和 `litellm_unified_access_group` 资源，以及对应的单数和复数数据源
- **fallback**：新增 `litellm_fallback` 资源和数据源，用于按模型的回退（通用、上下文窗口和内容策略）
- **block resources**：新增 `litellm_key_block` 和 `litellm_team_block` 资源，用于管理现有密钥和团队的阻止状态
- **现有资源的数据源**：新增 `litellm_key` / `litellm_keys`、`litellm_team` / `litellm_teams`、`litellm_model` / `litellm_models`、`litellm_organization` / `litellm_organizations` 和 `litellm_mcp_server` / `litellm_mcp_servers` 数据源
- **key**：新增参数 `budget_id`、`enforced_params`、`allowed_routes`、`allowed_passthrough_routes`、`rpm_limit_type`、`tpm_limit_type`、`prompts`、`organization_id` 和 `project_id`
- **team**：新增参数 `model_aliases`、`guardrails`、`prompts`、`team_member_budget`、`team_member_budget_duration`、`team_member_rpm_limit`、`team_member_tpm_limit`、`team_member_key_duration`、`model_rpm_limit`、`model_tpm_limit`、`allowed_passthrough_routes`、`rpm_limit_type` 和 `tpm_limit_type`
- **import**：为 `litellm_team`、`litellm_model`、`litellm_organization`、`litellm_mcp_server`、`litellm_vector_store` 以及每个新资源提供 `terraform import` 支持

### 修复

- **model**：`litellm_model.additional_litellm_params` 中的 `additional_drop_params` 现在作为部署的 `additional_drop_params` 列表发送给代理，与 `model_list` 条目接受的列表相同。此前，提供商从不发送该列表，反而会从 `litellm_params` 中删除它命名的每个 key，因此其中列出的 `store` 或 `vertex_location` 会丢失，而请求仍带有这些参数（#38349）。该值必须是参数名称的 JSON 列表，例如 `jsonencode(["store"])`，`terraform plan` 现在会检查这一点，`null` 条目如前所述会被跳过。当配置设置了该列表时，刷新会从代理读回存储的列表，因此在 Terraform 之外更改的列表会显示为漂移。对于较旧提供商创建的模型，代理没有存储的列表，因此升级后的第一次 plan 会显示该列表以及配置设置的每个列出的 key 为更改，因为那次 apply 会写入它们。只写机密（例如 `model_api_key_wo`）永远不会显示在 plan 中
- **user**：`litellm_user` 更新不再发送 `blocked`，因为 `/user/update` 会将其写入 user 表中不存在的列，导致每次更新都以 400 失败（`Could not find field at upsertOneAI-SecurityGw_UserTable.create.blocked`）。创建时仍会发送 `blocked`，包括 `false`，因此代理上的 `default_internal_user_params.blocked` 不会阻止自动创建的密钥。创建后更改 `blocked` 无效，因为代理没有 user 级别的阻止；请改用 `litellm_key_block`
- **key**：`litellm_key` 和 `litellm_key_block` 现在会在密钥在 Terraform 之外被删除时再次将其从状态中移除，因为 `/key/info` 现在以 `status = "deleted"` 而非 404 提供已删除的密钥，因此 plan 会重新创建它，并且销毁代理已删除的 `litellm_key` 会成功，而不是因 `/key/delete` 返回 404 `No keys found` 而失败
- **model**：`litellm_model` 刷新现在会读取 `/model/info` 返回的 `{"data": [...]}` 信封，因此在 Terraform 之外更改的 `model_info` 字段会显示为漂移，而不是静默保留先前的状态
- **key**：更改 `team_id` 的更新如果该密钥已与其先前的团队一起被级联删除而失败，现在会通过在新的团队下重新创建密钥来恢复，而不是中止 apply。首先会针对代理确认密钥不存在，因此无关的失败仍会报错，而两个都仍然存在的团队之间的 `team_id` 更改仍是普通的就地更新
- **credential**：create 现在会将 `credential_name` 冲突报告为清晰的错误，并指出可用于接管现有凭证的 `terraform import` 命令，而不是暴露代理的原始 500 以及 Prisma 的 `Unique constraint failed` 消息。新增 `adopt_existing` 参数（默认 `false`），选择在创建时接管现有凭证，一旦状态丢失了对代理上仍存在的凭证的跟踪，这会使 `apply` 重新变得幂等。需要代理在冲突时回答 409；较旧的代理仍可通过其 500 消息识别
- **credential**：凭证名称和 `model_id` 现在在请求 URL 中进行百分号编码，因此包含 `/`、`?`、`#` 或空格的名称可以完整到达代理，而不是在第一个保留字符处被截断并被当作另一个凭证读取、更新或删除
- **credential**：update 现在会发送 `model_id`，因此 `model_id` 作用域的凭证在更新和接管时会继续从该部署解析其值，而不会被字面的 `credential_values` 覆盖；需要 1.102.0 或更高版本的代理，较旧的代理会忽略该字段
- **team**：Read 现在会解码 `/team/info` 实际返回的 `team_info` 信封，因此团队属性会从代理刷新，而不是总是回退到先前的状态
- **key**：Read 现在会解包 `/key/info` 实际返回的 `info` 信封；此前读取没有将任何内容映射回状态，因此密钥的漂移从未被检测到
- **key**：Read 现在会从 `info.metadata`（代理实际存储这些字段的位置）中提取 `model_rpm_limit`、`model_tpm_limit`、`guardrails`、`tags`、`enforced_params`、`allowed_passthrough_routes`、`rpm_limit_type`、`tpm_limit_type` 和 `prompts`；此前它们在状态中保持为空，因此匹配的配置会在它们上显示永久性的幽灵差异，且对它们的带外更改从未被检测到
- **key**：更新不再发送空的 `budget_duration`，代理会以 400 拒绝该值；此前对未配置 `budget_duration` 的密钥的任何更新都会直接失败
- **key**：配置提供的 `key` 值（只写）现在会转发到 `/key/generate`；此前它会被静默丢弃，代理改为生成随机密钥
- **security**：`litellm_key` 数据源和 `litellm_key_block` 资源在构建请求 URL 和资源 ID 之前，会将原始的 `sk-` 密钥规范化为其 SHA-256 词元哈希，因此明文密钥不再出现在反向代理访问日志、Terraform plan 输出或状态 ID 中
- **mcp_server、model、key、organization_member**：请求现在接受任何 2xx 响应，而不是要求恰好 HTTP 200；代理合法地从 `POST /v1/mcp/server`（以及其他创建端点）返回 201，因此 `litellm_mcp_server` 创建此前在代理上成功但在提供商中失败，使资源脱离状态，并在重试时有重复服务器的风险
- **unified_access_group**：create 现在接受任何 2xx 响应，而不是要求恰好 HTTP 200；`POST /v1/unified_access_group` 合法地返回 201，因此创建此前在代理上成功但在提供商中失败，使组脱离状态，并迫使在下一次 apply 的 409 上执行 `terraform import` 来恢复。与已应用于 `mcp_server`/`model`/`key`/`organization_member` 的修复方式和形态相同；`handleResponse`（由其他几个资源共享）是那个修复没有覆盖到的状态检查辅助函数。遗留的 `litellm_access_group` 资源调用不相关的 `/access_group/new` 端点，该端点已经返回 200，因此从未受影响
- **mcp_server**：对一个最小的 litellm_mcp_server 完成干净 apply 后，紧接着的 plan 不再显示更改。alias 现在是计算属性，因此保留代理的默认值（服务器名称）；当代理不返回 spec_version 时，保留配置的值；代理用提供商未建模的字段填充的 mcp_info 块不再写入状态

### 变更

- **model**（破坏性）：在包含 [#46902](https://github.com/BerriAI/litellm/pull/46902) 的代理上，`litellm_model` 更新现在会保存提供商发送到 `/model/update` 的 `model_info`，因此 `pricing_base_model`、`tier` 和 `mode` 的更改会生效。升级代理后的第一次 apply 会用配置中的值覆盖在 Terraform 之外设置的值，包括默认为 `free` 的 `tier`，以及在 `pricing_base_model` 未设置时回退到部署名称的 `base_model`。在该 apply 之前运行 `terraform plan`，并将任何需要保留的值复制到配置中
- **model**（破坏性）：`additional_litellm_params.additional_drop_params` 中命名的 key 不再从部署的 `litellm_params` 中删除。同时设置该 key 的配置（例如 `vertex_location`）会在下次 apply 时将其存储在部署上，而代理会对请求应用丢弃列表。对于 `vertex_location`，这会改变路由。`/v1/messages` 调用现在会前往配置的区域，而 chat completions 会丢弃列表中列出的 `vertex_location` 并使用默认区域。要使这样的 key 不出现在部署上，请移除其属性并用 `terraform apply -replace` 替换模型，这会为其提供新的模型 ID，因为更新会保留提供商未包含但已存储的值。`model`、`custom_llm_provider` 和 `merge_reasoning_content_in_choices` 始终会发送。不是名称 JSON 列表的值（例如裸的 `"store"` 或空字符串）现在会使 plan 失败，并连带使 `terraform destroy` 失败，而不是作为代理忽略的字符串存储。请将其改写为 `jsonencode([...])`，或通过 `terraform destroy -refresh=false` 在不修复的情况下移除模型
- **key**（破坏性）：`litellm_key` 上的 `model_max_budget` 现在是按模型预算对象的 JSON 字符串（`jsonencode({"gpt-4o-mini" = {budget_limit = 50, time_period = "30d"}})`），与 `litellm_user`、`litellm_budget` 和 `litellm_tag` 一致。旧的 `map(number)` 形式会向 `/key/generate` 发送裸数字，代理以 500 拒绝（`'int' object is not iterable`），因此每个带有非空 `model_max_budget` 的密钥都无法 apply。现有状态会自动升级（schema 版本 1），并在下一次读取时从代理重新填充该属性；仍使用 map 形式的配置必须重写
- **版本控制**：提供商现在以 AI-SecurityGw 版本发布，与代理来自同一个 commit，在每次 AI-SecurityGw 发布（dev、rc、stable）时发布。`0.x` 线终止于 `0.4.0`；`~> 0.4` 约束将不再收到后续发布，因此请重新固定到你的代理运行的 AI-SecurityGw 版本（例如 `~> 1.99.0`）。现有的 `0.x` 版本仍保留在注册表中并继续可验证

## [0.4.0] - 2026-08-06

### 修复

- **organization**：向 `/organization/update` 和 `/organization/member_update` 发送 `PATCH` 而不是 `POST`，与 AI-SecurityGw 代理提供的方法一致；组织和组织成员更新此前会以 405 失败
- **team_member**：在更新 payload 中包含 `role`，使现有 `litellm_team_member` 上的角色更改被应用，而不是被静默丢弃

### 变更

- 提供商的真相来源已迁移到 [BerriAI/litellm](https://github.com/BerriAI/litellm) 中的 `terraform/provider/`；本仓库现在是一个发布镜像。monorepo 中的 CI 会在每次变更时，静态审计提供商调用的每个端点与代理的 OpenAPI schema 是否一致
- **mcp_server**、**vector_store**：`env` 和 `litellm_params` 现在标记为敏感，因此在 plan/apply 输出中被遮罩，并且不再从 API 回读到状态 —— 配置的值是权威的。如果代理返回与配置不同的值，该漂移在刷新时不再显示
- 依赖更新：`grpc` 和 `golang.org/x` 模块

## [0.3.0] - 2026-07-13

在源码迁移完成之前从镜像仓库发布；此条目在 monorepo 变更日志中进行了补录。

### 新增

- **model**：新增可选的 `pricing_base_model` 属性，独立于路由设置 `model_info.base_model`（成本映射查找 key）。路由名称与定价 key 不同的部署（例如 Azure Data Zone，以 `azure/gpt-4.1` 路由，但通过 `us/gpt-4.1-2025-04-14` 定价）现在可以正确计费而不破坏路由。未设置时行为不变，`base_model` 继续同时驱动路由和定价（#47）

## [0.2.2] - 2026-05-13

### 修复

- **key**：在 `UpdateKey` payload 中包含 `tags`，使现有 `litellm_key` 上的标签更改在更新时被应用，而不是被静默丢弃（#41）

## [0.2.1] - 2026-04-13

### 修复

- **team、organization**：对 `tpm_limit`、`rpm_limit` 和 `max_budget` 使用指针类型，以防止未配置这些字段时每次 `terraform plan` 出现零值差异（#31）

## [0.2.0] - 2026-04-03

### ⚠️ 破坏性变更

#### `litellm_key`：API 密钥不再存储在 Terraform 状态中

**为什么做此变更？** 将原始 API 密钥存储在 Terraform 状态中存在安全风险 —— 状态文件通常存储在 S3、Terraform Cloud 或其他后端，即使启用了静态加密，密钥也可能被暴露。此版本完全消除了该风险。

**变更内容：**
- `key` 属性现在是**只写的** —— 在 `terraform apply` 期间可用，因此你可以将其管道传输到机密管理器，但绝不会持久化到状态中
- 资源 ID 已从原始密钥值更改为其 **SHA-256 哈希（`token_id`）** —— 可安全存储在状态中，不能用于认证
- **需要 Terraform 1.11+**

**现有 `litellm_key` 资源的迁移步骤：**

1. 通过 AI-SecurityGw UI 或 `GET /key/info?key=<your-key>` 找到每个密钥的 `token_id`
2. 从状态中移除旧资源：
   ```
   terraform state rm litellm_key.example
   ```
3. 使用 token_id 重新导入：
   ```
   terraform import litellm_key.example <token_id>
   ```

> ⚠️ 升级后，你无法从状态中取回原始密钥。迁移前请确保将密钥值存储在安全的地方，或计划在重新导入后轮换密钥。

**安全最佳实践：** 由于密钥仅在初次 `terraform apply` 期间可用，请将其直接管道传输到机密管理器：

```hcl
resource "aws_ssm_parameter" "litellm_key" {
  name  = "/myapp/litellm-key"
  type  = "SecureString"
  value = litellm_key.example.key
}
```

### 修复

- **key**：API 密钥不再存储在 Terraform 状态中。`key` 属性现在是只写的，`token_id` 用作资源 ID（#27）
- **model**：处理创建后模型读取中的最终一致性（eventual consistency）（#26）

## [0.1.2] - 2026-02-17

### 新增
- **文档**：新增 RELEASING.md，包含全面的发布流程文档
  - GPG 密钥设置说明
  - 分步发布工作流
  - 故障排除指南
  - 安全最佳实践

## [0.1.1] - 2026-02-11

### 新增
- **新模型模式**：新增对 `audio_speech` 和 `rerank` 模型模式的支持
  - `audio_speech`：用于文本转语音模型（例如 Gemini TTS、OpenAI TTS）
  - `rerank`：用于重排序/语义排序模型（例如 Cohere Rerank、Vertex AI Semantic Ranker）

### 修复
- 为凭证读取实现指数退避
- 仅在模型资源中显式设置成本字段时才包含它们
- 新增 litellm_credential_name 支持

## [0.3.14] - 2025-08-24

### 新增
- **增强的 JSON 解析**：在 `additional_litellm_params` 中新增对 JSON 字符串解析的支持
  - JSON 对象和数组（以 `{` 或 `[` 开头）现在会自动解析
  - 保持与现有字符串到类型转换的向后兼容性
  - 支持复杂的嵌套参数配置
- **参数丢弃功能**：新增 `additional_drop_params` 特殊参数
  - 允许在 API 提交前从最终的 `litellm_params` 中移除不需要的参数
  - 以 JSON 数组字符串指定：`"additional_drop_params" = "[\"reasoningEffort\"]"`
  - 在需要时可用于覆盖或移除内置参数
- **增强的示例**：更新 `examples/model_additional_params.tf`，提供全面的 JSON 解析示例
  - 演示所有支持的值类型（布尔值、整数、浮点数、字符串、JSON 对象/数组）
  - 包含带参数丢弃的真实 Azure 模型配置
  - 展示简单和复杂的用例

### 变更
- **文档增强**：更新 `docs/resources/model.md`，提供详细的 JSON 解析文档
  - 新增对转换规则和行为的全面解释
  - 包含特殊的 `additional_drop_params` 参数文档
  - 增强示例，展示所有支持的参数类型和 JSON 解析能力

### 技术细节
- 增强 `createOrUpdateModel()` 函数中的参数处理逻辑
- 新增对以 `[` 或 `{` 开头的字符串值的 JSON 检测和解析
- 为 `additional_drop_params` 实现参数过滤系统
- 保持与现有配置的完全向后兼容性

## [0.3.13] - 2025-08-24

### 变更
- 文档：对资源和数据源进行了文档审计和改进。补充了缺失的参数引用，澄清了类型/默认值，记录了实现行为（例如 additional_litellm_params 解析和状态保留），并新增了包含可运行 HCL 示例的 `examples/` 目录（首先是 `examples/model_additional_params.tf`）。
- 文档：更新 `docs/resources/model.md`，补充缺失的字段（`vertex_*`、按像素/秒的成本字段和 `additional_litellm_params`），并添加转换规则和示例。
- 文档索引：在 `docs/index.md` 中添加对新 `examples/` 目录的引用。

## [0.3.12] - 2025-08-13

### 新增
- **新 AWS 参数**：为跨账户访问场景在模型资源中新增 `aws_session_name` 和 `aws_role_name`
  - 支持跨账户访问配置中的 AWS 会话名称
  - 支持用于跨账户访问的 AWS IAM 角色名称
  - 增强 AWS Bedrock 集成能力

### 变更
- **文档全面改版**：全面更新所有提供商文档
  - 将提供商来源引用从 `bitop/litellm` 更新为 `registry.terraform.io/ncecere/litellm`
  - 将所有分散的示例文件整合到有组织的文档结构中
  - 用多个真实世界的示例增强所有资源文档
  - 新增全面的跨资源集成示例
- **向量存储文档**：更新以仅反映 AI-SecurityGw 官方支持的提供商
  - 移除不支持的提供商（Pinecone、Weaviate、Chroma、Qdrant、Milvus、FAISS）
  - 为受支持的提供商添加准确的示例：AWS Bedrock Knowledge Bases、OpenAI Vector Stores、Azure Vector Stores、Vertex AI RAG Engine、PG Vector
  - 使用正确的配置更新特定于提供商的参数
  - 新增对 AI-SecurityGw 官方文档的引用
- **项目组织**：清理项目结构
  - 从根目录移除分散的示例文件
  - 将所有示例整合到全面的文档中
  - 更新 README.md 以反映当前的能力和结构

### 修复
- 更正向量存储提供商文档以匹配 AI-SecurityGw 的官方能力
- 更新所有文档链接和引用以确保准确性

## [0.3.11] - 2025-08-10

### 新增
- **新资源**：`litellm_credential` —— 管理用于安全认证的凭证
  - 支持存储敏感的凭证值（API 密钥、词元等）
  - 非敏感凭证信息存储
  - 凭证的模型 ID 关联
  - 使用 Terraform 的 sensitive 属性安全处理敏感数据
- **新资源**：`litellm_vector_store` —— 管理用于嵌入和 RAG 的向量存储
  - 支持多个向量存储提供商（Pinecone、Weaviate、Chroma、Qdrant 等）
  - 与凭证管理集成以实现安全认证
  - 可配置的元数据和特定于提供商的参数
  - 完整的 CRUD 操作，用于向量存储生命周期管理
- **新数据源**：`litellm_credential` —— 检索现有凭证的信息
  - 对凭证元数据的只读访问（出于安全考虑排除敏感值）
  - 支持按模型 ID 过滤
  - 跨 stack 和跨配置引用能力
- **新数据源**：`litellm_vector_store` —— 检索现有向量存储的信息
  - 完整的向量存储信息检索
  - 支持监控、校验和交叉引用用例
  - 支持基于元数据的条件逻辑
- 增强凭证和向量存储操作的 API 响应处理
- 为新资源和数据源提供全面的文档和示例
- 为常见用例提供示例 Terraform 配置

### 变更
- 扩展 `utils.go`，新增针对凭证和向量存储的专用 API 响应处理器
- 更新提供商配置以包含新资源和数据源
- 增强凭证和向量存储未找到场景的错误处理

## [0.3.10] - 2025-08-10

### 新增
- **新资源**：`litellm_mcp_server` —— 管理 MCP（Model Context Protocol）服务器
  - 支持 HTTP、SSE 和 stdio 传输类型
  - 可配置的认证类型（none、bearer、basic）
  - 用于权限管理的 MCP 访问组
  - MCP 工具的成本跟踪配置
  - 用于 stdio 传输的环境变量和命令参数
  - 健康检查状态监控
  - 全面的文档和示例

### 变更
- 更新提供商以支持 MCP 服务器管理功能
- 增强 MCP 特定操作的 API 响应处理

## [0.3.9] - 2025-08-10

### 修复
- 修复密钥资源中省略 `budget_duration` 导致 API 错误 "Invalid duration format" 的问题
- 为 Key 结构体中的 `BudgetDuration` 字段添加缺失的 `omitempty` JSON 标签，以防止向 API 发送空字符串

## [0.3.8] - 2025-08-08

### 新增
- 为模型资源新增 `additional_litellm_params` 字段，用于标准参数之外的自定义参数
- 支持传递自定义参数，如 `drop_params`、`timeout`、`max_retries`、`organization` 等
- 字符串值到适当类型（布尔值、整数、浮点数）的自动类型转换
- 与现有模型配置完全向后兼容
- 全面的示例，演示不同提供商的各种用例

## [0.3.7] - 2025-08-08

### 修复
- 修复更改 max_budget_in_team 不会用新预算更新现有团队成员的问题
- 使用 d.HasChange 添加预算变更检测，以便在预算变更时更新所有现有成员
- 实现跟踪以避免对已更新的成员重复调用 API
- 增强预算更新操作的调试日志

## [0.3.6] - 2025-08-08

### 修复
- 修复从 AI-SecurityGw 代理删除模型导致 terraform plan 失败而不是规划重新创建的问题
- 增强 ErrorResponse 结构体以正确解析带 Detail 字段的 AI-SecurityGw 代理错误格式
- 改进 isModelNotFoundError 函数，以检测 Detail.Error 字段中的 "not found on litellm proxy" 消息

## [0.3.5] - 2025-08-08

### 修复
- 修复团队成员更新行为，改用 member_update 端点而不是删除/重新添加
- 恢复 litellm_team 资源的 team_member_permissions 功能
- 增强团队资源，使用正确的权限管理端点

## [0.3.0] - 2025-04-23

### 修复
- 为模型读取操作实现带指数退避的重试机制
- 为重试尝试添加详细日志
- 改进 "model not found" 错误的错误处理

## [0.2.9] - 2025-04-23

### 修复
- 将模型创建后的延迟从 2 秒增加到 5 秒，以修复 "model not found" 错误
- 添加日志以确认延迟正常工作

## [0.2.8] - 2025-04-23

### 修复
- 在模型创建后增加延迟，以修复 AI-SecurityGw 代理尚未完全注册模型时的 "model not found" 错误

## [0.2.7] - 2025-04-23

### 修复
- 修复 `thinking_enabled` 和 `merge_reasoning_content_in_choices` 的值未在状态中保留的问题，该问题导致 Terraform 每次运行都想修改它们

## [0.2.6] - 2025-03-13

### 新增
- 为模型资源新增 `merge_reasoning_content_in_choices` 选项

## [0.2.5] - 2025-03-13

### 修复
- 修复 `thinking_budget_tokens` 被添加到未设置 `thinking_enabled = true` 的模型中的问题

## [0.2.4] - 2025-03-13

### 新增
- 为模型资源新增 `thinking` 能力，带有可配置参数：
  - `thinking_enabled` - 布尔值，启用/禁用思考能力（默认：false）
  - `thinking_budget_tokens` - 整数，设置思考的词元预算（默认：1024）

## [0.2.2] - 2025-02-06

### 新增
- 为模型资源新增 `reasoning_effort` 参数，取值："low"、"medium"、"high"
- 为模型资源新增 "chat" 模式

### 变更
- 将模型模式选项更新为："completion"、"embedding"、"image_generation"、"chat"、"moderation"、"audio_transcription"

## [1.0.0] - 2024-01-17

### 新增
- AI-SecurityGw Terraform Provider 的初始版本
- 支持管理 AI-SecurityGw 模型
- 支持管理团队和团队成员
- 为所有资源提供全面的文档
