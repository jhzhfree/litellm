# `litellm_model` 资源

管理 AI-SecurityGw 模型配置。此资源允许你在 AI-SecurityGw 实例中创建、更新和删除模型配置。

## 示例用法

### 基础 OpenAI 模型

```hcl
resource "litellm_model" "gpt4" {
  model_name          = "gpt-4-proxy"
  custom_llm_provider = "openai"
  model_api_key       = var.openai_api_key
  base_model          = "gpt-4"
  tier                = "paid"
  mode                = "chat"

  input_cost_per_million_tokens  = 30.0
  output_cost_per_million_tokens = 60.0
}
```

### 包含所有功能的高级模型

```hcl
resource "litellm_model" "advanced_gpt4" {
  model_name          = "gpt-4-advanced"
  custom_llm_provider = "openai"
  model_api_key       = var.openai_api_key
  model_api_base      = "https://api.openai.com/v1"
  api_version         = "2023-05-15"
  base_model          = "gpt-4"
  tier                = "paid"
  team_id             = "team-123"
  mode                = "chat"
  reasoning_effort    = "medium"
  thinking_enabled    = true
  thinking_budget_tokens = 1024
  merge_reasoning_content_in_choices = true
  tpm                 = 100000
  rpm                 = 1000

  # Cost configuration (per million tokens)
  input_cost_per_million_tokens  = 30.0    # $0.03 per 1k tokens = $30 per million
  output_cost_per_million_tokens = 60.0    # $0.06 per 1k tokens = $60 per million
}
```

### 具有跨账户访问权限的 AWS Bedrock 模型

```hcl
resource "litellm_model" "bedrock_claude" {
  model_name          = "bedrock-claude-proxy"
  custom_llm_provider = "bedrock"
  base_model          = "anthropic.claude-3-sonnet-20240229-v1:0"
  tier                = "paid"
  mode                = "chat"

  # AWS configuration with cross-account access
  aws_access_key_id     = var.aws_access_key_id
  aws_secret_access_key = var.aws_secret_access_key
  aws_region_name       = "us-east-1"
  aws_session_name      = "litellm-cross-account-session"
  aws_role_name         = "arn:aws:iam::123456789012:role/AI-SecurityGwCrossAccountRole"

  input_cost_per_million_tokens  = 3.0
  output_cost_per_million_tokens = 15.0
}
```

### Anthropic 模型

```hcl
resource "litellm_model" "claude" {
  model_name          = "claude-proxy"
  custom_llm_provider = "anthropic"
  model_api_key       = var.anthropic_api_key
  base_model          = "claude-3-sonnet-20240229"
  tier                = "paid"
  mode                = "chat"

  input_cost_per_million_tokens  = 3.0
  output_cost_per_million_tokens = 15.0
}
```

### Azure OpenAI 模型

```hcl
resource "litellm_model" "azure_gpt4" {
  model_name          = "azure-gpt4-proxy"
  custom_llm_provider = "azure"
  model_api_key       = var.azure_openai_key
  model_api_base      = var.azure_openai_endpoint
  api_version         = "2023-12-01-preview"
  base_model          = "gpt-4"
  tier                = "paid"
  mode                = "chat"

  input_cost_per_million_tokens  = 30.0
  output_cost_per_million_tokens = 60.0
}
```

## 参数参考

支持以下参数：

* `model_name` - （必填）字符串。模型配置的名称，用于在 API 调用中标识该模型。

* `custom_llm_provider` - （必填）字符串。该模型的 LLM 提供商（例如 "openai"、"anthropic"、"azure"、"bedrock"）。

* `model_api_key` - （可选）字符串（敏感）。底层模型提供商的 API 密钥。敏感属性不会对 Terraform 输出显示，但仍以明文存储在状态文件中；请使用 `model_api_key_wo` 或通过 `litellm_credential_name` 引用的 `litellm_credential`，使其不进入状态。与 `model_api_key_wo` 互斥。
* `model_api_key_wo` - （可选，只写）字符串（敏感）。与 `model_api_key` 相同，但会在每次 apply 时发送给代理，且从不写入计划或状态。需要 Terraform 1.11 或更高版本以及 `model_api_key_wo_version`。
* `model_api_key_wo_version` - （可选）整数。每当 `model_api_key_wo` 变化时都要递增它，以触发更新，因为只写值本身不会产生差异。

