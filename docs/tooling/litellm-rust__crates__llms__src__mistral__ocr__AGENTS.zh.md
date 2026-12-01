# 规则

- Mistral 是共享 OCR 形态的来源，见 `llms-types/src/formats/ocr/AGENTS.md` 中的说明。此适配器只添加认证和 URL 处理
- Azure AI 和 Vertex AI 复用 `MistralOcrRequest` 来承载其托管的 Mistral OCR

# 参考

- https://docs.mistral.ai/capabilities/document_ai/basic_ocr
