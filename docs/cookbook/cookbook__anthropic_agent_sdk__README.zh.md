# Claude Agent SDK with LiteLLM Gateway

一个简单示例，展示如何将 Claude 的 Agent SDK 与作为代理的 LiteLLM 一起使用。这使您可以通过 Agent SDK 使用任意 LLM 提供商（OpenAI、Bedrock、Azure 等）。

## Quick Start

### 1. Install dependencies

```bash
pip install anthropic claude-agent-sdk litellm
```

### 2. Start LiteLLM proxy

```bash
# Simple start with Claude
litellm --model claude-sonnet-4-20250514

# Or with a config file
litellm --config config.yaml
```

启动代理前生成主密钥：

```bash
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
```

### 3. Run the chat

**基础 Agent（无 MCP）：**

```bash
python main.py
```

**带 MCP 的 Agent（使用 DeepWiki2 进行研究）：**

```bash
python agent_with_mcp.py
```

如果 MCP 连接失败，可以将其禁用：

```bash
USE_MCP=false python agent_with_mcp.py
```

就是这样！您现在可以在终端中与该 Agent 对话。

### Chat Commands

对话时可以使用以下命令：
- `models` - 列出所有可用模型（从 LiteLLM 代理获取）
- `model` - 切换到其他模型
- `clear` - 开始新会话
- `quit` 或 `exit` - 结束对话

聊天会自动从 LiteLLM 代理的 `/models` 端点获取可用模型，因此您始终能看到当前配置的模型。

## Configuration

如有需要，请设置以下环境变量：

```bash
export LITELLM_PROXY_URL="http://localhost:4000"
export LITELLM_API_KEY="$LITELLM_MASTER_KEY"
export LITELLM_MODEL="bedrock-claude-sonnet-4.5"
```

或直接使用默认值——默认将连接到 `http://localhost:4000`。

## Files

- `main.py` - 不带 MCP 的基础交互式 Agent
- `agent_with_mcp.py` - 集成 MCP 服务器的 Agent（DeepWiki2）
- `common.py` - 共享工具和函数
- `config.example.yaml` - LiteLLM 配置示例
- `requirements.txt` - Python 依赖项

## Example Config File

如果要使用多个模型，请创建 `config.yaml`（参见 `config.example.yaml`）：

```yaml
model_list:
  - model_name: bedrock-claude-sonnet-4
    litellm_params:
      model: "bedrock/us.anthropic.claude-sonnet-4-20250514-v1:0"
      aws_region_name: "us-east-1"

  - model_name: bedrock-claude-sonnet-4.5
    litellm_params:
      model: "bedrock/us.anthropic.claude-sonnet-4-5-20250929-v1:0"
      aws_region_name: "us-east-1"
```

然后使用以下命令启动 LiteLLM：`litellm --config config.yaml`

## How It Works

关键在于将 Agent SDK 指向 LiteLLM，而不是直接指向 Anthropic：

```python
# Point to LiteLLM gateway (not Anthropic)
os.environ["ANTHROPIC_BASE_URL"] = "http://localhost:4000"
os.environ["ANTHROPIC_API_KEY"] = os.environ["LITELLM_API_KEY"]

# Use any model configured in LiteLLM
options = ClaudeAgentOptions(
    model="bedrock-claude-sonnet-4",  # or gpt-4, or anything else
    system_prompt="You are a helpful assistant.",
    max_turns=50,
)
```

注意：不要在基础 URL 中添加 `/anthropic`——LiteLLM 会自动处理路由。

## Why Use This?

- **轻松切换提供商**：使用相同代码即可对接 OpenAI、Bedrock、Azure 等。
- **成本跟踪**：LiteLLM 会跟踪所有 Agent 会话中的支出
- **限流**：为 Agent 使用设置预算和限制
- **负载均衡**：将请求分散到多个 API 密钥或区域
- **回退**：某个模型失败时自动使用其他模型重试

## Troubleshooting

**连接错误？**
- 确保 LiteLLM 正在运行：`litellm --model your-model`
- 检查 URL 是否正确（默认值：`http://localhost:4000`）

**身份验证错误？**
- 验证 LiteLLM API 密钥是否正确
- 确保该模型已在 LiteLLM 设置中配置

**找不到模型？**
- 检查模型名称是否与 LiteLLM 配置中的名称一致
- 运行 `litellm --model your-model` 测试是否可用

**带 MCP 的 Agent 卡住或失败？**
- MCP 服务器可能在 `http://localhost:4000/mcp/deepwiki2` 上不可用
- 尝试禁用 MCP：`USE_MCP=false python agent_with_mcp.py`
- 或使用基础 Agent：`python main.py`

## Learn More

- [LiteLLM Docs](https://docs.litellm.ai/)
- [Claude Agent SDK](https://github.com/anthropics/anthropic-agent-sdk)
- [LiteLLM Proxy Guide](https://docs.litellm.ai/docs/proxy/quick_start)
