# 规则

- Messages 源自 Anthropic，并由许多宿主提供服务。此处的类型描述该格式，与任何宿主无关
- Anthropic、Bedrock InvokeModel、Vertex AI `rawPredict`、Azure AI Foundry、DeepSeek 和 MiniMax 都使用该格式，各自在 `llms/src/<provider>/messages/` 中适配
- 宿主通过以下方式扩展它
  - 自己的内容块或媒体来源，一旦有消费者需要，就在 `providers/<provider>/` 中为其定义类型（MiniMax 的图像、视频和对话中途的 system 块）
  - 由 `anthropic-beta` 请求头控制的 beta 功能，其可接受的值因宿主而异（`providers/anthropic/beta.rs`）
- 宿主通过以下方式产生偏离
  - 将 `model` 或 API 版本移出 body 或移入 URL（Bedrock、Vertex）
  - 采用不同的流分帧方式（Bedrock 上使用 AWS event stream 而非 SSE）
  - 拒绝某些字段或判别式（DeepSeek 拒绝 `type: custom` 工具和计费 system 块）
  - 在提供商适配器中处理这些情况，绝不要在这里放宽或派生类型
- 请求和响应 body、消息、内容块、工具、用量和流事件负载都位于此处
  - 网络搜索结果、加密内容字段和思考配置是这里的数据
  - 结果扁平化、剥离加密内容、选择思考预算以及要求 beta 是 `llms` 中的提供商策略
- `MessagesTransformContext` 和其他适配器输入位于 `llms/src/base_llm/messages/`。调用信封位于 `inference-messages`
- 仅限 beta 的块和工具（MCP、压缩、工具变更、advisor、回退、浏览器状态、工具集）遵循 beta 参考文档

# 参考

- https://platform.claude.com/docs/en/api/http/messages/create
- https://platform.claude.com/docs/en/api/messages/create.md
- https://platform.claude.com/docs/en/api/beta/messages/create.md
- https://platform.claude.com/docs/en/build-with-claude/streaming.md
- https://platform.claude.com/docs/en/build-with-claude/context-editing
