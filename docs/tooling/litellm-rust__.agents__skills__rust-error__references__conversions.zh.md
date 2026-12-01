# 转换

## 每个 source 与 target 对只写一个 From

当转换显而易见、不会失败且不需要调用方提供上下文时，就存在 `From<Foreign> for Ours`。它为这一对完成所有分类和清理，因此每个调用点都是 `?` 或 `.map_err(Ours::from)`

```rust
impl From<reqwest::Error> for Error {
    fn from(error: reqwest::Error) -> Self {
        let error = error.without_url();
        if error.is_timeout() {
            Repr::Timeout(error).into()
        } else if error.is_connect() || error.is_builder() {
            Repr::Connect(error).into()
        } else {
            Repr::Network(error).into()
        }
    }
}
```

调用点绝不重新推导该分类

```rust
// every route used to repeat this, and each drifted a little
.map_err(|err| {
    if err.is_connect() || err.is_builder() {
        Error::Transport(Connect(err.to_string()))
    } else {
        Error::Transport(Network(err.to_string()))
    }
})?

// now
.map_err(litellm_http::Error::from)?
```

同一个外部类型可以转换为我们的多个类型，每对一个 `From`。不允许的是两个地方以不同方式转换同一对

## 当调用方知道 From 无法知道的事情时

一个 `io::Error` 可能意味着"读取 CA bundle 失败"或"解析媒体主机失败"。全局的 `From<io::Error>` 无法知道是哪一种，因此不存在这样的转换。改为在调用点命名该操作

```rust
.map_err(Repr::Resolve)?
.map_err(|source| Repr::Read { path, tls_source, source })?
```

不要为了使用 `?` 而丢弃有意义的上下文

## 在共享 From 中只重新分类一次

当较低层的错误对每个调用方需要不同的含义时，在上层类型的 `From` 中完成，而不是按路由处理

```rust
impl From<litellm_http::Error> for Error {
    fn from(error: litellm_http::Error) -> Self {
        if error.is_computed_header() {
            return Self::Declined(Decline::new("request forwards a header AWS SigV4 computes"));
        }
        Self::Http(error)
    }
}
```

所有四条推断路由都以相同方式分类签名器计算的请求头，因为它们自己都不做这件事

## 嵌套、翻译或添加上下文，绝不镜像

| 上层 | 做法 | 示例 |
|---|---|---|
| 没有可添加的内容 | 嵌套在一个透明变体中并委托谓词 | `Self::Http(error) => error.is_request()` |
| 改变失败的含义 | 翻译为上层变体，在有帮助时保留原因 | computed header -> `Declined` |
| 知道较低层不知道的事情 | 一个带有额外字段、原因作为其 source 的变体 | `Read { path, tls_source, source }` |

绝不要在上层类型中用上层名称重新声明较低层 crate 的变体并写 1:1 映射函数。OCR 曾经对每个媒体下载失败都这样做，`MediaError::BlockedUrl => Error::BlockedDocumentUrl` 等等，这让每次变更都翻倍，并使两个列表发生漂移。

## 第三方与宿主故障

将我们不拥有的 crate 中的故障转换为字符串变体仍然是扁平化。优先使用携带该故障的变体，当现有的 `ErrorDetail` 构造函数适用时，使用它

```rust
// flattens
.map_err(|error| Error::InvalidRequest(error.to_string().into()))

// keeps the cause typed
.map_err(|error| Error::InvalidRequest(ErrorDetail::invalid("header", error)))
```

## 穿过外部错误类型

我们为另一个 crate 实现的 trait 有时会强制使用其错误类型，例如来自 body stream 的 `io::Error` 或来自驱动的 `sqlx::Error`。将我们的错误包装为该类型的 source（`io::Error::other(error)`、`azure_core::Error::new(kind, error)`），并在另一侧用 `downcast_ref` 恢复它，绝不使用 `with_message(error.to_string())` 或 `from_msg`。错误必须原值进出，这样一次失败在所有路径上的分类都相同
