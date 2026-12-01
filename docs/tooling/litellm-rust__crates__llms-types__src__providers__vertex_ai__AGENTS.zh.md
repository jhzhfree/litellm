# 规则

- Vertex AI 的 Messages 和 OCR 适配器共用以下内容：全局主机、全局和默认区域、`rawPredict` 方法，以及 Vertex 期望在请求体中使用的 Anthropic API 版本
- 区域校验和主机选择位于 `llms/src/vertex_ai/common_utils.rs`

# 参考资料

- https://cloud.google.com/vertex-ai/docs/general/locations
