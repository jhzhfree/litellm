# Classification

## Ask, don't match

下游 crate 通过向较低层错误提问来获取信息，而不是对其嵌套变体进行匹配。`litellm_http::Error` 回答以下问题

| 谓词 | 调用方决定 |
|---|---|
| `dispatched()` | 在其他位置重试是否可能重复产生计费调用 |
| `is_request()` | 调用方的输入有问题，因此返回 400 且不重新路由 |
| `is_response()` | 提供商返回了无法使用的内容 |
| `upstream_response()` | 要透传的提供商自身状态和响应体 |
| `status()` | 要报告的 HTTP 状态 |
| `is_connect()` | 连接从未建立，供宿主自身进行连接错误映射 |
| `tls_source()` | 配置错误中应归咎于哪个 TLS 设置 |
| `is_computed_header()` | 调用方转发了由签名器拥有的请求头，`litellm_inference::Error` 会将其转换为拒绝 |

更高层类型会添加其调用方所关心的问题。`litellm_inference::Error` 和 OCR 错误回答 `is_missing_credential()`，`litellm_llms::Error` 和 `litellm_inference::Error` 回答 `declined()`，边界层会优先提出这些问题，而不是深入 `Auth` 或 `Declined`，参见 [boundaries](../../litellm-rust/.agents/skills/rust-error/references/boundaries.md)

```rust
// reaches through two crates' variants and breaks when either changes
Self::Route(InferenceError::Auth(litellm_auth::Error::MissingApiKey { .. })) => StatusCode::UNAUTHORIZED,

// asks the question it cares about
Self::Route(error) if error.is_missing_credential() => StatusCode::UNAUTHORIZED,
```

谓词必须是无 `_` 分支的穷尽 `match`，绝不使用 `matches!`，这样新增变体在有意回答每个问题之前无法编译

```rust
pub fn is_request(&self) -> bool {
    match &*self.0 {
        Repr::Request(_) | Repr::BlockedUrl | Repr::DownloadTooLarge => true,
        Repr::Connect(_) | Repr::Network(_) | Repr::Timeout(_) | Repr::Status { .. } => false,
        // ... every other variant, listed by name
    }
}
```

当真实调用方需要新的区分时再添加谓词，并使用调用方的措辞按照其所需事实命名，而不是按变体拼写命名。更高层类型的谓词会调用嵌套错误，例如 `Self::Http(error) => error.is_request()` 和 `Self::Auth(error) => error.is_missing_credential()`

拥有变体的类型可以向下匹配一层公共枚举，例如网关匹配自身的 `Unsupported`，或 OCR 桥匹配 `FileRead`。应避免向下匹配第二层（即变体中的变体），网关过去曾对 `MissingApiKey` 和旧的 `Unsupported` 路由变体这样做

## Facts, not policy

谓词只报告发生了什么。是否重试、重新路由或回退，取决于错误无法知晓的因素，例如请求是否幂等、请求体能否重放、截止时间以及尝试预算。该决策由调用方做出。`dispatched()` 是为路由器的重新路由决策而存在的，因此即使在调用方接入之前，每个传输失败也必须回答该问题

超时是主要陷阱。超时的请求可能已经到达提供商并产生计费，因此 `Timeout` 回答 `dispatched() == true`，不能像连接失败那样安全重试。只有在可证明任何字节到达提供商之前发生的失败才回答 `false`：建立连接、构建或签名请求，以及媒体下载（在调用提供商之前获取调用方文档）

```rust
pub fn dispatched(&self) -> bool {
    match &*self.0 {
        Repr::Network(_) | Repr::Timeout(_) | Repr::Status { .. } => true,
        Repr::Connect(_) | Repr::RequestBody(_) | Repr::Download(_) | Repr::BlockedUrl => false,
        // ... every other variant, listed by name
    }
}
```

当传输层无法判断请求是否到达提供商时，必须回答 `true`。错误地回答 `false` 可能导致重复的计费调用，错误地回答 `true` 只会造成一次重新路由

每个问题只保留一个谓词。`status()` 当前混合了提供商状态、媒体下载状态和为超时合成的 408，因此想知道“提供商是否响应”的调用方必须改用 `upstream_response()`。不要为现有谓词添加更多含义，应新增谓词

## Equality

`Arc<Repr>` 错误使用 `Arc::ptr_eq` 比较，因此克隆等于原对象，而两个分别构建的错误永远不会相等。这样做只是为了让 `litellm_inference::Error` 这类包装枚举能够保留 `PartialEq` derive。不要出于其他原因为新类型提供指针相等性，也不要在测试中依赖它。请改为断言谓词，参见 [testing](../../litellm-rust/.agents/skills/rust-error/references/testing.md)
