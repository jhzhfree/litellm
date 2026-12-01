# 规则

- Vertex AI 上的 Claude：复用 `anthropic/messages` 的塑形，把模型移入 publisher URL，并使用 Google access token 认证
- Vertex 只从请求体的 `anthropic_version` 读取 API 版本；当 `anthropic-version` header 指定了不同版本时会返回 400，因此调用方的 header 永远不会传到 Vertex。请求体中携带 Vertex 接受的版本：`2023-06-01`、`2023-01-01`，或不带 header 时使用 `vertex-2023-10-16`；任何其他版本会在 `drop_params` 下被丢弃，没有它则被拒绝
- 应用 Vertex 的 beta 策略，并对不接受该参数的模型剥离 `output_config.effort`

# 参考

- https://cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude/use-claude
