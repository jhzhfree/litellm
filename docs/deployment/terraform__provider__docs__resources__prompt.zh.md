# litellm_prompt 资源

管理 AI-SecurityGw 中的提示词。提示词使你可以管理来自 Langfuse 等外部提供商的提示词模板，或内联的 dotprompt 内容。

## 使用示例

```hcl
resource "litellm_prompt" "langfuse_prompt" {
  prompt_id          = "my-langfuse-prompt"
  prompt_integration = "langfuse"
  api_base           = "https://cloud.langfuse.com"
  api_key            = var.langfuse_api_key
  prompt_type        = "db"

  litellm_params = jsonencode({
    prompt_id = "prompt-name-in-langfuse"
  })
}
```

### Dotprompt

```hcl
resource "litellm_prompt" "greeting" {
  prompt_id          = "greeting"
  prompt_integration = "dotprompt"
  prompt_type        = "db"

  dotprompt_content = <<-EOT
    ---
    model: gpt-5.2
    ---
    Say hello to {{name}}.
  EOT
}
```

## 参数说明

* `prompt_id` -（必填，强制新建资源）提示词的唯一标识符。
* `prompt_integration` -（必填）提示词集成提供商（例如 `langfuse`、`dotprompt`）。
* `api_base` -（可选）提示词提供商 API 的基础 URL。
* `api_key` -（可选，敏感）提示词提供商的 API 密钥。绝不回读到状态中。
* `provider_specific_query_params` -（可选）提供商专用查询参数的 JSON 字符串。
* `ignore_prompt_manager_model` -（可选）为 true 时，忽略提示词管理器中指定的模型。
* `ignore_prompt_manager_optional_params` -（可选）为 true 时，忽略提示词管理器中的可选参数。
* `dotprompt_content` -（可选）dotprompt 集成的内容。
* `litellm_params` -（可选，敏感）包含合并到请求中的其他 `litellm_params` 的 JSON 字符串，例如集成自身的 `prompt_id`、`prompt_directory` 或 `prompt_data`。绝不回读到状态中。
* `prompt_type` -（可选）提示词类型：`config` 或 `db`。

## 属性说明

* `id` - 提示词 ID（与 `prompt_id` 相同）。

## 导入

可以使用提示词 ID 导入提示词：

```shell
terraform import litellm_prompt.example my-langfuse-prompt
```
