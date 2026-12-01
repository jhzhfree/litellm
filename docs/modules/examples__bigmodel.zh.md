# BigModel（智谱 AI）

国内 BigModel 平台使用 `bigmodel/`，国际 Z.AI 使用 `zai/`。每个平台使用各自的凭据和默认 URL

```yaml
model_list:
  - model_name: glm
    litellm_params:
      model: bigmodel/glm-5.3
      api_key: os.environ/BIGMODEL_API_KEY
      api_base: https://open.bigmodel.cn
```

一份模型配置支持全部三种原生 API。提供商根据所请求的 API 选择上游端点

| 代理端点 | BigModel 端点 |
| --- | --- |
| `/v1/chat/completions` | `/api/paas/v4/chat/completions` |
| `/v1/responses` | `/api/v1/responses` |
| `/v1/messages` | `/api/anthropic/v1/messages` |

`api_base` 是可选的，默认为 `https://open.bigmodel.cn`。设置 `BIGMODEL_API_BASE` 可覆盖默认值，或传入显式的 `api_base` 以覆盖环境变量值。现有的特定 API base URL 和完整端点 URL 会被规范化，同时保留自定义代理的路径前缀

GLM Coding Plan 密钥使用 `https://open.bigmodel.cn/api/coding/paas/v4` 作为其 `api_base`，因为 Coding Plan 密钥和标准密钥无法在彼此的端点上工作。此时 Chat Completions 调用 Coding Plan 端点，而 Responses 和 Messages 仍使用上表中的端点

管理 UI 会列出 BigModel（智谱 AI），显示其官方徽标，并提供一个必填的密码形式 API Key 字段和一个带默认 URL 的可选 API Base 字段。认证使用显式的 `api_key` 或 `BIGMODEL_API_KEY`

```python
import litellm

chat = litellm.completion(
    model="bigmodel/glm-5.3",
    messages=[{"role": "user", "content": "Hello"}],
    thinking={"type": "enabled"},
    reasoning_effort="low",
)

response = litellm.responses(
    model="bigmodel/glm-5.3",
    input="Hello",
    reasoning={"effort": "low"},
    store=True,
)

async def messages():
    return await litellm.anthropic.messages.acreate(
        model="bigmodel/glm-5.3",
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello"}],
        thinking={"type": "adaptive"},
        output_config={"effort": "low"},
    )
```

每个 API 都保留其原生响应格式和流式事件。原生 Messages SDK 入口是异步的，代理的 `/v1/messages` 路由也同样是异步的

GLM-5.3、GLM-5.3-Flash 和 GLM-5.3-FlashX 使用常开思考。GLM-5.3 支持 `low`、`high` 和 `max` 推理强度。Messages 保留原生的 `thinking`、`output_config` 和 `reasoning_effort` 参数

如果需要续写、检索或删除，请在创建 Responses 请求时设置 `store=True`。使用 LiteLLM 返回的响应 ID。BigModel 文档说明保留期为七天，不支持 cancel、compact、原生 WebSocket 或 file_search

模型目录和打包的备份包含 GLM-5.3、GLM-5.3-Flash 和 GLM-5.3-FlashX。价格以美元/词元表示，使用静态的 7.0 人民币/美元换算，来源和验证日期记录在每个条目的元数据中。针对特定合同的部署价格请使用现有的 `litellm_params` 成本字段

API 参考：[Chat Completions](https://docs.bigmodel.cn/cn/guide/develop/openai/introduction)、[Responses](https://docs.bigmodel.cn/cn/guide/develop/responses/introduction)、[Messages](https://docs.bigmodel.cn/cn/guide/develop/claude/introduction) 和[定价](https://docs.bigmodel.cn/cn/guide/start/pricing)，核对日期为 2026-10-27
