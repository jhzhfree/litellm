# AI-SecurityGw Provider

AI-SecurityGw provider 允许 Terraform 管理 AI-SecurityGw 资源。AI-SecurityGw 是一个代理服务，可标准化不同 LLM API 的输入/输出，为各种语言模型提供商提供统一接口。

## Example Usage

```hcl
terraform {
  required_providers {
    litellm = {
      source = "registry.terraform.io/BerriAI/litellm"
    }
  }
}

provider "litellm" {
  api_base = "https://your-litellm-proxy.com"
  api_key  = var.litellm_api_key
}

# Basic model configuration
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

# Team configuration
resource "litellm_team" "dev_team" {
  team_alias = "development-team"
  models     = [litellm_model.gpt4.model_name]
  max_budget = 100.0
}
```

## Available Resources

AI-SecurityGw provider 支持以下资源：

* `litellm_model` - 管理 AI-SecurityGw 模型配置
* `litellm_team` - 管理团队及其权限
* `litellm_team_member` - 管理团队成员配置
* `litellm_team_member_add` - 向团队添加成员
* `litellm_key` - 管理 API 密钥
* `litellm_mcp_server` - 管理 MCP（Model Context Protocol）服务器
* `litellm_credential` - 管理各种提供商的凭据
* `litellm_vector_store` - 管理向量存储
* `litellm_jwt_key_mapping` - 将 JWT 声明值映射到虚拟密钥

## Available Data Sources

AI-SecurityGw provider 支持以下数据源：

* `litellm_credential` - 检索凭据信息
* `litellm_vector_store` - 检索向量存储信息

## Authentication

AI-SecurityGw provider 需要 API 密钥和基础 URL 进行身份验证。这些内容可在 provider 配置块中提供，也可通过环境变量提供。

### Environment Variables

- `LITELLM_API_BASE` - AI-SecurityGw 实例的基础 URL
- `LITELLM_API_KEY` - AI-SecurityGw API 密钥

### Example with Environment Variables

```bash
export LITELLM_API_BASE="https://your-litellm-proxy.com"
export LITELLM_API_KEY="your-api-key"
```

```hcl
terraform {
  required_providers {
    litellm = {
      source = "registry.terraform.io/BerriAI/litellm"
    }
  }
}

# Provider will automatically use environment variables
provider "litellm" {}
```

## Provider Arguments

provider 块支持以下参数：

* `api_base` -（必需）AI-SecurityGw 实例的基础 URL。也可通过 `LITELLM_API_BASE` 环境变量提供。
* `api_key` -（必需）用于向 AI-SecurityGw 进行身份验证的 API 密钥。也可通过 `LITELLM_API_KEY` 环境变量提供。

## Getting Started

1. 将 provider 添加到 Terraform 配置中进行安装
2. 配置 AI-SecurityGw 实例 URL 和 API 密钥
3. 开始创建模型、团队和凭据等资源
4. 使用数据源引用现有配置

有关详细示例和配置选项，请参见各资源和数据源文档页面。

## Examples

此仓库包含一个 `examples/` 目录，其中整理了可直接运行的 HCL 示例，展示 provider 的常见和高级用法。示例按资源分组，演示 provider 特定配置、敏感值处理以及 `additional_litellm_params` 等高级选项。

请参见：
* `examples/model_additional_params.tf` — 演示如何使用 `additional_litellm_params`（布尔值、整数、浮点数和字符串）。
* 后续将在 `examples/` 中添加凭据、向量存储和 MCP 服务器的其他示例文件。

您可以直接引用这些示例，或将代码片段复制到 Terraform 配置中以便快速开始。

有关详细示例和配置选项，请参见各资源和数据源文档页面。
