# litellm_key 资源

管理 AI-SecurityGw API 密钥。

## 使用示例

```hcl
resource "litellm_key" "example" {
  models               = ["gpt-3.5-turbo", "gpt-4"]
  max_budget           = 100.0
  user_id              = "user123"
  team_id              = "team456"
  max_parallel_requests = 5
  metadata             = {
    "environment" = "production"
  }
  tpm_limit            = 1000
  rpm_limit            = 60
  budget_duration      = "monthly"
  allowed_cache_controls = ["no-cache", "max-age=3600"]
  soft_budget          = 80.0
  key_alias            = "prod-key-1"
  duration             = "30d"
  aliases              = {
    "gpt-3.5-turbo" = "chatgpt"
  }
  config               = {
    "default_model" = "gpt-3.5-turbo"
  }
  permissions          = {
    "can_create_keys" = "true"
  }
  model_max_budget     = jsonencode({
    "gpt-4" = {
      budget_limit = 50.0
      time_period  = "30d"
    }
  })
  model_rpm_limit      = {
    "gpt-3.5-turbo" = 30
  }
  model_tpm_limit      = {
    "gpt-4" = 500
  }
  guardrails           = ["content_filter", "token_limit"]
  blocked              = false
  tags                 = ["production", "api"]
}
```

## 参数说明

支持以下参数：

* `models` -（可选）可与此密钥一起使用的模型列表。这会将该密钥限制为只能使用指定的模型。

* `max_budget` -（可选）此密钥的最大预算。它为允许该密钥使用的总支出设定上限。

* `user_id` -（可选）与此密钥关联的用户 ID。它将该密钥链接到 AI-SecurityGw 系统中的特定用户。

* `team_id` -（可选）与此密钥关联的团队 ID。它将该密钥链接到 AI-SecurityGw 系统中的特定团队。

* `max_parallel_requests` -（可选）此密钥允许的最大并行请求数。有助于控制并发使用量。

* `metadata` -（可选）与此密钥关联的元数据。可用于存储关于该密钥的其他自定义信息。

* `tpm_limit` -（可选）此密钥每分钟词元数限制。它基于处理的词元数量设置限流。

* `rpm_limit` -（可选）此密钥每分钟请求数限制。它基于 API 调用次数设置限流。

* `budget_duration` -（可选）预算的持续时间（例如 `"monthly"`、`"weekly"`）。它定义了 `max_budget` 适用的时间段。

* `allowed_cache_controls` -（可选）允许的缓存控制指令列表。可用于控制使用此密钥发出的请求的缓存行为。

* `soft_budget` -（可选）此密钥的软预算限制。可用于在达到 `max_budget` 之前设置警告阈值。

* `key_alias` -（可选）此密钥的别名。为该密钥提供便于阅读的标识符。

* `duration` -（可选）密钥保持有效的时间，例如 "30d" 或 "12h"。proxy 会将其存储为绝对的 `expires` 时间戳。更改该值会将到期时间重置为更新时间加上新时长；从配置中移除它会保留当前到期时间。

* `aliases` -（可选）模型别名映射。允许你在使用此密钥时为模型创建自定义名称。

* `config` -（可选）此密钥的配置选项。可用于设置密钥专属的配置。

* `permissions` -（可选）与此密钥关联的权限。它定义了允许使用此密钥执行的操作。

* `model_max_budget` -（可选）按模型预算配置的 JSON 字符串，例如 `jsonencode({"gpt-4" = {budget_limit = 50.0, time_period = "30d"}})`。每个模型映射到一个对象，其中包含 `budget_limit`（或 `max_budget`）、`time_period`（或 `budget_duration`）、`tpm_limit` 和 `rpm_limit`。

* `model_rpm_limit` -（可选）每个模型每分钟请求数限制。允许为每个模型设置不同的 RPM 限制。

* `model_tpm_limit` -（可选）每个模型每分钟词元数限制。允许为每个模型设置不同的 TPM 限制。

* `guardrails` -（可选）应用于此密钥的护栏列表。可用于强制实施某些安全或质量检查。

* `blocked` -（可选）此密钥是否被屏蔽。设为 true 时，该密钥将无法发起任何请求。

* `tags` -（可选）与此密钥关联的标签列表。可用于密钥的组织和筛选。

* `budget_id` -（可选）要附加到此密钥的共享预算 ID（通过 `litellm_budget` 创建）。

* `enforced_params` -（可选）调用方使用此密钥时必须提供的请求参数列表（例如 `user`）。

* `allowed_routes` -（可选）允许此密钥调用的 proxy 路由列表。

* `allowed_passthrough_routes` -（可选）允许此密钥调用的透传路由列表。

* `rpm_limit_type` -（可选）RPM 限制的执行方式。取值为 `guaranteed_throughput`、`best_effort_throughput` 或 `dynamic` 之一。

* `tpm_limit_type` -（可选）TPM 限制的执行方式。取值为 `guaranteed_throughput`、`best_effort_throughput` 或 `dynamic` 之一。

* `prompts` -（可选）允许此密钥使用的提示词 ID 列表。

* `organization_id` -（可选）此密钥所属组织的 ID。

* `project_id` -（可选）此密钥所属项目的 ID。更改此项会强制创建新密钥。

## 属性说明

除上述所有参数外，还会导出以下属性：

* `key` - 生成的 API 密钥。这是实际用于认证的密钥值。

* `server_metadata` - proxy 为此密钥存储的每一项元数据的映射，包括未在 `metadata` 中声明的条目，因此刷新时可以看到这些条目上的漂移。已经作为独立属性暴露的条目（`model_rpm_limit`、`model_tpm_limit`、`tags`、`guardrails`、`enforced_params`、`allowed_passthrough_routes`、`rpm_limit_type`、`tpm_limit_type`、`prompts`）会被省略，非字符串值会进行 JSON 编码。Terraform 从不写入它；`metadata` 仍然只跟踪配置中声明的条目。

* `spend` - 此密钥当前的支出。反映到目前为止使用该密钥花费的总金额。

## 状态管理

近期的更新改进了 Key 资源管理其状态的方式。provider 现在确保所有非零和非空值都正确持久化到 Terraform 状态文件中。这意味着你设置的任何值都会准确反映在状态中，避免不必要的更新，并确保配置与实际资源状态保持一致。

## 导入

可以使用 `id` 导入 AI-SecurityGw 密钥，例如：

```
$ terraform import litellm_key.example 12345
```

这使你可以将现有密钥导入 Terraform 状态，从而管理在 Terraform 之外创建的密钥。
