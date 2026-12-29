# 规则

- AI-SecurityGw 的 OCR 契约遵循 Mistral OCR 响应形态。它是每个 OCR 提供商返回的归一化输出，而不是 Mistral 类型
- Mistral，以及在 Azure AI 和 Vertex AI 上托管的 Mistral 模型，原生支持它
- Cohere、Reducto、AWS Textract、Azure Document Intelligence 和 Vertex 上的 DeepSeek OCR 会在 `llms/src/<provider>/ocr/` 中把各自的原生输出转换为该形态
- `OcrBoundingBox` 是提供商复制到归一化 `bbox` 中的角点坐标
- 归一化的 `tables` 和 `keyValuePairs` 保持开放，因为提供商传递的原生形态各不相同
- `BaseOcrConfig`、OCR 错误和行内文档辅助函数位于 `llms/src/base_llm/ocr/`

# 参考

- https://docs.mistral.ai/api/endpoint/ocr
