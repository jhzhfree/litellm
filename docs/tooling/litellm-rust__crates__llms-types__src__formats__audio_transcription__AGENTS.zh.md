# 规则

- 转录契约遵循 OpenAI 的 `audio/transcriptions` 形状，这是 AI-SecurityGw 对所有转录提供商的输入和输出规范化形式
- 没有该端点的提供商会在 `llms/src/<provider>/audio_transcription/` 中进行转换（Bedrock 会构造 Converse 请求）
- 参数支持因提供商而异，并在提供商配置中过滤，而不是通过裁剪类型来体现

# 参考资料

- https://developers.openai.com/api/reference/resources/audio/subresources/transcriptions
