# rules

- 批次契约遵循 OpenAI 的 Batch 对象，它是 AI-SecurityGw 对所有提供商归一化后的批次形状
- 拥有自身批次 API 的提供商在 `llms/src/<provider>/batches/` 中映射到该契约（Anthropic Message Batches）
- 提供商缺少的状态和计数会在提供商转换中推导或设定默认值，而不是在此处添加

# references

- https://developers.openai.com/api/reference/resources/batches
