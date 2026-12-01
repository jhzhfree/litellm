# 规则

- Chat Completions 被转换为 Anthropic Messages。两种格式规范都位于 `llms-types/src/formats/`
- `top_k` 不会转发，因为 Python 会在 `transform_request` 中按模型对它做门控
