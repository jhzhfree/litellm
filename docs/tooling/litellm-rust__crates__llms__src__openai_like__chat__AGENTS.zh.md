# 规则

- 所有 OpenAI 兼容宿主的共享配置。格式规范位于 `llms-types/src/formats/chat_completions/AGENTS.md`
- 保留 Python 的两处偏差：`max_completion_tokens` 变为 `max_tokens`，null 词元用量计数变为 0
- 在调用前拒绝工具请求，因为工具调用的响应尚未规范化
