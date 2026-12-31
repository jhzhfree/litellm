# WebSearch 拦截架构

为不原生支持 WebSearch 的模型（例如 Bedrock/Claude）提供服务端 WebSearch 工具执行能力。

## 工作原理

用户发起**一次** `litellm.messages.acreate()` 调用 → 获得包含搜索结果的最终答案。
智能体循环在服务端透明地完成。

## LiteLLM 标准网络搜索工具

LiteLLM 定义了一种标准的网络搜索工具格式（`litellm_web_search`），所有原生提供商工具都会被转换为该格式。这实现了跨提供商的一致拦截。

**标准工具定义**（定义在 `tools.py` 中）：
```python
{
    "name": "litellm_web_search",
    "description": "Search the web for information...",
    "input_schema": {
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "The search query"}
        },
        "required": ["query"]
    }
}
```

**工具名称常量**：`LITELLM_WEB_SEARCH_TOOL_NAME = "litellm_web_search"`（定义在 `litellm/constants.py` 中）

### 支持的工具格式

拦截系统会自动检测并处理：

| Tool Format | Example | Provider | Detection Method | Future-Proof |
|-------------|---------|----------|------------------|-------------|
| **LiteLLM 标准** | `name="litellm_web_search"` | 任意 | 名称直接匹配 | 不适用 |
| **Anthropic 原生** | `type="web_search_20250305"` | Bedrock、Claude API | 类型前缀：`startswith("web_search_")` | ✅ 是（web_search_2026 等） |
| **Claude Code CLI** | `name="web_search"`, `type="web_search_20250305"` | Claude Code | 名称 + 类型检查 | ✅ 是（与版本无关） |
| **旧版** | `name="WebSearch"` | 自定义 | 名称匹配 | 不适用（向后兼容） |

**未来兼容性**：`tools.py` 中的 `startswith("web_search_")` 检查会自动支持未来的 Anthropic 网络搜索版本。

### Claude Code CLI 集成

Claude Code（Anthropic 官方 CLI）使用 Anthropic 的原生工具格式发送网络搜索请求：

```python
{
    "type": "web_search_20250305",
    "name": "web_search",
    "max_uses": 8
}
```

**处理过程：**
1. Claude Code 将原生 `web_search_20250305` 工具发送到 LiteLLM 代理
2. LiteLLM 进行拦截并转换为 `litellm_web_search` 标准格式
3. Bedrock 收到转换后的工具（而非原生格式）
4. 模型针对 `litellm_web_search` 返回 `tool_use` 块（而非 `server_tool_use`）
5. LiteLLM 的智能体循环拦截该 `tool_use`
6. 使用配置的提供商（Perplexity、Tavily 等）执行 `litellm.asearch()`
7. 将最终答案返回给 Claude Code 用户

**无拦截时**：Bedrock 会收到原生工具 → 尝试原生执行 → 返回 `web_search_tool_result_error` 及 `invalid_tool_input`

**有拦截时**：LiteLLM 进行转换 → Bedrock 返回 tool_use → LiteLLM 执行搜索 → 返回最终答案 ✅

### 原生工具转换

原生工具在发送给提供商**之前**会被转换为 LiteLLM 标准格式：

1. **转换点**（`litellm/llms/anthropic/messages/native/handler.py`）：
   - 位于 `anthropic_messages()` 函数中（第 60-127 行）
   - 在发起 API 请求**之前**运行
   - 使用 `is_web_search_tool()` 检测原生网络搜索工具
   - 使用 `get_litellm_web_search_tool()` 转换为 `litellm_web_search` 格式
   - 防止提供商原生执行搜索（避免 `web_search_tool_result_error`）

2. **响应检测**（`transformation.py`）：
   - 检测带有任意网络搜索工具名称的 `tool_use` 块
   - 处理：`litellm_web_search`、`WebSearch`、`web_search`
   - 提取搜索查询以供执行

**转换示例**：
```python
# Input (Claude Code's native tool)
{
    "type": "web_search_20250305",
    "name": "web_search",
    "max_uses": 8
}

# Output (LiteLLM standard)
{
    "name": "litellm_web_search",
    "description": "Search the web for information...",
    "input_schema": {...}
}
```

---

## 请求流程

### 无拦截（客户端）

用户手动处理工具执行：
1. 用户调用 `litellm.messages.acreate()` → 获得 `tool_use` 响应
2. 用户执行 `litellm.asearch()`
3. 用户带着结果再次调用 `litellm.messages.acreate()`
4. 用户获得最终答案

**结果**：2 次 API 调用，手动执行工具

### 有拦截（服务端）

服务端自动处理工具执行：

