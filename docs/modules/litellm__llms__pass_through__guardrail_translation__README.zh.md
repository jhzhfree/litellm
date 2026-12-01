# 透传端点的护栏转换

## 为什么放在这里

本模块位于 `litellm/llms/` 下（而非与主透传代码放在一起），原因是：

1. **自动发现**：`litellm/llms/__init__.py` 中的 `load_guardrail_translation_mappings()` 函数会扫描 `litellm/llms/` 下的 `guardrail_translation/` 目录
2. **一致性**：所有其他护栏转换处理器都遵循这种模式（例如 `openai/chat/guardrail_translation/`、`anthropic/chat/guardrail_translation/`）

## 主透传实现

主透传端点实现位于：

```
litellm/proxy/pass_through_endpoints/
├── pass_through_endpoints.py      # Core passthrough routing logic
├── passthrough_guardrails.py      # Guardrail collection and field targeting
├── jsonpath_extractor.py          # JSONPath field extraction utility
└── ...
```

## 该处理器的作用

`PassThroughEndpointHandler` 通过以下方式让护栏能够在透传端点请求上运行：

1. **字段定向**：使用 `request_fields` / `response_fields` 中配置的 JSONPath 表达式，从请求/响应中提取特定字段
2. **完整载荷回退**：如果未配置字段定向，则处理整个载荷
3. **配置访问**：使用 `get_passthrough_guardrails_config()` / `set_passthrough_guardrails_config()` 辅助函数访问存储在请求元数据中的透传护栏配置

## 配置示例

```yaml
passthrough_endpoints:
  - path: "/v1/rerank"
    target: "https://api.cohere.com/v1/rerank"
    guardrails:
      bedrock-pre-guard:
        request_fields: ["query", "documents[*].text"]
        response_fields: ["results[*].text"]
```
