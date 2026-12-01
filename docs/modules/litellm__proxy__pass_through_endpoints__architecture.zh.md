# 透传端点架构

## 为什么透传端点也要转换请求

即使是"透传"端点也必须执行必要的转换。请求的**正文**原样透传，但：

```mermaid
sequenceDiagram
    participant Client
    participant Proxy as LiteLLM Proxy
    participant Provider as LLM Provider

    Client->>Proxy: POST /vertex_ai/v1/projects/.../generateContent
    Note over Client,Proxy: Headers: Authorization: Bearer sk-litellm-key
    Note over Client,Proxy: Body: { "contents": [...] }

    rect rgb(240, 240, 240)
        Note over Proxy: 1. URL Construction
        Note over Proxy: Build regional/provider-specific URL
    end

    rect rgb(240, 240, 240)
        Note over Proxy: 2. Auth Header Replacement
        Note over Proxy: LiteLLM key → provider credentials
    end

    rect rgb(240, 240, 240)
        Note over Proxy: 3. Extra Operations
        Note over Proxy: • x-pass-* headers (strip prefix, forward)
        Note over Proxy: • x-litellm-tags → metadata
        Note over Proxy: • Guardrails (opt-in)
        Note over Proxy: • Multipart form reconstruction
    end

    Proxy->>Provider: POST https://us-central1-aiplatform.googleapis.com/...
    Note over Proxy,Provider: Headers: Authorization: Bearer ya29.google-oauth...
    Note over Proxy,Provider: Body: { "contents": [...] } ← UNCHANGED

    Provider-->>Proxy: Response (streaming or non-streaming)

    rect rgb(240, 240, 240)
        Note over Proxy: 4. Response Handling (async)
        Note over Proxy: • Collect streaming chunks for logging
        Note over Proxy: • Cost injection (if enabled)
        Note over Proxy: • Parse response → calculate cost → log
    end

    Proxy-->>Client: Response (unchanged)
```

## 必要的转换

- **URL 构造** —— 构建正确的提供商 URL（例如 Vertex AI、Bedrock 的区域端点）
- **认证请求头替换** —— 将 LiteLLM 虚拟密钥换成实际的提供商凭据

## 额外操作

| 操作 | 描述 |
|------|------|
| `x-pass-*` 请求头 | 去除前缀后转发（例如 `x-pass-anthropic-beta` → `anthropic-beta`） |
| `x-litellm-tags` 请求头 | 提取标签并添加到请求元数据中以用于日志 |
| 流式分块收集 | 异步收集分块，在流结束后记录日志 |
| 多部分表单处理 | 为文件上传重建 multipart/form-data 请求 |
| 护栏（可选启用） | 显式配置时运行内容过滤 |
| 成本注入 | 当 `include_cost_in_streaming_usage` 启用时，将成本注入流式分块 |

## 不会改变的内容

- 请求正文
- 响应正文
- 特定于提供商的参数
