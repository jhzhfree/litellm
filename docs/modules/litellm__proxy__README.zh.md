# litellm-proxy

一个本地、快速、轻量的 **OpenAI 兼容服务器**，可调用 100 多种 LLM API。

## 用法

```shell
$ uv tool install litellm
```
```shell
$ litellm --model ollama/codellama

#INFO: Ollama running on http://0.0.0.0:8000
```

## 替换 OpenAI base URL

```python
import openai # openai v1.0.0+
client = openai.OpenAI(api_key="anything",base_url="http://0.0.0.0:8000") # set proxy to base_url
# request sent to model set on litellm proxy, `litellm --model`
response = client.chat.completions.create(model="gpt-3.5-turbo", messages = [
    {
        "role": "user",
        "content": "this is a test request, write a short poem"
    }
])

print(response)
```

[**查看如何调用 Huggingface、Bedrock、TogetherAI、Anthropic 等**](https://docs.litellm.ai/docs/simple_proxy)


---

### 文件夹结构

**路由**
- `proxy_server.py` - 所有 OpenAI 兼容路由 - `/v1/chat/completion`、`/v1/embedding`，以及模型信息路由 - `/v1/models`、`/v1/model/info`、`/v1/model_group_info`
- `health_endpoints/` - `/health`、`/health/liveliness`、`/health/readiness`
- `management_endpoints/key_management_endpoints.py` - 所有 `/key/*` 路由
- `management_endpoints/team_endpoints.py` - 所有 `/team/*` 路由
- `management_endpoints/internal_user_endpoints.py` - 所有 `/user/*` 路由
- `management_endpoints/ui_sso.py` - 所有 `/sso/*` 路由
