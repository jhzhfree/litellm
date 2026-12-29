# 规则

- Chat Completions 源自 OpenAI，是被克隆最广泛的 LLM API。此处的类型描述的是该格式，而不是 OpenAI 对它的部署实现
- OpenAI 和兼容 OpenAI 的主机原生支持该格式，由 `llms/src/openai_like/chat/` 提供服务
- 其他提供商在 `llms/src/<provider>/chat/` 中从自己的 API（Anthropic Messages、Bedrock Converse）转换到该格式
- 兼容主机通常会
  - 只接受部分参数，这会在 `supported_openai_param_mappings` 中按提供商记录，而不是通过裁剪类型来体现
  - 添加顶层请求或响应字段，这些字段通过现有的额外字段 map 保留，而不是新增类型化字段
  - 返回略有差异的用量或结束原因，在提供商转换中予以规范化
- `ChatCompletionsResponse` 是 AI-SecurityGw 对主机的响应契约，是类型化投影，而不是完整的上游 schema

# 参考资料

- https://developers.openai.com/api/reference/resources/chat
- https://github.com/openai/openai-python/blob/main/src/openai/types/chat/chat_completion_content_part_param.py
