# 结合 LiteLLM 使用 Gollem Go 智能体框架

这是一个可运行的示例，展示如何将 [gollem](https://github.com/fugue-labs/gollem)（一个生产级 Go 智能体框架）与 LiteLLM 作为代理网关一起使用。这让 Go 开发者能够通过单个代理访问 100 多个 LLM 提供商，同时保持工具调用和结构化输出的编译时类型安全。

## 快速开始

### 1. 启动 LiteLLM 代理

```bash
# Simple start with a single model
litellm --model gpt-4o

# Or with the example config for multi-provider access
litellm --config proxy_config.yaml
```

### 2. 运行示例

```bash
# Install Go dependencies
go mod tidy

# Basic agent
go run ./basic

# Agent with type-safe tools
go run ./tools

# Streaming responses
go run ./streaming
```

## 配置

随附的 `proxy_config.yaml` 通过 LiteLLM 设置了三个提供商：

```yaml
model_list:
  - model_name: gpt-4o          # OpenAI
  - model_name: claude-sonnet    # Anthropic
  - model_name: gemini-pro       # Google Vertex AI
```

在 Go 中只需更改一个字符串即可切换提供商 —— 无需修改代码：

```go
model := openai.NewLiteLLM("http://localhost:4000",
    openai.WithModel("gpt-4o"),        // OpenAI
    // openai.WithModel("claude-sonnet"),  // Anthropic
    // openai.WithModel("gemini-pro"),     // Google
)
```

## 示例

### `basic/` —— 基础智能体

将 gollem 连接到 LiteLLM 并运行一个简单的提示词。演示 `NewLiteLLM` 构造函数和基础智能体的创建。

### `tools/` —— 类型安全的工具

展示 gollem 的编译时类型安全工具框架如何通过 LiteLLM 的工具使用直通能力工作。工具参数是带有 JSON 标签的 Go 结构体 —— schema 在编译时自动生成。

### `streaming/` —— 流式响应

使用 Go 1.23+ 的 range-over-function 迭代器实现实时词元流式输出，经由 LiteLLM 的 SSE 直通代理。

## 工作原理

Gollem 的 `openai.NewLiteLLM()` 构造函数创建一个指向你的 LiteLLM 代理的 OpenAI 兼容提供商。由于 LiteLLM 使用 OpenAI API 协议，一切都开箱即用：

- **聊天补全** —— 标准请求/响应
- **工具使用** —— LiteLLM 透明传递工具定义和调用
- **流式** —— 通过 LiteLLM 代理的 Server-Sent Events
- **结构化输出** —— JSON schema 响应格式适用于支持该格式的模型

```
Go App (gollem) → LiteLLM Proxy → OpenAI / Anthropic / Google / ...
```

## 为什么使用这个方案？

- **类型安全的 Go**：工具、结构化输出和智能体配置都具备编译时类型检查 —— 没有运行时意外
- **单一代理，多个模型**：只需改动模型名字符串，即可在 OpenAI、Anthropic、Google 和其他 100 多个提供商之间切换
- **零依赖核心**：gollem 的核心没有外部依赖 —— 只有标准库
- **单二进制部署**：`go build` 生成单个二进制文件，无需 pip/venv/Docker
- **成本跟踪与限流**：LiteLLM 在代理层处理成本跟踪、限流和回退

## 环境变量

```bash
# Required for providers you want to use (set in LiteLLM config or env)
export OPENAI_API_KEY="sk-..."
export ANTHROPIC_API_KEY="sk-ant-..."

# Optional: point to a non-default LiteLLM proxy
export LITELLM_PROXY_URL="http://localhost:4000"
```

## 故障排除

**连接错误？**
- 确认 LiteLLM 正在运行：`litellm --model gpt-4o`
- 检查 URL 是否正确（默认：`http://localhost:4000`）

**找不到模型？**
- 核实模型名与 LiteLLM 中配置的一致
- 运行 `curl http://localhost:4000/models` 查看可用模型

**工具调用不工作？**
- 确保底层模型支持工具使用（GPT-4o、Claude、Gemini）
- 查看 LiteLLM 日志中是否有提供商相关的错误

## 了解更多

- [gollem GitHub](https://github.com/fugue-labs/gollem)
- [gollem API Reference](https://pkg.go.dev/github.com/fugue-labs/gollem/core)
- [LiteLLM Proxy Docs](https://docs.litellm.ai/docs/simple_proxy)
- [LiteLLM Supported Models](https://docs.litellm.ai/docs/providers)
