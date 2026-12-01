# A2A 到 LiteLLM 补全的桥接

通过 `litellm.acompletion` 路由 A2A 协议请求，使任何 LiteLLM 支持的提供商都能通过 A2A 调用。

## 流程

```
A2A Request → Transform → litellm.acompletion → Transform → A2A Response
```

## SDK 用法

将现有的 `asend_message` 和 `asend_message_streaming` 函数与 `litellm_params` 一起使用：

```python
from litellm.a2a_protocol import asend_message, asend_message_streaming
from a2a.types import SendMessageRequest, SendStreamingMessageRequest, MessageSendParams
from uuid import uuid4

# Non-streaming
request = SendMessageRequest(
    id=str(uuid4()),
    params=MessageSendParams(
        message={"role": "user", "parts": [{"kind": "text", "text": "Hello!"}], "messageId": uuid4().hex}
    )
)
response = await asend_message(
    request=request,
    api_base="http://localhost:2024",
    litellm_params={"custom_llm_provider": "langgraph", "model": "agent"},
)

# Streaming
stream_request = SendStreamingMessageRequest(
    id=str(uuid4()),
    params=MessageSendParams(
        message={"role": "user", "parts": [{"kind": "text", "text": "Hello!"}], "messageId": uuid4().hex}
    )
)
async for chunk in asend_message_streaming(
    request=stream_request,
    api_base="http://localhost:2024",
    litellm_params={"custom_llm_provider": "langgraph", "model": "agent"},
):
    print(chunk)
```

## 代理用法

在 `litellm_params` 中使用 `custom_llm_provider` 配置一个 agent：

```yaml
agents:
  - agent_name: my-langgraph-agent
    agent_card_params:
      name: "LangGraph Agent"
      url: "http://localhost:2024"  # Used as api_base
    litellm_params:
      custom_llm_provider: langgraph
      model: agent
```

当 A2A 请求命中 `/a2a/{agent_id}/message/send` 时，桥接器会：

1. 检测 agent 的 `litellm_params` 中的 `custom_llm_provider`
2. 将 A2A 消息 → OpenAI 消息
3. 调用 `litellm.acompletion(model="langgraph/agent", api_base="http://localhost:2024")`
4. 将响应 → A2A 格式

然后，代理会将面向客户端的响应规范化为 agent 固定的 `protocolVersion`（`0.3` 或 `1.0`）。补全桥接 agent 无需额外的提供商配置 — 只有当你的客户端需要特定线格式时才固定 `protocolVersion`。

## 类

- `A2ACompletionBridgeTransformation` - 用于消息格式转换的静态方法
- `A2ACompletionBridgeHandler` - 用于处理请求（流式/非流式）的静态方法