```mermaid
sequenceDiagram
    participant User
    participant Messages as litellm.messages.acreate()
    participant Handler as llm_http_handler.py
    participant Logger as WebSearchInterceptionLogger
    participant Router as proxy_server.llm_router
    participant Search as litellm.asearch()
    participant Provider as Bedrock API

    User->>Messages: acreate(tools=[WebSearch])
    Messages->>Handler: async_anthropic_messages_handler()
    Handler->>Provider: Request
    Provider-->>Handler: Response (tool_use)
    Handler->>Logger: async_should_run_agentic_loop()
    Logger->>Logger: Detect WebSearch tool_use
    Logger-->>Handler: (True, tools)
    Handler->>Logger: async_run_agentic_loop(tools)
    Logger->>Router: Get search_provider from search_tools
    Router-->>Logger: search_provider
    Logger->>Search: asearch(query, provider)
    Search-->>Logger: Search results
    Logger->>Logger: Build tool_result message
    Logger->>Messages: acreate() with results
    Messages->>Provider: Request with search results
    Provider-->>Messages: Final answer
    Messages-->>Logger: Final response
    Logger-->>Handler: Final response
    Handler-->>User: Final answer (with search results)
```

**结果**：用户只需 1 次 API 调用，服务端处理智能体循环

---

## 关键组件

| Component | File | Purpose |
|-----------|------|---------|
| **WebSearchInterceptionLogger** | `handler.py` | 实现智能体循环钩子的 CustomLogger |
| **工具标准化** | `tools.py` | 标准工具定义、检测和工具函数 |
| **工具名称常量** | `constants.py` | `LITELLM_WEB_SEARCH_TOOL_NAME = "litellm_web_search"` |
| **工具转换** | `anthropic/.../ handler.py` | 在 API 调用前将原生工具转换为 LiteLLM 标准格式 |
| **转换逻辑** | `transformation.py` | 检测 tool_use、构建 tool_result 消息、格式化搜索响应 |
| **智能体循环钩子** | `integrations/custom_logger.py` | 基础钩子：`async_should_run_agentic_loop()`、`async_run_agentic_loop()` |
| **钩子编排** | `llms/custom_httpx/llm_http_handler.py` | `_call_agentic_completion_hooks()`——在响应后调用钩子 |
| **路由搜索工具** | `proxy/proxy_server.py` | `llm_router.search_tools`——配置的搜索提供商 |
| **搜索端点** | `proxy/search_endpoints/endpoints.py` | 用于选择搜索提供商的路由逻辑 |

---

## 配置

```python
from litellm.integrations.websearch_interception import (
    WebSearchInterceptionLogger,
    get_litellm_web_search_tool,
)
from litellm.types.utils import LlmProviders

# Enable for Bedrock with specific search tool
litellm.callbacks = [
    WebSearchInterceptionLogger(
        enabled_providers=[LlmProviders.BEDROCK],
        search_tool_name="my-perplexity-tool"  # Optional: uses router's first tool if None
    )
]

# Make request with LiteLLM standard tool (recommended)
response = await litellm.messages.acreate(
    model="bedrock/us.anthropic.claude-sonnet-4-5-20250929-v1:0",
    messages=[{"role": "user", "content": "What is LiteLLM?"}],
    tools=[get_litellm_web_search_tool()],  # LiteLLM standard
    max_tokens=1024,
    stream=True  # Auto-converted to non-streaming
)

# OR send native tools - they're auto-converted to LiteLLM standard
response = await litellm.messages.acreate(
    model="bedrock/us.anthropic.claude-sonnet-4-5-20250929-v1:0",
    messages=[{"role": "user", "content": "What is LiteLLM?"}],
    tools=[{
        "type": "web_search_20250305",  # Native Anthropic format
        "name": "web_search",
        "max_uses": 8
    }],
    max_tokens=1024,
)
```

---

## 循环上限

一个被拦截的请求可以链式触发多次后续模型调用，因为模型通常会在阅读第一批结果后再次搜索。`max_agentic_loops` 限制这些后续调用的运行次数，默认值为 3。如果模型连续两次请求完全相同的工具调用，LiteLLM 也会提前中断循环。

在该功能上设置上限，拦截器会将其应用于 `/v1/messages` 请求：

```yaml
litellm_settings:
  websearch_interception_params:
    enabled_providers: ["bedrock"]
    max_agentic_loops: 5
```

或者按部署设置，其优先级高于功能级别设置：

```yaml
model_list:
  - model_name: claude-sonnet-4-5
    litellm_params:
      model: bedrock/us.anthropic.claude-sonnet-4-5-20250929-v1:0
      max_agentic_loops: 5
```

