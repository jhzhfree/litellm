# Claude Code 搭配 LiteLLM 快速开始

本指南展示如何通过 LiteLLM 代理，从 Claude Code 调用 Claude 模型（以及任何 LiteLLM 支持的模型）。

> **注意：** 此集成基于 [Anthropic's official LiteLLM configuration documentation](https://docs.anthropic.com/en/docs/claude-code/llm-gateway#litellm-configuration)。它使你可以通过 Claude Code 使用任何 LiteLLM 支持的模型，并实现集中式认证、用量跟踪和成本控制。

## 视频演示

观看完整教程：https://www.loom.com/embed/3c17d683cdb74d36a3698763cc558f56

## 先决条件

- 已安装 [Claude Code](https://docs.anthropic.com/en/docs/claude-code/overview)
- 所选提供商的 API 密钥

## 安装

首先，安装带代理支持的 LiteLLM：

```bash
pip install 'litellm[proxy]'
```

## 第 1 步：设置 config.yaml

使用环境变量创建安全配置：

```yaml
model_list:
  # Claude models
  - model_name: claude-3-5-sonnet-20241022
    litellm_params:
      model: anthropic/claude-3-5-sonnet-20241022
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: claude-3-5-haiku-20241022
    litellm_params:
      model: anthropic/claude-3-5-haiku-20241022
      api_key: os.environ/ANTHROPIC_API_KEY


litellm_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

设置环境变量：

```bash
export ANTHROPIC_API_KEY="your-anthropic-api-key"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
```

## 第 2 步：启动代理

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

## 第 3 步：验证设置

测试你的代理是否正常工作：

```bash
curl -X POST http://0.0.0.0:4000/v1/messages \
-H "Authorization: Bearer $LITELLM_MASTER_KEY" \
-H "Content-Type: application/json" \
-d '{
    "model": "claude-3-5-sonnet-20241022",
    "max_tokens": 1000,
    "messages": [{"role": "user", "content": "What is the capital of France?"}]
}'
```

## 第 4 步：配置 Claude Code

### 方法 1：统一端点（推荐）

将 Claude Code 配置为使用 LiteLLM 的统一端点。此处可以使用虚拟密钥或主密钥：

```bash
export ANTHROPIC_BASE_URL="http://0.0.0.0:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_MASTER_KEY"
```

> **提示：** LITELLM_MASTER_KEY 让 Claude 可以访问所有代理模型，而虚拟密钥只能访问 UI 中设置的模型。

### 方法 2：特定提供商的透传端点

或者，使用 Anthropic 透传端点：

```bash
export ANTHROPIC_BASE_URL="http://0.0.0.0:4000/anthropic"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_MASTER_KEY"
```

## 第 5 步：使用 Claude Code

### 选择模型

指定 Claude Code 使用哪个模型有两种方式：

#### 选项 1：命令行 / 会话内选择模型

在启动 Claude Code 时或在会话中直接指定模型：

```bash
# Specify model at startup
claude --model claude-3-5-sonnet-20241022

# Or change model during a session
/model claude-3-5-haiku-20241022
```

此方法使用你指定的确切模型。

#### 选项 2：环境变量

使用环境变量配置默认模型：

```bash
# Tell Claude Code which models to use by default
export ANTHROPIC_DEFAULT_SONNET_MODEL=claude-3-5-sonnet-20241022
export ANTHROPIC_DEFAULT_HAIKU_MODEL=claude-3-5-haiku-20241022
export ANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-3-5-20240229

claude  # Will use the models specified above
```

**注意：** Claude Code 可能会缓存上一次会话中的模型。如果环境变量未生效，请使用选项 1 显式设置模型。

**重要：** LiteLLM 配置中的 `model_name` 必须与 Claude Code 请求的模型一致（来自环境变量或命令行）。

### 使用 1M 上下文窗口

Claude Code 支持通过 `[1m]` 后缀在 Claude 4+ 模型上使用扩展上下文（100 万词元）：

```bash
# Use Sonnet 4.5 with 1M context (requires quotes for shell)
claude --model 'claude-sonnet-4-5-20250929[1m]'

# Inside a Claude Code session (no quotes needed)
/model claude-sonnet-4-5-20250929[1m]
```

**重要：** 在 shell 中使用带 `[1m]` 的 `--model` 时，必须加引号，防止 shell 解释方括号。

或者，通过环境变量设置为默认值：

```bash
export ANTHROPIC_DEFAULT_SONNET_MODEL='claude-sonnet-4-5-20250929[1m]'
claude
```

**工作原理：**

- Claude Code 在发送给 LiteLLM 前会去掉 `[1m]` 后缀
- Claude Code 自动添加请求头 `anthropic-beta: context-1m-2025-08-07`
- 你的 LiteLLM 配置中的模型名称**不应**包含 `[1m]`

**验证 1M 上下文是否生效：**

```bash
/context
# Should show: 21k/1000k tokens (2%)
```

**定价：** 使用 1M 上下文的模型定价不同。超过 200k 的输入词元按更高费率计费。

## 故障排查

常见问题及解决方案：

**Claude Code 无法连接：**

- 验证代理正在运行：`curl http://0.0.0.0:4000/health`
- 检查 `ANTHROPIC_BASE_URL` 是否设置正确
- 确保 `ANTHROPIC_AUTH_TOKEN` 与你的 LiteLLM 主密钥一致

**认证错误：**

- 验证环境变量已设置：`echo $LITELLM_MASTER_KEY`
- 检查你的 API 密钥是否有效且有足够余额
- 确保 `ANTHROPIC_AUTH_TOKEN` 与你的 LiteLLM 主密钥一致

**找不到模型：**

- 在 LiteLLM 日志中检查 Claude Code 正在请求哪个模型
- 确保你的 `config.yaml` 中有匹配的 `model_name` 条目
- 如果使用环境变量，请验证它们已设置：`echo $ANTHROPIC_DEFAULT_SONNET_MODEL`

**1M 上下文不生效（显示 200k 而不是 1000k）：**

- 验证你使用了 `[1m]` 后缀：`/model your-model-name[1m]`
- 在 LiteLLM 日志中检查请求里是否有请求头 `context-1m-2025-08-07`
- 确保你的模型支持 1M 上下文（只有部分 Claude 模型支持）
- 你的 LiteLLM 配置中的 `model_name` **不应**包含 `[1m]`

## 使用多个模型和提供商

你可以将 LiteLLM 配置为路由到任何受支持的提供商。以下是一个多提供商示例：

```yaml
model_list:
  # OpenAI models
  - model_name: codex-mini
    litellm_params:
      model: openai/codex-mini
      api_key: os.environ/OPENAI_API_KEY
      api_base: https://api.openai.com/v1

  - model_name: o3-pro
    litellm_params:
      model: openai/o3-pro
      api_key: os.environ/OPENAI_API_KEY
      api_base: https://api.openai.com/v1

  - model_name: gpt-4o
    litellm_params:
      model: openai/gpt-4o
      api_key: os.environ/OPENAI_API_KEY
      api_base: https://api.openai.com/v1

  # Anthropic models
  - model_name: claude-3-5-sonnet-20241022
    litellm_params:
      model: anthropic/claude-3-5-sonnet-20241022
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: claude-3-5-haiku-20241022
    litellm_params:
      model: anthropic/claude-3-5-haiku-20241022
      api_key: os.environ/ANTHROPIC_API_KEY

  # AWS Bedrock
  - model_name: claude-bedrock
    litellm_params:
      model: bedrock/us.anthropic.claude-haiku-4-5-20251001-v1:0
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
      aws_region_name: us-east-1

litellm_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

**注意：** `model_name` 可以是你选择的任意名称。Claude Code 会请求你指定的模型（通过环境变量或命令行），LiteLLM 会将其路由到 `litellm_params` 中配置的 `model`。

无缝切换模型：

```bash
# Use environment variables to set defaults
export ANTHROPIC_DEFAULT_SONNET_MODEL=claude-3-5-sonnet-20241022
export ANTHROPIC_DEFAULT_HAIKU_MODEL=claude-3-5-haiku-20241022

# Or specify directly
claude --model claude-3-5-sonnet-20241022  # Complex reasoning
claude --model claude-3-5-haiku-20241022    # Fast responses
claude --model claude-bedrock                # Bedrock deployment
```

## Claude Code 使用的默认模型

如果你**没有**设置环境变量，Claude Code 会使用这些默认模型名称：

| 用途                         | 默认模型名称（v2.1.14）           |
| ---------------------------- | --------------------------------- |
| 主模型                       | `claude-sonnet-4-5-20250929`      |
| 轻量任务（子代理、摘要）     | `claude-haiku-4-5-20251001`       |
| 规划模式                     | `claude-opus-4-5-20251101`        |

如果你希望 Claude Code 在不设置环境变量的情况下工作，LiteLLM 配置应包含这些模型名称：

```yaml
model_list:
  - model_name: claude-sonnet-4-5-20250929
    litellm_params:
      # Can be any provider - Anthropic, Bedrock, Vertex AI, etc.
      model: anthropic/claude-sonnet-4-5-20250929
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: claude-haiku-4-5-20251001
    litellm_params:
      model: anthropic/claude-haiku-4-5-20251001
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: claude-opus-4-5-20251101
    litellm_params:
      model: anthropic/claude-opus-4-5-20251101
      api_key: os.environ/ANTHROPIC_API_KEY
```

**警告：** 这些默认模型名称可能会随 Claude Code 新版本而变化。请检查 LiteLLM 代理日志中的 "model not found" 错误，以确定 Claude Code 正在请求什么。

## 其他资源

- [LiteLLM Documentation](https://docs.litellm.ai/)
- [Claude Code Documentation](https://docs.anthropic.com/en/docs/claude-code/overview)
- [Anthropic's LiteLLM Configuration Guide](https://docs.anthropic.com/en/docs/claude-code/llm-gateway#litellm-configuration)