* `model_api_base` - （可选）字符串。模型提供商 API 的基础 URL。

* `api_version` - （可选）字符串。模型提供商要使用的 API 版本。

* `base_model` - （必填）字符串。来自提供商的实际模型标识符（例如 "gpt-4"、"claude-2"）。

* `pricing_base_model` - （可选）字符串。一个定价键，会**独立于路由**提供给 `model_info.base_model`。设置后，`litellm_params.model` 仍通过 `base_model` 路由，但 AI-SecurityGw 会按此键查询成本。当路由/部署名称与成本映射键不同时很有用 — 例如某个 Azure 部署以 `azure/gpt-4.1` 路由，但其实际层级是 Data Zone：设置 `pricing_base_model = "us/gpt-4.1-2025-04-14"`，使其按 Data Zone 费率计费。未设置时，`base_model` 仍像以前一样决定定价。

* `litellm_credential_name` - （可选）字符串。该模型要使用的 AI-SecurityGw 凭据名称。

* `tier` - （可选）字符串。该模型的使用层级。有效值为 `"free"` 或 `"paid"`。默认值：`"free"`。

* `team_id` - （可选）字符串。将该模型关联到特定团队。

* `display_name` - （可选）字符串。人类可读的名称，存储在 `model_info.display_name` 中，并由 `/v1/models` 作为 `display_name` 返回，这样 Claude Code 和 Claude Desktop 等客户端会在模型选择器中显示它，而不是 `model_name`。未设置时，客户端会回退到 `model_name`。

* `mode` - （可选）字符串。该模型的预期用途。有效值为：
  * `completion`
  * `embedding`
  * `image_generation`
  * `chat`
  * `moderation`
  * `audio_transcription`
  * `audio_speech`
  * `rerank`

* `tpm` - （可选）整数。该模型每分钟词元数限制。

* `rpm` - （可选）整数。该模型每分钟请求数限制。

* `reasoning_effort` - （可选）字符串。配置模型的推理投入级别。有效值为：
  * `low`
  * `medium`
  * `high`

* `thinking_enabled` - （可选）布尔值。启用模型的思考能力。默认值：`false`。

* `thinking_budget_tokens` - （可选）整数。设置模型思考能力的词元预算。默认值：`1024`。注意：此字段仅在 `thinking_enabled = true` 时相关。

* `merge_reasoning_content_in_choices` - （可选）布尔值。设为 `true` 时，将推理内容合并到模型的 choices 中。

* `input_cost_per_million_tokens` - （可选）浮点数。每百万输入词元的成本。该提供商会将其转换为发送到 API 的每词元成本。

* `output_cost_per_million_tokens` - （可选）浮点数。每百万输出词元的成本。该提供商会将其转换为发送到 API 的每词元成本。

* `input_cost_per_pixel` - （可选）浮点数。对按图像大小计费的模型，按每个输入像素应用的成本。

* `output_cost_per_pixel` - （可选）浮点数。对图像生成模型，按每个输出像素应用的成本。

* `input_cost_per_second` - （可选）浮点数。对音频/转录模型，按每个输入秒应用的成本。

* `output_cost_per_second` - （可选）浮点数。对音频/转录模型，按每个输出秒应用的成本。

* `vertex_project` - （可选）字符串。Vertex AI 项目 ID（适用于 `custom_llm_provider = "vertex"`）。

* `vertex_location` - （可选）字符串。Vertex AI 位置（例如 `us-central1`）。

* `vertex_credentials` - （可选）字符串（敏感）。Vertex 凭据（根据设置为 JSON 字符串或路径）。以明文存储在状态文件中。与 `vertex_credentials_wo` 互斥。
* `vertex_credentials_wo` - （可选，只写）字符串（敏感）。与 `vertex_credentials` 相同，但从不写入计划或状态。需要 Terraform 1.11 或更高版本以及 `vertex_credentials_wo_version`。
* `vertex_credentials_wo_version` - （可选）整数。每当 `vertex_credentials_wo` 变化时都要递增它，以触发更新。

