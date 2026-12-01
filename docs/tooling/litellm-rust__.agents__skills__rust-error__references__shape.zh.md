# 错误形态

## 每个 crate 一个顶层 Error

crate 的错误集中在 `src/error.rs` 中，并从 `lib.rs` 以 `Error` 重新导出。该 crate 任何公共函数的调用方都只会看到 `Result<_, crate::Error>`，因此一个 `?` 和一组谓词就能覆盖整个 crate

这有意偏离了“在每个可能失败单元旁边放置一个错误类型”的建议（[Sabrina Jewson, "Modular Errors"](https://sabrinajewson.org/blog/errors)）。我们的调用方不会根据哪个函数失败来分支，它们使用的是[分类](../../litellm-rust/.agents/skills/rust-error/references/classification.md)中的谓词，而边界按每个 crate 一个类型来映射。按函数拆分只会成倍增加这些谓词和映射，却不会给调用方带来任何它原本缺失的决策能力。该建议的另一半 —— 分层 —— 则保留：每个 crate 嵌套它下面的那一层，见[转换](../../litellm-rust/.agents/skills/rust-error/references/conversions.md)

这唯一的类型采用以下两种形式之一

| 形式 | 适用场景 | 示例 |
|---|---|---|
| 公共 enum | crate 外部的调用方会匹配变体，且每个变体持有我们自己的数据，或持有已经是 `Clone` 且可比较的其他 crate 的 `Error` | `litellm_inference::Error`、`litellm_auth::Error` |
| 私有 `Repr` 之上的不透明 struct | 变体持有第三方原因，或者变体必须能够自由变化而不破坏调用方 | `litellm_http::Error` |

两种形式仍然是同一个顶层 `Error`。不透明形式只是把 enum 移到 `Repr` 背后，在那里它是 `pub(crate)`

```rust
// public enum
#[derive(Clone, Debug, PartialEq, Eq, thiserror::Error)]
pub enum Error {
    #[error("missing required field: {0}")]
    MissingField(&'static str),
    #[error(transparent)]
    Http(litellm_http::Error),
}

// opaque struct
#[derive(Clone, Debug, thiserror::Error)]
#[error(transparent)]
pub struct Error(Arc<Repr>);

#[derive(Debug, thiserror::Error)]
pub(crate) enum Repr {
    #[error("could not reach the provider")]
    Connect(#[source] reqwest::Error),
    #[error("upstream request failed with status {status}: {body}")]
    Status { status: u16, body: String },
}
```

从公共 enum 开始。当某个变体需要非 `Clone` 的第三方原因，或者下游 crate 持续以重复分类的方式匹配变体时，再转为不透明形式。`reqwest::Error`、`std::io::Error` 和 `serde_json::Error` 都是以不透明方式构建的

在不透明形式中，其他 crate 无法命名变体，因此无法用它们自己的消息构造错误。公共构造函数只为其他 crate 确实会产生的错误而存在，接受类型化数据而绝不接受消息，例如 `Error::upstream(status, body)`、`Error::computed_header(name)`、`Error::unsignable_body()` 和 `Error::signature(cause)`

`Arc` 使克隆只是增加引用计数，因此 `Repr` 永远不需要是 `Clone`。当目标只是让 `Result` 变小时，`Box<Repr>` 就足够了。`Arc` 适用于调用方会克隆的情况

这里每个 crate 都是工作区内部使用的，因此不要给错误或变体标记 `#[non_exhaustive]`。它只会迫使工作区中的其他 crate 添加一个通配符分支，并关闭穷尽性检查 —— 正是这个检查让新增变体时必须走访每一个 `match`。当变体需要自由变化时，请使用不透明形式

## Error 旁边还可以放什么

以下这些不是第二个顶层错误，无需归并

- 叶子数据类型：其字段有类型，消息位于 `#[error(...)]` 中，例如 `litellm_http::request::HeaderError`。包装它的 crate 将其作为一个变体嵌套
- 供谓词使用的普通数据，例如 `litellm_http::TlsSource`
- 某个变体携带的私有 fault enum，例如 `Repr::InvalidPem` 中的 `PemFault`

## 变体代表失败模式

公共变体是调用方会以不同方式处理的事情：一个阶段、一个状态码、重试或不重试、请求本身的故障还是环境的故障，或者 Python 精确固定的一条消息。没有调用方会区分的失败共享同一个变体，只在数据上有所不同

```rust
// one variant per provider, so every new provider adds a variant and a match arm
#[error("Missing Azure API Base - set AZURE_API_BASE")]
MissingAzureApiBase,
#[error("Missing Vertex API Base - set VERTEXAI_API_BASE")]
MissingVertexApiBase,

// one failure mode, the provider and its guidance are data
#[error("Missing {provider} API Base - {guidance}")]
MissingApiBase { provider: &'static str, guidance: &'static str },
```

完全一致的 parity 消息并不能成为提供商专用变体的理由，只要调用方提供的数据能够产生相同的文本即可

在私有 `Repr` 内部，一个变体不占用 API，因此当每个变体携带不同消息时，每个不同原因一个变体是可以的。当多个变体只是一词之差且所有谓词答案都相同时，更倾向于用一个变体加一个无字段的 reason enum，这样谓词只需列出一个分支而不是四个，就像 `Repr::Handshake(HandshakeFault)` 那样

```rust
#[error("WebSocket handshake returned {0}")]
Handshake(HandshakeFault),

#[derive(Debug, thiserror::Error)]
pub(crate) enum HandshakeFault {
    #[error("a wrong Sec-WebSocket-Accept")]
    Accept,
    #[error("an invalid Upgrade header")]
    Upgrade,
    #[error("an invalid Connection header")]
    Connection,
    #[error("an invalid subprotocol")]
    Subprotocol,
}
```

## 何时拆分

只有当不同函数以互不相交的方式失败，且不同调用方会看到它们时，才拆分为单独的类型，这样就不会有调用方去匹配其函数永远不可能返回的变体。每个函数一个类型就做过头了

拆分出来的类型要按出错的原因命名，而不是按返回它的函数命名。`ConnectError` 比 `OpenSessionError` 更易读，单一失败模式用 unit struct 就可以

拆分出来的类型在更上层的调用方需要一个 `Result` 类型时，仍然会转换为该 crate 的 `Error`

`litellm-llms` 有一个记录在案的例外，即 `src/base_llm/ocr/error.rs` 中的 OCR 错误，它暂时独立，直到 OCR 归并进 `litellm_llms::Error`，见 `crates/inference-ocr/AGENTS.md`。不要再增加新的例外

模块彼此无关的实用工具 crate（例如 `core-utils`）没有全 crate 范围的失败，因此每个可能失败的模块在自己代码旁边拥有一个错误，而不是一个 `src/error.rs`。本技能其余部分同样适用于它们中的每一个
