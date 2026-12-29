# litellm_guardrail 资源

管理 AI-SecurityGw 中的一个护栏（guardrail）。护栏提供内容过滤、PII 检测、提示词注入防护等功能。

## 示例用法

```hcl
resource "litellm_guardrail" "bedrock_guard" {
  guardrail_name = "my-bedrock-guard"
  guardrail      = "bedrock"
  mode           = "pre_call"
  default_on     = true

  litellm_params = jsonencode({
    guardrailIdentifier = "ff6ujrregl1q"
    guardrailVersion    = "DRAFT"
  })

  guardrail_info = {
    description = "Bedrock content moderation guardrail"
  }
}
```

### 多种模式

```hcl
resource "litellm_guardrail" "pii_guard" {
  guardrail_name = "presidio-pii"
  guardrail      = "presidio"
  mode           = jsonencode(["pre_call", "post_call"])
}
```

## 参数参考

* `guardrail_name` -（必需）护栏的人类可读名称。
* `guardrail` -（必需）护栏集成类型（例如 `bedrock`、`lakera`、`presidio`、`openai_moderation`、`hide_secrets`）。
* `mode` -（必需）何时应用护栏。单个值（`pre_call`、`post_call`、`during_call`、`logging_only`）或多个值组成的 JSON 数组。
* `default_on` -（可选）该护栏是否默认对所有请求启用。
* `litellm_params` -（可选，敏感）JSON 字符串，包含合并到 `litellm_params` 中的其他特定于提供商的参数（可能包含 API 密钥）。API 会屏蔽这些值，因此配置值在状态中保持权威。
* `guardrail_info` -（可选）护栏的其他元数据映射。

## 属性参考

* `id` - AI-SecurityGw 分配的护栏 ID。
* `created_at` - 护栏创建时的时间戳。

## 导入

护栏可以使用护栏 ID 导入：

```shell
terraform import litellm_guardrail.example 123e4567-e89b-12d3-a456-426614174000
```

注意：`guardrail`、`mode`、`default_on` 和 `litellm_params` 不会被 API 以未屏蔽的形式返回，因此在导入后你必须在配置中设置它们以与服务端保持一致。
