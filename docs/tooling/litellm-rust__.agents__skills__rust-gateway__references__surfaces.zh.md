# 信封（Envelope）跟随 API 接口

每个接口都镜像 Python 代理在该处返回的内容，因此其结构有意有所不同

| 接口 | 信封 | 位置 |
|---|---|---|
| `/v1/messages` | Anthropic，`{"type": "error", "error": {"type", "message"}, "request_id"}` | `crates/gateway-inference/src/error.rs` 中的 `Error::body()` 和 `sse_frame()` |
| OpenAI 结构的路由 | `{"error": {"message", "type", "param", "code"}}` | 同一文件中的 `Error::openai_response()` |
| `/v1/responses` 流 | Responses 的 `error` 事件，`{"type": "error", "code", "message", "param"}` | 同一文件中的 `Error::responses_sse_frame()` |
| MCP | `{"detail": message}` | `crates/gateway-mcp/src/error.rs` |
| UI | `{"error": {"message"}}`，429 时还带 `Retry-After` | `crates/gateway-ui/src/error.rs` |
| 认证拒绝 | 纯文本，仅包含顶层消息 | `crates/gateway-auth/src/error.rs` |

每个接口都从其所属 crate 的 `Error` 上的一个 `status()` 获取状态码，并用 `litellm_error::Report` 渲染任何非提供商应答的消息。在 `gateway-inference` 中，错误的 `type` 字符串由 `error_type()` 根据状态码派生，因此新的失败不会自行命名其类型。Anthropic 信封会原样传递已经符合其结构的提供商响应体，并从其他任何响应体中提取消息；而 OpenAI 信封始终进行包装，与 Python 代理一样。在构建错误时，提供商响应体由 `litellm_http::Error::upstream` 限制大小

有两个接口有意只展示错误链的一部分，并且各自都有一个测试固定这一行为。认证拒绝面向尚未认证的调用者，因此它绝不会暴露密钥管理器（secret manager）或密钥存储（key store）所说的内容。MCP 上游或授权失败只展示其自身这一层，因为 rmcp 会将传输错误（含 URL）渲染进它自己的 `Display`，而授权器的原因与认证拒绝所隐藏的后端细节相同。出于同样的原因，推理接口对认证拒绝也只展示顶层

当提供商没有设置请求 id 时，`/v1/messages` 会将其添加到信封中，这就是为什么其处理器将响应体作为 `Result<JsonObject, Error>` 接收并自行渲染拒绝，参见 [requests](../../litellm-rust/.agents/skills/rust-gateway/references/requests.md)

新增接口时，在其他渲染器旁边为其配备自己的渲染器，并按其产生的结构命名；其状态码仍然来自 `Error::status()`。选择状态码是 [`rust-error`](../../litellm-rust/.agents/skills/rust-error/references/gateway.md) 技能关注的事项，而不是接口本身关注的