客户端无法设置该值。`max_agentic_loops` 位于代理的不可信字段列表中，因此携带该字段的请求体会被忽略，单个请求永远无法驱动无限数量的上游模型调用。

两处配置都会在配置加载时校验，如果值不是至少为 1 的整数，代理会拒绝启动，而不是等到后续才暴露问题。按部署的设置是在读取模型列表时检查的，而不是在 `LiteLLM_Params` 上检查，因为代理使用 `ignore_invalid_deployments=True` 构建其路由，若在那里进行校验，会静默丢弃该部署，而不是拒绝启动。

当非流式 `/v1/messages` 请求达到上限时，回合就此结束，客户端收到最后一次响应，其中内部 `litellm_web_search` 工具调用已被移除，且 `stop_reason: end_turn`。客户端从未声明该工具，因此保留该块会向它递上一个无法回答的工具调用。答案可能不如有更多循环时完整，这是上限带来的取舍。如果被拒绝的调用是唯一剩余的块，则返回的回合中完全不包含文本。

此处客户端不能指定非流式并不构成限制，因为请求流式的客户端会得到同样的处理。拦截会在循环运行之前将被拦截的 `stream=True` 请求转换为非流式，并在回合完成后重新构建 SSE 流，因此上限总是在客户端尚未看到的响应上触发。`AgenticStreamingIterator` 是唯一一个在事件已上线时进入循环的调用方，它会持续抛出错误，因为最终回合到达那里时会作为第二条消息而非替代消息出现。

另外两个接口尚未获得这种处理。`/v1/responses` 返回其自身的形状，终结器不会重写它，因此它仍会交回内部调用。而 `/v1/chat/completions` 在 `litellm_core_utils/chat_completion_agentic_loop.py` 中运行这些轨道的自身副本，仍会抛出错误而非结束回合。两者均单独跟踪

---

## 流式支持

WebSearch 拦截对流式和非流式请求都能透明地工作。

**流式处理方式：**
1. 用户使用 `stream=True` 和 WebSearch 工具发起请求
2. 在 API 调用之前，`anthropic_messages()` 检测到 WebSearch 且拦截已启用
3. 在内部将 `stream=True` → `stream=False`
4. 智能体循环使用非流式响应执行
5. 将最终响应返回给用户（非流式）

**为何采用这种方式：**
- 服务端智能体循环需要消费完整响应才能检测 tool_use
- 用户通过启用 WebSearch 拦截来选择此行为
- 提供无缝体验，无需客户端更改

**测试：**
- **非流式**：`test_websearch_interception_e2e.py`
- **流式**：`test_websearch_interception_streaming_e2e.py`

---

## 搜索提供商选择

1. 如果指定了 `search_tool_name` → 在 `llm_router.search_tools` 中查找
2. 如果未找到或为 None → 使用第一个可用的搜索工具
3. 如果没有路由或没有工具 → 回退到 `perplexity`

路由配置示例：
```yaml
search_tools:
  - search_tool_name: "my-perplexity-tool"
    litellm_params:
      search_provider: "perplexity"
  - search_tool_name: "my-tavily-tool"
    litellm_params:
      search_provider: "tavily"
  - search_tool_name: "my-you-com-tool"
    litellm_params:
      search_provider: "you_com"
```

---

## 消息流程

### 初始请求
```python
messages = [{"role": "user", "content": "What is LiteLLM?"}]
tools = [{"name": "WebSearch", ...}]
```

### 第一次 API 调用（内部）
**响应**：`tool_use`，其中 `name="WebSearch"`，`input={"query": "what is litellm"}`

### 服务端处理
1. Logger 检测到 WebSearch tool_use
2. 从路由中查找搜索提供商
3. 执行 `litellm.asearch(query="what is litellm", search_provider="perplexity")`
4. 获得结果：`"Title: Example Docs\nURL: docs.example.com\n..."`

### 后续请求（内部）
```python
messages = [
    {"role": "user", "content": "What is LiteLLM?"},
    {"role": "assistant", "content": [{"type": "tool_use", ...}]},
    {"role": "user", "content": [{"type": "tool_result", "content": "search results..."}]}
]
```

### 用户收到
```python
response.content[0].text
# "Based on the search results, LiteLLM is a unified interface..."
```

---

## 测试

**E2E 测试**：
- `test_websearch_interception_e2e.py`——针对 Bedrock 的非流式真实 API 调用
- `test_websearch_interception_streaming_e2e.py`——针对 Bedrock 的流式真实 API 调用

**单元测试**：`test_websearch_interception.py`
针对工具检测、提供商过滤、边界情况的模拟测试。
