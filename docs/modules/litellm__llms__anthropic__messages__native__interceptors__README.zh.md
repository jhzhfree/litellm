# Messages Interceptors

拦截器是 `/v1/messages` 路径的短路处理器。它们在正常后端调用**之前**运行，并可用自身响应完全替代该调用。

## When to add an interceptor

当需要用自身逻辑**完全替代后端调用**时，请使用拦截器——例如运行编排循环、由多个子调用合成响应，或直接短路到非 LLM 后端。

如果只需要在正常调用继续之前**修改请求参数**（工具、stream 标志、元数据），请改用 **pre-request hook**（`_execute_pre_request_hooks` / `CustomLogger.async_pre_request_hook`）。

| 场景 | 使用 |
|---|---|
| 用循环或合成响应替代后端调用 | Interceptor |
| 调用前转换或移除工具 | Pre-request hook |
| 始终启用的功能（LiteLLM 内置行为） | Interceptor |
| 由运维人员注册的可选集成 | `CustomLogger` 回调 |

## How to add a new interceptor

1. 在此目录中创建 `your_feature.py`。
2. 从 `base.py` 实现 `MessagesInterceptor`：
   - `can_handle(tools, custom_llm_provider) -> bool` — 当拦截器接管此请求时返回 True。
   - `async handle(...) -> Union[AnthropicMessagesResponse, AsyncIterator]` — 执行处理并返回响应。
3. 在 `__init__.py` 中将其追加到 `_interceptors` 进行注册。

```python
# your_feature.py
from .base import MessagesInterceptor

class MyFeatureHandler(MessagesInterceptor):
    def can_handle(self, tools, custom_llm_provider):
        return some_condition(tools, custom_llm_provider)

    async def handle(self, *, model, messages, tools, stream, max_tokens,
                     custom_llm_provider, **kwargs):
        ...
        return response
```

```python
# __init__.py
from .your_feature import MyFeatureHandler

_interceptors = [
    AdvisorOrchestrationHandler(),
    MyFeatureHandler(),  # add here
]
```

## Existing interceptors

### `AdvisorOrchestrationHandler`

为不原生支持 `advisor_20260301` 工具的提供商处理该工具（目前为所有非 Anthropic 提供商）。

**触发条件：** `advisor_20260301` 位于 `tools` 中且 `custom_llm_provider` 不在 `ADVISOR_NATIVE_PROVIDERS` 中。

**功能：**
- 将 advisor 工具转换为提供商可理解的普通函数工具。
- 运行执行器模型；当其调用 `advisor` 工具时，运行 advisor 模型并将结果作为 `tool_result` 注入。
- 循环执行，直到执行器生成最终文本响应或超过 `max_uses`。
- 如果调用方请求流式响应，则将最终响应包装在 `FakeAnthropicMessagesStreamIterator` 中。
