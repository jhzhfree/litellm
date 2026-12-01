# rules

- `transformation.rs` 将 Mistral OCR 请求发送到 Azure AI 的 `/providers/mistral/azure/ocr` 路径
- `cohere_parse_transformation.rs` 将 `cohere/ocr` 复用于 Azure AI 的 `/providers/cohere/v2/parse` 路径
- `document_intelligence/` 将 Azure Document Intelligence 的异步 analyze 操作转换为共享的 OCR 格式

# references

- https://learn.microsoft.com/en-us/rest/api/aiservices/document-models/analyze-document
