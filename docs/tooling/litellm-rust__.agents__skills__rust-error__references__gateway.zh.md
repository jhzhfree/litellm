# 网关响应

网关是 Rust 错误变成 HTTP 响应的地方。本页讲述错误到达那里所经过的路径，以及对其进行分类的唯一位置。网关各 crate 自身的约定，例如每个 API 接口使用哪种信封、存在哪些提取器（extractor）以及路由器如何组合，属于 [`rust-gateway`](../../litellm-rust/.agents/skills/rust-gateway/SKILL.md) 技能

## 流程

```text
reqwest / provider failure
  -> litellm_http::Error                 From<reqwest::Error>, strips the URL, classifies once
  -> litellm_inference::Error::Http(_)   From, one transparent variant, predicates delegate
  -> gateway_inference::Error::Route(_)  From, one variant per nested crate
  -> handler returns Result<_, Error>    every `?` ends here
  -> IntoResponse                        status() picks the code, a renderer builds the body
```

每一跳都是一个 `From`，将下层错误嵌套在一个变体中，参见 [conversions](../../litellm-rust/.agents/skills/rust-error/references/conversions.md)。任何一跳都不会重新推导下层 crate 已经决定的内容，且在提供商与 `IntoResponse` 之间没有任何东西为客户端格式化错误。正是这一点使"每个服务于路由器的网关 crate 都有一个带 `IntoResponse` 的 `Error`"得以成立：处理器可以对任何深度的任何失败使用 `?`，而响应会正确产出

## 只分类一次

`status()` 是纯函数，每个错误只运行一次。网关自己声明的变体，例如错误的请求体、未知模型或过大的请求体，会在其自身枚举的顶部匹配。嵌套的路由错误交给 `route_status`，OCR 错误交给 `ocr_status`，它们使用 [boundaries](../../litellm-rust/.agents/skills/rust-error/references/boundaries.md) 列出的谓词

| 判定 | 状态码 |
|---|---|
| `declined()` | 501，对于路由错误而言，网关已匹配并解析了请求，但核心无法服务它，没有任何内容到达提供商 |
| `upstream_response()` | 提供商自身的状态码，若不是有效代码则为 502 |
| `is_missing_credential()` | 401 |
| `is_request()` | 400，对于路由错误而言 |
| `http_status_code()` | 传输层的状态码，对于 OCR 错误而言，例如超时为 408 |
| 其他情况 | 500 |

不要从网关中深入访问嵌套枚举的变体。当新的嵌套失败需要不同的状态码时，在嵌套错误上添加谓词，参见 [classification](../../litellm-rust/.agents/skills/rust-error/references/classification.md)

## 按接口和帧格式渲染

渲染与分类是分开的。接口选择信封，时机选择帧格式：在响应头发出之前是 JSON 响应体，之后是 `event: error` 的 SSE 帧。同一接口的两种帧格式对同一错误渲染出相同的状态码和 `Report` 消息，因此同一错误的流式失败和 JSON 失败除帧格式外完全一致

| 接口 | JSON | SSE |
|---|---|---|
| Anthropic，`/v1/messages` | `body(request_id)` | `sse_frame()` |
| OpenAI、chat、responses 及其他 | `openai_response()` | `responses_sse_frame()`，即 Responses API 的 `error` 事件 |

任何非提供商应答的消息都是该错误的 `litellm_error::Report`，并且在 OpenAI 和 Anthropic 的 JSON 信封中，错误 `type` 字符串由 `error_type()` 根据状态码派生，因此新的失败永远不会自行命名其类型。Responses 的 `error` 事件具有固定类型 `error`，并以状态码作为其 `code`。Anthropic 信封会原样传递已经符合其结构的提供商响应体，并从其他任何响应体中提取消息。OpenAI 信封始终进行包装，因为 Python 代理在那里返回的就是这样

## 所有入口使用同一个 Error

请求可能在处理器运行之前、处理器之中或响应头发出之后失败。这三种情况都以同一个 `Error` 结束，因此得到相同的分类和信封

- 提取器设置 `type Rejection = Error`，因此错误的请求体使用接口的信封，而不是 axum 的纯文本
- 网关知道但不服务的路径会由某个处理器返回 `Error::Unsupported(path)`，因此客户端在接口的信封中得到 501，而不是裸的 404
- 在响应头发出之后失败的流，会将该接口对 `Error::from(error)` 的 SSE 帧交给 `litellm_host_http::Sse::new`。`litellm_host_http::Error<E>` 将 `Call(E)`（路由自身的错误）与 `Protocol`（宿主缺陷）区分开，`From` 将后者映射为 `Internal`

每一行背后的 axum 钩子位于 [`rust-gateway`](../../litellm-rust/.agents/skills/rust-gateway/SKILL.md)

## 测试

`status()` 和 `body()` 是纯函数，因此单元测试以生产环境构建错误的方式构建错误后调用它们，每个故障一个 `#[case]`，正如 `crates/gateway-inference/src/error.rs` 中的 `status_follows_who_is_at_fault`、`an_anthropic_provider_body_passes_through` 和 `other_failures_get_the_anthropic_envelope_with_their_message` 所做的那样。断言状态码和接口承诺的字段，而不是整个响应体，除非原样传递响应体本身就是契约。驱动整个路由器属于网关 crate 自己的测试，参见 [`rust-gateway`](../../litellm-rust/.agents/skills/rust-gateway/references/testing.md)
