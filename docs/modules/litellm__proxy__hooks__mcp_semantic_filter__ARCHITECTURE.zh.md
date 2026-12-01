# MCP Semantic Tool Filter Architecture

## Why Filter MCP Tools

当连接多个 MCP 服务器时，代理可能会暴露数百个工具。在每次请求中发送所有工具会浪费上下文窗口词元并增加成本。语义过滤器仅保留基于嵌入相似度排名靠前的 top-K 个最相关工具。

```mermaid
sequenceDiagram
    participant Client
    participant Hook as SemanticToolFilterHook
    participant Filter as SemanticMCPToolFilter
    participant Router as semantic-router
    participant LLM

    Client->>Hook: POST /chat/completions
    Note over Client,Hook: tools: [100+ MCP tools]
    Note over Client,Hook: messages: [{"role": "user", "content": "Get my Jira issues"}]

    rect rgb(240, 240, 240)
        Note over Hook: 1. Extract User Query
        Hook->>Filter: filter_tools("Get my Jira issues", tools)
    end

    rect rgb(240, 240, 240)
        Note over Filter: 2. Convert Tools → Routes
        Note over Filter: Tool name + description → Route
    end

    rect rgb(240, 240, 240)
        Note over Filter: 3. Semantic Matching
        Filter->>Router: router(query)
        Router->>Router: Embeddings + similarity
        Router-->>Filter: [top 10 matches]
    end

    rect rgb(240, 240, 240)
        Note over Filter: 4. Return Filtered Tools
        Filter-->>Hook: [10 relevant tools]
    end

    Hook->>LLM: POST /chat/completions
    Note over Hook,LLM: tools: [10 Jira-related tools] ← FILTERED
    Note over Hook,LLM: messages: [...] ← UNCHANGED

    LLM-->>Client: Response (unchanged)
```

## Filter Operations

该 hook 会在请求到达 LLM 之前进行拦截：

| 操作 | 说明 |
|-----------|-------------|
| **提取查询** | 从 `messages[-1]` 获取用户消息 |
| **转换为 Route** | 将 MCP 工具转换为 semantic-router Route |
| **语义匹配** | 使用 `semantic-router` 查找 top-K 个相似工具 |
| **过滤工具** | 将请求中的 `tools` 替换为过滤后的子集 |

## Trigger Conditions

过滤器仅在以下条件下运行：
- 调用类型为 `completion` 或 `acompletion`
- 请求包含 `tools` 字段
- 请求包含 `messages` 字段
- 配置中启用了过滤器

## What Does NOT Change

- 请求消息
- 响应体
- 非工具参数

## Integration with semantic-router

复用现有 LiteLLM 基础设施：
- `semantic-router` - 已是可选依赖项
- `LiteLLMRouterEncoder` - 封装 `Router.aembedding()` 以生成嵌入
- `SemanticRouter` - 负责相似度计算和 top-K 选择

## Configuration

```yaml
litellm_settings:
  mcp_semantic_tool_filter:
    enabled: true
    embedding_model: "openai/text-embedding-3-small"
    top_k: 10
    similarity_threshold: 0.3
```

## Error Handling

过滤器会优雅降级：
- 如果过滤失败 → 返回所有工具（不影响功能）
- 如果查询提取失败 → 跳过过滤
- 如果未找到匹配项 → 返回所有工具
