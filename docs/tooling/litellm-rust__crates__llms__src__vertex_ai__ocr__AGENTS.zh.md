# 规则

- `transformation.rs` 通过 `rawPredict` 将 Mistral OCR 请求发送到 Vertex 的 Mistral publisher
- `deepseek_transformation.rs` 将 DeepSeek-OCR 作为 Chat Completions 调用发送到 Vertex 的 OpenAPI 端点，并将转录内容解析为 OCR 页面。请求默认使用贪心解码并带有轻微的重复惩罚

# 参考

- https://cloud.google.com/vertex-ai/generative-ai/docs/partner-models/mistral
- https://cloud.google.com/vertex-ai/generative-ai/docs/maas/deepseek