* `additional_litellm_params` - （可选）map(string)。任意附加参数的 map，它们会被合并到发送给 AI-SecurityGw API 的 `litellm_params` 对象中。此参数用于未作为专门参数公开的特定提供商或实验性选项。

  转换与行为规则（该提供商如何处理值）：
  * 当 map 中的值为字符串时，该提供商会尝试强制转换：
    * `"true"` / `"false"`（字符串）-> 布尔值 true / false
    * 数字字符串先按整数解析；如果整数解析失败，则按浮点数解析（例如 `"16384"` -> 16384、`"0.75"` -> 0.75）
    * JSON 字符串（以 `[` 或 `{` 开头）会解析为 JSON 对象/数组
    * 无法转换的字符串保留为字符串
  * 该提供商会将这些键合并到发送到 API 的 `litellm_params` 载荷中。
  * 注意：远端 API 可能不会回显所有自定义参数；当配置中存在 `additional_litellm_params` 时，该提供商会在状态中保留它们。

  **`additional_drop_params`**
  * 给它一个 JSON 数组字符串，例如 `jsonencode(["store"])`。该提供商会将该列表作为部署的 `additional_drop_params` 发送给代理，代理会像处理 `model_list` 条目中的 `additional_drop_params` 一样应用它。任何其他值、空值或不是名称的条目都会导致 `terraform plan` 失败，`null` 条目会被跳过
  * 资源上的其他键（例如 `vertex_location`）保持不变发送
  * 当配置设置了列表时，refresh 会从代理读取存储的列表，因此在 Terraform 之外更改的列表会显示为漂移。如果模型配置中没有列表，则在 Terraform 之外设置的列表不会出现在计划中，但代理会在下次更新时清除它
  * 当代理没有存储的列表时（例如由旧版提供程序创建的模型），下一次计划会将该列表以及配置设置的每个列出的键都显示为变更，因为下一次 apply 会写入它们

  以下示例展示布尔值、整数、浮点数、字符串、JSON 和被丢弃的请求参数：

  ```hcl
  resource "litellm_model" "with_additional" {
    model_name          = "custom-model"
    custom_llm_provider = "openai"
    model_api_key       = var.openai_api_key
    base_model          = "gpt-4"
    mode                = "chat"

    additional_litellm_params = {
      "use_fine_tune"          = "true"                    # becomes boolean true
      "max_context"            = "16384"                   # becomes integer 16384
      "scale"                  = "0.75"                    # becomes float 0.75
      "note"                   = "for testing"             # stays string
      "complex_config"         = "{\"nested\": {\"value\": 42}}"  # parsed as JSON object
      "additional_drop_params" = "[\"reasoning_effort\"]"  # proxy drops reasoning_effort from requests
    }
  }
  ```

### AWS 特定配置

* `aws_access_key_id` - （可选）字符串（敏感）。基于 AWS 的模型的 AWS 访问密钥 ID。

* `aws_secret_access_key` - （可选）字符串（敏感）。基于 AWS 的模型的 AWS 秘密访问密钥。与 `model_api_key` 一样，该值以明文存储在状态文件中；请使用 `aws_secret_access_key_wo` 或通过 `litellm_credential_name` 引用的 `litellm_credential`，使其不进入状态。与 `aws_secret_access_key_wo` 互斥。
* `aws_secret_access_key_wo` - （可选，只写）字符串（敏感）。与 `aws_secret_access_key` 相同，但从不写入计划或状态。需要 Terraform 1.11 或更高版本以及 `aws_secret_access_key_wo_version`。
* `aws_secret_access_key_wo_version` - （可选）整数。每当 `aws_secret_access_key_wo` 变化时都要递增它，以触发更新。

* `aws_region_name` - （可选）字符串。基于 AWS 的模型的 AWS 区域名称。

* `aws_session_name` - （可选）字符串（敏感）。用于跨账户访问场景的 AWS 会话名称。

* `aws_role_name` - （可选）字符串（敏感）。用于跨账户访问场景的 AWS IAM 角色名称。

## 属性参考

除上述参数外，还会导出以下属性：

* `id` - 模型配置的 ID。

## 导入

模型配置可以使用模型 ID 导入：

```shell
terraform import litellm_model.gpt4 <model-id>
```

注意：模型 ID 在创建模型时生成，与 `model_name` 不同。

## 安全说明

使用此资源时，请确保 API 密钥和 AWS 凭据等敏感信息安全存储。建议不要将这些值硬编码在 Terraform 配置文件中，而是使用环境变量或安全的密钥管理方案。
