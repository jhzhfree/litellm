# rules

- 负责 Anthropic 提供商策略：凭据、OAuth 处理、端点解析、beta 要求、模型能力和转换
- 路径、请求头名称和默认请求头来自 `litellm_llms_types::providers::anthropic`
- 在此处选择身份验证方式和必需请求头。共享基础设施负责应用它们
- `ReplayedWebSearchResult` 和 `ReplayedWebSearchContent` 是用于重放扁平化的私有局部模型。只要它们仅服务于该转换，就保持私有

# references

- https://platform.claude.com/docs/en/api/overview.md
- https://platform.claude.com/docs/en/api/errors.md
