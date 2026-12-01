OpenAI `/v1/realtime` 端点的抽象 / 路由逻辑。

支持的端点：
- WebSocket：`/v1/realtime`（使用 `intent=transcription` 表示仅转录会话）
- HTTP：`/v1/realtime/client_secrets`、`/v1/realtime/transcription_sessions`

支持的提供商：OpenAI、Azure OpenAI、Bedrock、Vertex AI、xAI、Gemini、Meta、Soniox。

面向用户的文档和使用示例，请参阅 litellm-docs 仓库。
