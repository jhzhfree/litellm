# 规则

- 通过 Converse 实现 Chat Completions。Converse 线格式文档位于 `llms-types/src/providers/bedrock/AGENTS.md`
- `topK` 不会转发，因为其放置位置取决于 Python 的模型目录，而此 crate 无法看到该目录
- `invoke_handler.rs` 为 Claude 解码 InvokeModel 事件流，复用 `anthropic/chat` 的响应处理
