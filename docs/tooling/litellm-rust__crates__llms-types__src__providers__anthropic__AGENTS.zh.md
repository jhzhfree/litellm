# 规则

- 由 Anthropic 的 Messages、chat、计数词元和批处理适配器共享：API base、端点路径、请求头名称、API 版本和默认请求头
- `beta.rs` 存放 `AnthropicBeta`、`BetaSet` 和 `BetaProvider`、`anthropic-beta` 的取值、它们的线上拼写形式，以及哪些宿主接受每一个值
- 选择某个请求需要哪些 beta 属于 `llms/src/anthropic/` 中的策略

# 参考

- https://platform.claude.com/docs/en/api/beta-headers.md
