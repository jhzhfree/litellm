# litellm_team 资源

管理 AI-SecurityGw 中的团队配置。团队允许你将 user 分组，并管理他们对模型的访问和使用限制。

## 示例用法

### 基本团队配置

```hcl
resource "litellm_team" "engineering" {
  team_alias = "engineering-team"
  models     = ["gpt-4-proxy", "claude-2"]
  max_budget = 1000.0
}
```

### 带自定义 ID 的团队

```hcl
resource "litellm_team" "platform" {
  team_id    = "platform-team"
  team_alias = "platform"
  models     = ["gpt-4-proxy"]
}
```

### 完整配置的团队

```hcl
resource "litellm_team" "advanced_team" {
  team_alias      = "ai-research-team"
  organization_id = "org_123456"
  models          = ["gpt-4-proxy", "claude-2", "gpt-3.5-turbo"]

  # Budget and rate limiting
  max_budget      = 1000.0
  soft_budget     = 800.0
  budget_duration = "1mo"
  tpm_limit       = 500000
  rpm_limit       = 5000
  blocked         = false

  # Who gets paged when spend crosses soft_budget
  soft_budget_alerting_emails = ["finops@example.com"]

  # Tags for spend tracking and tag-based routing
  tags = ["team:ai-research", "environment:production"]

  # Team member permissions
  team_member_permissions = [
    "create_key",
    "delete_key",
    "view_spend",
    "edit_team"
  ]

  # Metadata for organization
  metadata = {
    department = "Engineering"
    project    = "AI Research"
    cost_center = "R&D-001"
  }
}
```

### 带模型依赖的团队

```hcl
# First create models
resource "litellm_model" "gpt4" {
  model_name          = "gpt-4-proxy"
  custom_llm_provider = "openai"
  base_model          = "gpt-4"
  model_api_key       = var.openai_api_key
}

resource "litellm_model" "claude" {
  model_name          = "claude-proxy"
  custom_llm_provider = "anthropic"
  base_model          = "claude-3-sonnet-20240229"
  model_api_key       = var.anthropic_api_key
}

# Then create team with access to these models
resource "litellm_team" "model_dependent_team" {
  team_alias = "model-users"
  models = [
    litellm_model.gpt4.model_name,
    litellm_model.claude.model_name
  ]

  max_budget      = 500.0
  budget_duration = "1mo"

  team_member_permissions = [
    "view_spend"
  ]
}
```

### 带按成员模型预算的团队

```hcl
resource "litellm_team" "engineering" {
  team_alias = "engineering"
  models     = ["claude-opus", "claude-sonnet"]

  # Each member may spend $500 a day in total
  team_member_budget          = 500
  team_member_budget_duration = "1d"

  # ...of which at most $400 on Opus. Past that, Sonnet keeps working.
  team_member_model_max_budget = jsonencode({
    "claude-opus" = { budget_limit = 400, time_period = "1d" }
  })
}
```

## 参数参考

支持以下参数：

* `team_id` -（可选）团队的稳定、人类可读 ID（例如 `platform-team`）。如果省略，提供商会生成随机 UUID。更改此参数会强制创建新团队。

* `team_alias` -（必需）团队的人类可读标识符。

* `organization_id` -（可选）该团队所属组织的 ID。

* `models` -（可选）该团队可以访问的模型名称列表。

* `metadata` -（可选）与团队关联的字符串元数据键值对映射。`tags` 和 `soft_budget_alerting_emails` 由代理存储在 metadata 下，但通过下面各自的属性管理，而不是通过这个映射。

* `tags` -（可选）应用到团队的标签列表，用于[支出跟踪](https://docs.litellm.ai/docs/proxy/enterprise#tracking-spend-for-custom-tags)和[基于标签的路由](https://docs.litellm.ai/docs/proxy/tag_routing)。

* `blocked` -（可选）团队是否被阻止发起请求。默认为 `false`。

* `tpm_limit` -（可选）团队范围的每分钟词元数限制。

* `rpm_limit` -（可选）团队范围的每分钟请求数限制。

* `max_budget` -（可选）分配给团队的最大预算。

* `soft_budget` -（可选）代理发送软预算告警但不阻止请求的支出阈值。

* `soft_budget_alerting_emails` -（可选）当团队支出超过 `soft_budget` 时通知的电子邮件地址列表。

* `budget_duration` -（可选）预算周期的时长。有效值为：
  * `daily`
  * `weekly`
  * `monthly`
  * `yearly`

* `team_member_permissions` -（可选）授予团队成员的权限列表。它控制团队成员在团队上下文中可以执行哪些操作。

* `model_aliases` -（可选）别名到模型名称的映射，使团队可以用稳定的别名调用模型。

* `guardrails` -（可选）应用到该团队发起的每次请求的护栏列表。

* `prompts` -（可选）允许该团队使用的提示词 ID 列表。

* `team_member_budget` -（可选）应用到每个团队成员的预算（美元）。

* `team_member_budget_duration` -（可选）按成员预算的重置周期（例如 `30d`、`1mo`）。

* `team_member_rpm_limit` -（可选）应用到每个团队成员的每分钟请求数限制。

* `team_member_tpm_limit` -（可选）应用到每个团队成员的每分钟词元数限制。

* `team_member_key_duration` -（可选）团队成员创建的密钥的生命周期（例如 `1d`、`1w`）。

* `team_member_model_max_budget` -（可选）应用到每个团队成员的按模型预算的 JSON 字符串，例如 `jsonencode({"claude-opus" = {budget_limit = 400, time_period = "1d"}})`。每个模型映射到一个对象，包含 `budget_limit`（或 `max_budget`）和 `time_period`（或 `budget_duration`）。代理会拒绝团队预算中的 `tpm_limit` 和 `rpm_limit`，因此提供商会在 plan 阶段拒绝它们。达到某模型上限的成员只会被阻止调用该模型，仍可继续调用团队的其他模型，直到 `team_member_budget` 耗尽。该 key 与请求中的模型名称进行匹配，因此对于路由器别名，上限作用于别名，而不是路由器选择的模型。移除该属性可清除所有按模型的成员预算。需要代理上具备 AI-SecurityGw Enterprise 许可证，并且代理包含 [#43887](https://github.com/BerriAI/litellm/pull/43887)。较旧的代理（包括 v1.105.0 和 v1.106.0-rc.1）会接受该字段但静默丢弃，因此每次 plan 都会显示差异。

* `model_rpm_limit` -（可选）模型名称到该模型每分钟请求数限制的映射。

* `model_tpm_limit` -（可选）模型名称到该模型每分钟词元数限制的映射。

* `allowed_passthrough_routes` -（可选）允许该团队调用的透传路由列表。

* `rpm_limit_type` -（可选）RPM 限制的强制执行方式：`guaranteed_throughput` 或 `best_effort_throughput`。更改此参数会强制创建新团队。

* `tpm_limit_type` -（可选）TPM 限制的强制执行方式：`guaranteed_throughput` 或 `best_effort_throughput`。更改此参数会强制创建新团队。

## 属性参考

除上述参数外，还导出以下属性：

* `id` - 团队的唯一标识符，等于 `team_id`。

## 导入

团队可以使用团队 ID 导入：

```shell
terraform import litellm_team.engineering <team-id>
```

注意：除非设置了 `team_id`，否则团队 ID 是在创建团队时生成的，与 `team_alias` 不同。

## 关于团队成员的说明

团队成员通过单独的 `litellm_team_member` 资源管理。这允许对团队成员关系和权限进行更细粒度的控制。有关管理团队成员的详细信息，请参阅 `litellm_team_member` 资源文档。
