# 测试

在拥有端点的 crate 中测试 HTTP 契约：状态码、转发的 header、错误信封和流式行为。推理和提供商行为在 `inference-<fmt>` 和 `llms` crate 中测试，挂载和服务器生命周期在 `crates/gateway` 中测试

`crates/gateway-inference/tests/support/mod.rs` 通过 `app()` 及其变体构建一个注入了部署、连接池和设置的 `Router`，`post()` 则用 `tower::ServiceExt::oneshot` 驱动它。`json()` 读回响应体。在测试中请使用这些工具，而不要手工构建 router 或客户端

断言状态码和该接口承诺的字段，而不是整个响应体。固定整个信封的测试会因任何无关字段而失败，而检查 `status`、`error.type` 和 `request_id` 是否存在的测试能够抓住真正重要的回归

错误类型的 `status()` 和 `body()` 是纯函数，因此分类用例属于错误模块的单元测试，参见 [`rust-error`](../../litellm-rust/.agents/skills/rust-error/references/gateway.md) 技能。Router 测试覆盖只有完整路径才能显现的内容，例如提取器拒绝以正确的信封到达，或响应头发出后出现 SSE 错误帧
