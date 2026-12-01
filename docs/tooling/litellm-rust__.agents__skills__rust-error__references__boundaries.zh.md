# 边界

边界是错误变成另一个程序要读取的内容的地方：HTTP 响应、Python 异常、存储或记录的消息。每个边界对它接收到的每种错误类型都有一个映射函数，这些函数之外没有任何东西会为他人格式化错误

| 边界 | 映射 | 参考 |
|---|---|---|
| Inference HTTP response | `Error::status()` 及其在 `crates/gateway-inference/src/error.rs` 中的渲染器 | [gateway](../../litellm-rust/.agents/skills/rust-error/references/gateway.md) |
| Other gateway surfaces | 每个 `crates/gateway-*` crate 的 `Error` 的 `IntoResponse` | [gateway](../../litellm-rust/.agents/skills/rust-error/references/gateway.md) |
| Python bridge, inference and OCR routes | `crates/python-bridge/src/errors.rs` 和 `crates/python-bridge/src/routes/ocr/errors.rs` 中的 `route_failure` | [pyo3](../../litellm-rust/.agents/skills/rust-error/references/pyo3.md) |
| Python bridge, everything else | 每个 crate 错误一个 `From<Error> for PyErr` 或映射函数，全部在 `crates/python-bridge` 中 | [pyo3](../../litellm-rust/.agents/skills/rust-error/references/pyo3.md) |
| Python host runtime | `crates/host-python/src/error.rs` 中的 `From<Error> for PyErr` | [pyo3](../../litellm-rust/.agents/skills/rust-error/references/pyo3.md) |

## 询问嵌套错误

推断网关和 Python 桥的路由映射都会接收嵌套的路由错误，并按相同顺序用相同的谓词做决定，因此一个新的失败只要谓词回答正确，就会在两侧正确落地

| 谓词 | Gateway | Bridge |
|---|---|---|
| `declined()` | 501 | `RustBridgeDeclined`，不带路由的公开映射 |
| `upstream_response()` | 提供商的状态和 body | `RustUpstreamError` |
| `is_missing_credential()` | 401 | 没有自己的类别，因为 `is_request()` 回答 false，所以是 `RuntimeError` |
| `is_request()` | 400 | `ValueError` |
| 以上都不是 | 500 | `RuntimeError` |

如果您发现自己在边界处为您的变体添加一个分支，请先检查是否缺少某个谓词

这两个边界并不完全相同。网关有自己的变体用于处理 body 解析、未知模型和支持路径，OCR 桥有 Python 一致性分支，例如针对缺失文件的 `FileNotFoundError`。这些分支匹配边界自身的变体或某个公开枚举的顶层，绝不是嵌套错误的变体。缺失的 API 密钥在网关是 401，在两个桥都是 `RuntimeError`，由测试固定为 Python 自身路径的行为

## 拒绝（Declines）

在任何内容到达提供商之前发生的失败是拒绝（decline），路由错误上的 `declined()` 指出其原因。它意味着另一个宿主可以按收到时的原样处理同一请求，因此每个边界都将其原样交给宿主：网关回答 501，Python 桥抛出 `RustBridgeDeclined`，绝不是公开异常或 `ValueError`。各宿主侧的内容见 [gateway](../../litellm-rust/.agents/skills/rust-error/references/gateway.md) 和 [pyo3](../../litellm-rust/.agents/skills/rust-error/references/pyo3.md)

发送之后的任何内容都是终态，绝不是拒绝。对于响应故障和调用后钩子失败，`declined()` 回答 `None`，即使被包装的错误是一个拒绝；并且每个转换提供商答复的路由都用 `Error::after_send` 折叠其错误，该函数保留提供商答复和响应故障的原样，并将其他任何内容嵌套为无效响应的 source，因此拒绝绝不可能描述一个已被计费的调用。请询问 `declined()`，不要匹配其背后的变体，因为发送后的分界就位于该谓词中

## 到达客户端的内容

边界用 `litellm_error::Report` 渲染任何非提供商答复的内容，因此读者能看到链的每一层各一次。这就是为什么消息是为读者编写的，每一层都将其原因留给 `source()`，并且 reqwest URL 在进入时被剥离。不得显示链的边界（例如桥的 TLS 设置错误，它指出设置但不指出文件）会渲染自己的固定文本，并在其测试中说明

对于网关和 Python 错误映射，提供商 body 原样传递。`litellm_http::Error::upstream(status, body)` 保留完整 body，但其 `Display`、`Debug` 和 `Report` 诊断只显示前 256 个字符并标记截断。不要记录原始 body 或 `RustUpstreamError` 的参数。OCR 的 `Provider` 错误也为 Python 的 `get_error_class` 保留整个 body，受连接响应大小限制约束

绝不要把错误的 `Debug` 格式化到响应或 Python 异常中。source 可能持有秘密的类型会派生 `veil::Redact`，因此其 `Debug` 可安全记录

## 日志

带上上下文传播，让终端处理器拥有一次针对失败调用的日志或跟踪事件。不要在每个 `?` 处都记录，也不要记录您同时返回的错误。诊断跟踪排除原始错误字符串和 body，见 [`rust-tracing`](../../litellm-rust/.agents/skills/rust-tracing/SKILL.md)
