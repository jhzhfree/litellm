# litellm_prompt Data Source

按 ID 检索现有 AI-SecurityGw 提示词的信息。provider API 密钥不会暴露。

## Example Usage

```hcl
data "litellm_prompt" "existing" {
  prompt_id = "my-langfuse-prompt"
}

output "prompt_integration" {
  value = data.litellm_prompt.existing.prompt_integration
}
```

### With Environment

```hcl
data "litellm_prompt" "prod" {
  prompt_id   = "my-langfuse-prompt"
  environment = "production"
}
```

## Argument Reference

* `prompt_id` -（必需）要检索的提示词的唯一标识符。
* `environment` -（可选）从中获取提示词的环境（例如 `development`、`production`）。

## Attribute Reference

* `prompt_integration` - 提示词集成提供商。
* `api_base` - 提示词提供商 API 的基础 URL。
* `provider_specific_query_params` - 提供商特定查询参数的 JSON 字符串。
* `ignore_prompt_manager_model` - 是否忽略提示词管理器中指定的模型。
* `ignore_prompt_manager_optional_params` - 是否忽略提示词管理器中的可选参数。
* `dotprompt_content` - dotprompt 集成的内容。
* `prompt_type` - 提示词类型：`config` 或 `db`。
* `version` - 提示词的版本号。
* `environments` - 此提示词存在的环境列表。
* `created_at` - 提示词创建时间戳。
* `updated_at` - 提示词上次更新时间戳。
