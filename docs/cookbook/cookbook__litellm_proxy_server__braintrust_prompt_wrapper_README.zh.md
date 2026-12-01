# LiteLLM 的 Braintrust 提示词包装器

本目录包含一个包装器服务器，使 LiteLLM 能够通过通用提示词管理 API 使用来自 [Braintrust](https://www.braintrust.dev/) 的提示词。

## 架构

```
┌─────────────┐         ┌──────────────────────┐         ┌─────────────┐
│   LiteLLM   │ ──────> │  Wrapper Server      │ ──────> │  Braintrust │
│   Client    │         │  (This Server)       │         │     API     │
└─────────────┘         └──────────────────────┘         └─────────────┘
    Uses generic             Transforms                    Stores actual
    prompt manager        Braintrust format              prompt templates
                         to LiteLLM format
```

## 组件

### 1. 通用提示词管理器（`litellm/integrations/generic_prompt_management/`）

一个通用客户端，可与任何实现了 `/beta/litellm_prompt_management` 端点的 API 协同工作。

**预期的 API 响应格式：**
```json
{
  "prompt_id": "string",
  "prompt_template": [
    {"role": "system", "content": "You are a helpful assistant"},
    {"role": "user", "content": "Hello {name}"}
  ],
  "prompt_template_model": "gpt-4",
  "prompt_template_optional_params": {
    "temperature": 0.7,
    "max_tokens": 100
  }
}
```

### 2. Braintrust 包装器服务器（`braintrust_prompt_wrapper_server.py`）

一个 FastAPI 服务器，它：
- 实现 `/beta/litellm_prompt_management` 端点
- 从 Braintrust API 拉取提示词
- 将 Braintrust 响应格式转换为 LiteLLM 格式

## 设置

### 安装依赖

```bash
pip install fastapi uvicorn httpx litellm
```

### 设置环境变量

```bash
export BRAINTRUST_API_KEY="your-braintrust-api-key"
```

## 使用

### 步骤 1：启动包装器服务器

```bash
python braintrust_prompt_wrapper_server.py
```

服务器默认在 `http://localhost:8080` 上启动。

你可以自定义端口和主机：
```bash
export PORT=8000
export HOST=0.0.0.0
python braintrust_prompt_wrapper_server.py
```

### 步骤 2：与 LiteLLM 一起使用

```python
import litellm
from litellm.integrations.generic_prompt_management import GenericPromptManager

# Configure the generic prompt manager to use your wrapper server
generic_config = {
    "api_base": "http://localhost:8080",
    "api_key": "your-braintrust-api-key",  # Will be passed to Braintrust
    "timeout": 30,
}

# Create the prompt manager
prompt_manager = GenericPromptManager(**generic_config)

# Use with completion
response = litellm.completion(
    model="generic_prompt/gpt-4",
    prompt_id="your-braintrust-prompt-id",
    prompt_variables={"name": "World"},  # Variables to substitute
    messages=[{"role": "user", "content": "Additional message"}]
)

print(response)
```

### 步骤 3：直接测试 API

你也可以直接测试包装器 API：

```bash
# Test with curl
curl -H "Authorization: Bearer YOUR_BRAINTRUST_TOKEN" \
     "http://localhost:8080/beta/litellm_prompt_management?prompt_id=YOUR_PROMPT_ID"

# Health check
curl http://localhost:8080/health

# Service info
curl http://localhost:8080/
```

## API 文档

服务器运行后，请访问：
- Swagger UI：`http://localhost:8080/docs`
- ReDoc：`http://localhost:8080/redoc`

## Braintrust 格式转换

包装器会自动转换 Braintrust 的响应格式：

**Braintrust API 响应：**
```json
{
  "id": "prompt-123",
  "prompt_data": {
    "prompt": {
      "type": "chat",
      "messages": [
        {
          "role": "system",
          "content": "You are a helpful assistant"
        }
      ]
    },
    "options": {
      "model": "gpt-4",
      "params": {
        "temperature": 0.7,
        "max_tokens": 100
      }
    }
  }
}
```

**转换为 LiteLLM 格式：**
```json
{
  "prompt_id": "prompt-123",
  "prompt_template": [
    {
      "role": "system",
      "content": "You are a helpful assistant"
    }
  ],
  "prompt_template_model": "gpt-4",
  "prompt_template_optional_params": {
    "temperature": 0.7,
    "max_tokens": 100
  }
}
```

## 支持的参数

包装器会自动将以下 Braintrust 参数映射到 LiteLLM：

- `temperature`
- `max_tokens` / `max_completion_tokens`
- `top_p`
- `frequency_penalty`
- `presence_penalty`
- `n`
- `stop`
- `response_format`
- `tool_choice`
- `function_call`
- `tools`

## 变量替换

通用提示词管理器支持简单的变量替换：

```python
# In your Braintrust prompt:
# "Hello {name}, welcome to {place}!"

# In your code:
prompt_variables = {
    "name": "Alice",
    "place": "Wonderland"
}

# Result:
# "Hello Alice, welcome to Wonderland!"
```

同时支持 `{variable}` 和 `{{variable}}` 语法。

## 错误处理

包装器提供详细的错误信息：

- **401**：缺少或无效的 Braintrust API 令牌
- **404**：在 Braintrust 中未找到提示词
- **502**：连接 Braintrust API 失败
- **500**：转换响应时出错

## 生产部署

用于生产环境时：

1. **使用 HTTPS**：在带有 SSL 的反向代理后部署
2. **认证**：如需要，为包装器端点添加认证
3. **限流**：实施限流以防止滥用
4. **缓存**：考虑缓存提示词响应
5. **监控**：添加日志和监控

Docker 示例：

```dockerfile
FROM python:3.11-slim

WORKDIR /app

RUN pip install fastapi uvicorn httpx

COPY braintrust_prompt_wrapper_server.py .

ENV PORT=8080
ENV HOST=0.0.0.0

EXPOSE 8080

CMD ["python", "braintrust_prompt_wrapper_server.py"]
```

## 扩展到其他提供商

此模式可用于任何提示词管理提供商：

1. 创建一个实现 `/beta/litellm_prompt_management` 的包装器服务器
2. 将提供商的响应转换为 LiteLLM 格式
3. 使用通用提示词管理器进行连接

示例提供商：
- Langsmith
- PromptLayer
- Humanloop
- 自定义内部系统

## 故障排查

### "No Braintrust API token provided"
- 设置 `BRAINTRUST_API_KEY` 环境变量
- 或在 `Authorization: Bearer TOKEN` 请求头中传递令牌

### "Failed to connect to Braintrust API"
- 检查你的网络连接
- 验证 Braintrust API 可访问
- 检查防火墙设置

### "Prompt not found"
- 验证提示词 ID 在 Braintrust 中存在
- 检查你的 API 令牌是否有权访问该提示词

## 许可证

本包装器是 LiteLLM 项目的一部分，遵循相同的许可证。
