# 规则

- 格式规范位于 `llms-types/src/formats/messages/AGENTS.md`
- 载荷塑形、元数据过滤、工具 ID 重写、web search 重放、thinking 转换和 beta 选择位于此处或 Anthropic 公共辅助函数中
- Bedrock、Vertex、Azure 和 DeepSeek 为其 Claude 兼容宿主复用这些辅助函数。请让辅助函数不受这些宿主差异的影响
