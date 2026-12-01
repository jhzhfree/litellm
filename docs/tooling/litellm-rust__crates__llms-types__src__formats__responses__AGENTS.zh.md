# 规则

- Responses 起源于 OpenAI，现在由其他宿主和网关提供。这里的类型描述的是格式，而非 OpenAI 对其的实现
- 通过 HTTP 和 WebSocket 模式提供服务。`streaming.rs` 中的 `ResponsesStreamEvent` 和 `ResponsesEventType` 是两者的线上事件
- `ResponsesWsTransformResult` 包装提供商转换的输出，因此它位于 `llms/src/base_llm/responses/`
- 只接受部分格式或添加输出项类型的宿主，在 `llms/src/<provider>/responses/` 中处理。让未知的输出项继续透传，而不是拒绝它们
- Responses-to-Chat 模拟和特定于模型的参数重写是转换，不是格式规则

# 参考

- https://developers.openai.com/api/reference/resources/responses
- https://developers.openai.com/api/reference/resources/responses/streaming-events
- https://github.com/openai/openai-python/blob/main/src/openai/types/responses/response.py
- https://github.com/openai/openai-python/blob/main/src/openai/types/responses/response_output_item.py
- https://github.com/openai/openai-python/blob/main/src/openai/types/responses/mcp_tool_call_error.py
