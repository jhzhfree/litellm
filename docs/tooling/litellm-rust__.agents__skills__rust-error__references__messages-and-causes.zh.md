# 消息与原因

## 消息属于变体

每条消息模板只编写一次，写在变体的 `#[error(...)]` 中。调用方传入模板所需的类型化事实，仅此而已

```rust
// none of these may appear at a call site
Error::Network("WebSocket handshake returned a wrong Sec-WebSocket-Accept".into())
Error::Request(format!("bad header {name}"))
Error::Signature(error.to_string())

// the call site names what happened, the variant owns the words
Repr::Handshake(HandshakeFault::Accept).into()
Error::signature(error)
Error::NonAsciiHeader { name }
```

当某个检查因不同原因失败时，该原因应是一个变体或一个字段，而绝不是通用变体中的字符串。`Message(String)` 变体，或转换到错误的 `From<String>` / `From<&str>`，是每个字符串化调用点都会穿过的漏洞，因此两者都不存在

格式化参数可以调用函数并访问字段，因此很少需要手写 `Display`

```rust
#[error("could not read {}", path.display())]
#[error("invalid model: {provider} has no model {model:?} - use one of: {}", supported.join(", "))]
```

保持消息简短、小写、无句末句号，除非 Python 一致性要求固定文本。报告器会在其后追加 `: {cause}`。绝不要将错误或没有 `Display` 的类型的 `Debug`（`{:?}`）格式化到消息中

## 原因是 source，绝不是消息

这是 [`std::error::Error` 文档](https://doc.rust-lang.org/std/error/trait.Error.html)中的规则：错误的 `Display` 只描述该层本身，底层的错误由 `source()` 返回。thiserror 从标记为 `#[source]` 的字段、`#[from]` 字段或名为 `source` 的字段接线 `source()`

```rust
// prints the cause twice under any reporter
#[error("could not read {}: {source}", path.display())]
Read { path: PathBuf, source: io::Error },
#[error("invalid JSON: {0}")]
Json(#[from] serde_json::Error),

// this layer's words, the cause is the source
#[error("could not read {}", path.display())]
Read { path: PathBuf, source: io::Error },
#[error("invalid JSON")]
Json(#[from] serde_json::Error),
```

| 字段 | thiserror 的作用 | 用途 |
|---|---|---|
| `source: E` 或 `#[source] cause: E` | 将其暴露为 `source()` | 旁边带有上下文字段的原因 |
| `#[from] E` | 隐含 `#[source]` 并添加 `From` | 无上下文的包装，见[转换](../../litellm-rust/.agents/skills/rust-error/references/conversions.md) |
| `#[error(transparent)]` | 将 `Display` 和 `source()` 都转发给内部值 | 嵌套我们自己的另一个不添加文本的错误 |
| 无属性、任何其他名称 | 不做事，该字段是普通数据 | 消息渲染的事实，如路径或状态 |

`#[error(transparent)]` 是一个不可见的层，不是额外的链节点，因此透明包装器的 `source()` 就是内部值的 `source()`

一个持有错误但既不渲染也不是 source 的字段，会对所有读者隐藏该错误。每个错误类型的字段都是 source。无字段的原因枚举（如 `HandshakeFault` 或 `PagesFault`）是数据而非原因，因此变体在其消息中渲染它

`source()` 是一条链，因此具有多个原因的错误（例如 `CredentialChain` 依次尝试每个凭据）应将最相关的一个作为其 source，并在消息中渲染其余的，每个都带 `Report`

## 保持原因的类型化

存储较低层的错误本身，绝不是它的字符串，绝不用 `map_err(|_| ...)` 丢弃它

| 扁平化或丢弃会损失 | 因为 |
|---|---|
| 链 | `String` 没有 `source()` |
| downcasting | 类型消失了 |
| 脱敏 | `reqwest::Error` 的 `Display` 包含请求 URL，其路径或查询中可能带有凭据 |

如果原因不是 `Clone` 而错误必须是，则将其作为 `#[source] litellm_error::Source` 持有，这是一个可克隆的 `Arc<dyn Error + Send + Sync>`，对 `Display` 和 `source()` 透明，或者让该 crate 的错误不透明。`litellm_error::find::<T>(&error)` 遍历链并透视 `Source`，因此任何人都是通过它访问类型化原因。第三方的 `Box<dyn Error + Send + Sync>` 通过 `Source::from` 转换，依赖项返回的 `anyhow::Error` 先经过 `Box`，`Source::from(Box::<dyn Error + Send + Sync>::from(error))`，而依赖项自身的盒装别名（如 `tokenizers::Error`）则原样持有。为了保持变体小巧而装箱的 source 是链中的一个 `Box<E>` 节点，因此通过 `find::<Box<E>>` 访问。绝不要对 `Source` 使用 `#[error(transparent)]`，那样被擦除的错误将不再是链的节点，`find` 就无法访问它。不要为了获得 `Clone` 或 `PartialEq` 而字符串化或丢弃原因

```rust
// loses the type and leaks the URL
.map_err(|error| Error::Network(error.to_string()))
// loses everything
.map_err(|_| Error::Transport)

// keeps the cause, the From impl strips the URL
.map_err(litellm_http::Error::from)
```

一个根本不应显示的原因（例如密钥管理器的响应）仍然是 source。该类型派生 [`veil::Redact`](https://docs.rs/veil)，字段上带 `#[redact]`，因此 `Debug` 会隐藏它，而边界决定显示链中的多少内容，见[边界](../../litellm-rust/.agents/skills/rust-error/references/boundaries.md)

## 在进入时剥离 reqwest URL

每个 `reqwest::Error` 都通过 `From<reqwest::Error> for litellm_http::Error` 进入我们的类型，该转换调用 `without_url()`。一个处理 HTTP 的 crate 持有 `litellm_http::Error`，绝不持有 `reqwest::Error`。当依赖项自身的错误包装了 `reqwest::Error`（如 vaultrs 和 rustify 那样），一个 `From` 会取出 reqwest 错误并转换它，就像 `secrets-hashicorp` 所做的那样。这样之后每一次 `Display`、`Debug` 或链遍历都不会被该 URL 污染

`without_url()` 只移除 reqwest 附加的 URL。它不会清理请求头、响应体、提供商消息、文件路径或变体旁边存储的任何内容。这些需要各自的策略，见[边界](../../litellm-rust/.agents/skills/rust-error/references/boundaries.md)

## 渲染

任何向他人显示错误的内容都会用 `litellm_error::Report` 渲染整条链，它把每一层写一次并用 `: ` 连接，是不稳定的 [`std::error::Report`](https://doc.rust-lang.org/std/error/struct.Report.html) 的单行形式。错误的 `to_string()` 只是其顶层，绝不是客户端、Python 异常或日志行所显示的内容

```rust
let message = litellm_error::Report::new(&error).to_string();
// "could not reach the provider: error sending request: client error (Connect): tcp connect error: Connection refused"
```

## #[from] 的限制

`#[from]` 仅适用于唯一字段是 source 和可选 backtrace 的变体。需要上下文（如路径、阶段或 `TlsSource`）的变体，应通过显式 `map_err` 或命名构造函数接收其原因

```rust
std::fs::read(&path).map_err(|source| Repr::Read {
    path: path.clone(),
    tls_source: TlsSource::CaBundle,
    source,
})?;
```

`#[backtrace]` 和自动 `provide()` 需要 nightly 编译器，此处不使用
