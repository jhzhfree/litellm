# AI-SecurityGw Terraform Provider

此 Terraform provider 允许你通过基础设施即代码（Infrastructure as Code）管理 AI-SecurityGw 资源。它通过 AI-SecurityGw REST API 支持管理模型、团队、团队成员、API 密钥、用户、组织、预算、标签、项目、护栏、提示词、智能体、搜索工具、访问组、回退、MCP 服务器、凭据和向量存储，并为每一项提供只读数据源。

## 真实来源

本目录（[BerriAI/litellm](https://github.com/BerriAI/litellm) 中的 `terraform/provider/`）是该 provider 的真实来源。[BerriAI/terraform-provider-litellm](https://github.com/BerriAI/terraform-provider-litellm) 只是一个供公共 Terraform Registry 拉取的轻量发布镜像；请勿在那里提交 PR。变更都落在这里，由 CI 构建 provider、运行测试，并根据代理生成的 OpenAPI schema（`tools/endpointaudit/`）静态审计 provider 调用的每个端点，因此 provider 不会悄悄与 AI-SecurityGw API 脱节。同样的审计还会反向作为覆盖率关卡运行：schema 中的每个管理端点都必须被某个资源或数据源覆盖，或者在 `tools/endpointaudit/coverage_allowlist.txt` 中有记录在案条目，过时的白名单条目会导致 CI 失败。发布时会将本目录镜像到拆分仓库并打标签，从而触发那里的 goreleaser 工作流（参见 `RELEASING.md`）

## 版本管理

provider 版本**就是 AI-SecurityGw 版本**。每次 AI-SecurityGw 发布（dev、rc 和 stable）都会以与代理相同的版本发布 provider，并基于同一提交构建，因此 provider 的 `1.99.0` 就是随代理 `1.99.0` 一起发布并针对该代理 API 审计过的版本。请将 provider 固定到你所运行代理的版本线：

```hcl
version = "~> 1.99.0"
```

预发布版本（`1.99.0-rc.1`、`1.99.0-dev.1`）也会发布；Terraform 只有在精确固定版本时才会选择它们。

`0.1.0` 至 `0.4.0` 版本早于该方案，位于独立的版本线上。它们仍保留在注册表中，但 **`~> 0.4` 约束永远不会选中其他版本**：请重新固定到 AI-SecurityGw 版本以持续接收更新。

## 特性

- 管理 AI-SecurityGw 模型配置
- 将模型关联到特定团队
- 创建和管理团队
- 配置团队成员及其权限
- 设置用量限制和预算
- 控制对特定模型的访问
- 指定模型模式（例如 completion、embedding、图像生成）
- 通过细粒度控制管理 API 密钥
- 支持在模型资源配置中配置推理强度（reasoning effort）

## 要求

- [Terraform](https://www.terraform.io/downloads.html) >= 0.13.x
- [Go](https://golang.org/doc/install) >= 1.16（用于开发）

## 使用 Provider

要在 Terraform 配置中使用 AI-SecurityGw provider，需要在 <code>terraform</code> 块中声明它：

```hcl
terraform {
  required_providers {
    litellm = {
      source  = "BerriAI/litellm"
      version = "~> 1.99.0" # the AI-SecurityGw version your proxy runs
    }
  }
}

provider "litellm" {
  api_base = var.litellm_api_base
  api_key  = var.litellm_api_key
}
```

然后，你可以使用该 provider 管理 AI-SecurityGw 资源。以下是创建模型配置的示例：

```hcl
resource "litellm_model" "gpt4" {
  model_name          = "gpt-4-proxy"
  custom_llm_provider = "openai"
  model_api_key       = var.openai_api_key
  model_api_base      = "https://api.openai.com/v1"
  base_model          = "gpt-4"
  tier                = "paid"
  mode                = "chat"
  reasoning_effort    = "medium"  # Optional: "low", "medium", or "high"

  input_cost_per_million_tokens  = 30.0
  output_cost_per_million_tokens = 60.0
}
```

有关 <code>litellm_model</code> 资源的完整细节，请参阅[模型资源文档](../../terraform/provider/docs/resources/model.md)。

以下是创建带各种选项的 API 密钥的示例：

```hcl
resource "litellm_key" "example_key" {
  key_type             = "llm_api"
  models               = ["gpt-4", "claude-3.5-sonnet"]
  max_budget           = 100.0
  user_id              = "user123"
  team_id              = "team456"
  max_parallel_requests = 5
  tpm_limit            = 1000
  rpm_limit            = 60
  budget_duration      = "monthly"
  key_alias            = "prod-key-1"
  duration             = "30d"
  metadata             = {
    environment = "production"
  }
  allowed_cache_controls = ["no-cache", "max-age=3600"]
  soft_budget          = 80.0
  aliases              = {
    "gpt-4" = "gpt4"
  }
  config               = {
    default_model = "gpt-4"
  }
  permissions          = {
    can_create_keys = "true"
  }
  model_max_budget     = jsonencode({
    "gpt-4" = {
      budget_limit = 50.0
      time_period  = "30d"
    }
  })
  model_rpm_limit      = {
    "claude-3.5-sonnet" = 30
  }
  model_tpm_limit      = {
    "gpt-4" = 500
  }
  guardrails           = ["content_filter", "token_limit"]
  blocked              = false
  tags                 = ["production", "api"]
}
```

<code>litellm_key</code> 资源支持以下选项：

- <code>key_type</code>：选择密钥的默认路由访问权限
- <code>models</code>：此密钥允许访问的模型列表
- <code>max_budget</code>：密钥的最大预算
- <code>user_id</code> 和 <code>team_id</code>：将密钥关联到用户和团队
- <code>max_parallel_requests</code>：限制并发请求数
- <code>tpm_limit</code> 和 <code>rpm_limit</code>：设置每分钟词元数和请求数限制
- <code>budget_duration</code>：指定预算周期（例如 "monthly"、"weekly"）
- <code>key_alias</code>：为密钥设置易读的名称
- <code>duration</code>：设置密钥的有效期
- <code>metadata</code>：向密钥添加自定义元数据
- <code>allowed_cache_controls</code>：指定允许的缓存控制指令
- <code>soft_budget</code>：设置软预算限制
- <code>aliases</code>：定义模型别名
- <code>config</code>：设置配置选项
- <code>permissions</code>：指定密钥权限
- <code>model_max_budget</code>、<code>model_rpm_limit</code>、<code>model_tpm_limit</code>：设置按模型划分的限制
- <code>guardrails</code>：对密钥应用特定护栏
- <code>blocked</code>：标记以阻塞/解阻塞密钥
- <code>tags</code>：添加用于组织和筛选的标签

有关 <code>litellm_key</code> 资源的完整细节，请参阅[密钥资源文档](../../terraform/provider/docs/resources/key.md)。

### 可用资源

- <code>litellm_model</code>：管理模型配置。[文档](../../terraform/provider/docs/resources/model.md)
- <code>litellm_team</code>：管理团队。[文档](../../terraform/provider/docs/resources/team.md)
- <code>litellm_team_member</code>：管理团队成员。[文档](../../terraform/provider/docs/resources/team_member.md)
- <code>litellm_team_member_add</code>：向团队批量添加成员。[文档](../../terraform/provider/docs/resources/team_member_add.md)
- <code>litellm_key</code>：管理 API 密钥。[文档](../../terraform/provider/docs/resources/key.md)
- <code>litellm_mcp_server</code>：管理 MCP（Model Context Protocol）服务器。[文档](../../terraform/provider/docs/resources/mcp_server.md)
- <code>litellm_credential</code>：管理用于安全认证的凭据。[文档](../../terraform/provider/docs/resources/credential.md)
- <code>litellm_vector_store</code>：管理用于嵌入和 RAG 的向量存储。[文档](../../terraform/provider/docs/resources/vector_store.md)
- <code>litellm_jwt_key_mapping</code>：将 JWT claim 值映射到虚拟密钥，以实现按客户端的预算和限制。[文档](../../terraform/provider/docs/resources/jwt_key_mapping.md)

### 可用数据源

- <code>litellm_credential</code>：检索现有凭据的信息。[文档](../../terraform/provider/docs/data-sources/credential.md)
- <code>litellm_vector_store</code>：检索现有向量存储的信息。[文档](../../terraform/provider/docs/data-sources/vector_store.md)

## 开发

### 项目结构

项目组织如下：

```
terraform-provider-litellm/
├── litellm/
│   ├── provider.go
│   ├── resource_model.go
│   ├── resource_model_crud.go
│   ├── resource_team.go
│   ├── resource_team_member.go
│   ├── resource_key.go
│   ├── resource_key_utils.go
│   ├── types.go
│   └── utils.go
├── main.go
├── go.mod
├── go.sum
├── Makefile
└── ...
```

### 构建 Provider

1. 克隆仓库：
```sh
git clone https://github.com/your-username/terraform-provider-litellm.git
```

2. 进入仓库目录：
```sh
cd terraform-provider-litellm
```

3. 构建并安装 provider：
```sh
make install
```

### 开发命令

Makefile 提供了若干有用的开发命令：

- `make build`：构建 provider
- `make install`：构建并安装 provider
- `make test`：运行测试套件
- `make fmt`：格式化代码
- `make vet`：运行 go vet
- `make lint`：运行 golangci-lint
- `make clean`：清除构建产物和已安装的 provider

### 测试

运行测试：
```sh
make test
```

### 贡献

欢迎贡献！请先阅读我们的[贡献指南](CONTRIBUTING.md)。

## 许可证

本项目采用 Apache License 2.0 许可证 - 详情请参阅 [LICENSE](../../terraform/provider/LICENSE) 文件。

## 说明

- 始终使用环境变量或安全的密钥管理方案处理敏感信息，例如 API 密钥和 AWS 凭据。
- 有关详细用法示例和配置选项，请参阅 `docs/` 目录中的完整文档。
- 保持 provider 版本与你运行代理的 AI-SecurityGw 版本一致；参见[版本管理](#versioning)。
- provider 现在支持 AWS 跨账号访问，可在模型资源中使用 `aws_session_name` 和 `aws_role_name` 参数。
- 所有示例配置均已合并到文档中，以便更好地组织和维护。
