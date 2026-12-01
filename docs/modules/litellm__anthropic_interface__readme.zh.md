## 在 Anthropic 接口中使用 LLM API 端点

注意：之所以称为 `anthropic_interface`，是因为 `anthropic` 是一个知名的 python 包，会导致 mypy 类型检查失败。

## 用法
---

### LiteLLM Python SDK

#### 非流式示例
```python showLineNumbers title="Example using LiteLLM Python SDK"
import litellm
response = await litellm.anthropic.messages.acreate(
    messages=[{"role": "user", "content": "Hello, can you tell me a short joke?"}],
    api_key=api_key,
    model="anthropic/claude-3-haiku-20240307",
    max_tokens=100,
)
```

示例响应：
```json
{
  "content": [
    {
      "text": "Hi! this is a very short joke",
      "type": "text"
    }
  ],
  "id": "msg_013Zva2CMHLNnXjNJJKqJ2EF",
  "model": "claude-3-7-sonnet-20250219",
  "role": "assistant",
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "type": "message",
  "usage": {
    "input_tokens": 2095,
    "output_tokens": 503,
    "cache_creation_input_tokens": 2095,
    "cache_read_input_tokens": 0
  }
}
```

#### 流式示例
```python showLineNumbers title="Example using LiteLLM Python SDK"
import litellm
response = await litellm.anthropic.messages.acreate(
    messages=[{"role": "user", "content": "Hello, can you tell me a short joke?"}],
    api_key=api_key,
    model="anthropic/claude-3-haiku-20240307",
    max_tokens=100,
    stream=True,
)
async for chunk in response:
    print(chunk)
```

### 可选的初始词元数估算

当 `/v1/messages` 通过 Chat Completions 适配器进行流式传输时，开头的
`message_start.usage.input_tokens` 默认为 `0`。要在响应流式传输期间显示估算的提示词
大小，请启用 `anthropic_messages_estimate_initial_input_tokens`。
此设置默认为 `false`，适用于使用该适配器的所有请求

对于已有的代理部署，在 `config.yaml` 的 `litellm_settings` 下添加该设置，并重启代理。使用 YAML 布尔值，不加引号

```yaml
litellm_settings:
  anthropic_messages_estimate_initial_input_tokens: true
```

对于 Python SDK，在发起流式 Messages 请求之前设置该选项

```python
import litellm

litellm.anthropic_messages_estimate_initial_input_tokens = True
```

向一个由 Chat Completions 支持的模型（例如 `hosted_vllm/` 模型）发送流式 Messages 请求。开头的 `message_start` 事件会包含估算的输入词元数。如果估算失败，该计数仍为 `0`。在 YAML 中将该选项设为 `false`、在 Python 中设为 `False`，即可禁用估算并跳过词元计数

开头计数是近似值，不适用于计费或强制执行精确的上下文限制。开头的输出计数和缓存计数保持为 `0`。最终的 `message_delta` 用量仍来自提供商，并优先于开头的估算值。原生 Anthropic 流、Responses 适配器和非流式响应不受影响。此设置不会选择适配器

### LiteLLM 代理服务器


1. 设置 config.yaml

```yaml
model_list:
    - model_name: anthropic-claude
      litellm_params:
        model: claude-3-7-sonnet-latest
```

2. 启动代理

```bash
litellm --config /path/to/config.yaml
```

3. 测试一下！

<Tabs>
<TabItem label="Anthropic Python SDK" value="python">

```python showLineNumbers title="Example using LiteLLM Proxy Server"
import anthropic

# point anthropic sdk to litellm proxy
client = anthropic.Anthropic(
    base_url="http://0.0.0.0:4000",
    api_key="<your-master-key>",
)

response = client.messages.create(
    messages=[{"role": "user", "content": "Hello, can you tell me a short joke?"}],
    model="anthropic/claude-3-haiku-20240307",
    max_tokens=100,
)
```
</TabItem>
<TabItem label="curl" value="curl">

```bash showLineNumbers title="Example using LiteLLM Proxy Server"
curl -L -X POST 'http://0.0.0.0:4000/v1/messages' \
-H 'content-type: application/json' \
-H 'x-api-key: $LITELLM_API_KEY' \
-H 'anthropic-version: 2023-06-01' \
-d '{
  "model": "anthropic-claude",
  "messages": [
    {
      "role": "user",
      "content": "Hello, can you tell me a short joke?"
    }
  ],
  "max_tokens": 100
}'
```
