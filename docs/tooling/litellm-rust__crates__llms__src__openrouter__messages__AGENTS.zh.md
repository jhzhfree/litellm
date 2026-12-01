# 规则

- 将原生 Messages 载荷发送到 `/api/v1/messages`，并中继 Anthropic SSE
- 使用 bearer token 认证，绝不要把 `x-api-key` 当作 OpenRouter 凭据
- 保留缓存 TTL、路由字段、元数据和提供商用量扩展
- 使用 Anthropic 辅助函数剥离第一方计费系统块

# 参考

- https://openrouter.ai/docs/api/api-reference/anthropic-messages/create-messages
