# 测试错误

通过谓词和访问器断言行为，并且错误应以生产环境产生它的方式产生

```rust
// guesses the message and the variant, and cannot be written once the type is opaque
assert_eq!(error, Error::Transport(TransportError::Http { status: 429, body: "slow down".into() }));

// asserts what callers rely on
assert_eq!(error.upstream_response(), Some((429, "slow down")));
assert!(error.dispatched());
assert!(!error.is_request());
```

## 产生错误

按优先顺序

1. 一次真实的失败调用。绑定一个 `TcpListener`，丢弃它，然后连接其地址以产生连接失败。接受连接但永不应答以产生超时
2. 一个真实的原因，例如 `tungstenite::Error::ConnectionClosed` 或 `serde_json::from_str("{")` 错误，经由我们的 `From` 传入
3. 一个公共构造函数，例如 `Error::upstream(500, "boom".into())`

在所属 crate 内部，测试可以通过 `crates/http/src/error.rs` 中的 `#[cfg(test)] fn repr(&self) -> &Repr` 访问器匹配私有表示，就像 `media.rs` 和 `tls.rs` 的测试那样。在其他任何地方，使用 `litellm_error::find::<T>(&error)` 获取测试期望的原因。透明层不构成链中的节点，因此 `find` 会到达其下的外部原因，但绝不会到达我们自己的嵌套错误本身。应当通过外层类型询问该错误的谓词，调用方也是如此

## 需要覆盖的内容

| 属性 | 测试形式 |
|---|---|
| 分类 | 每个输入类别一个 `#[case]`，断言相应谓词 |
| 脱敏 | 从含有 `api_key=secret` 的 URL 构建，断言消息中不含 `secret` 和该路径 |
| 原因保留 | `litellm_error::find::<T>(&error)` 返回期望的原因 |
| 仅渲染一次 | 原因的文本在 `litellm_error::Report::new(&error).to_string()` 中恰好出现一次，且不在 `to_string()` 中 |
| 边界映射 | 网关的状态和响应体，或 Python 异常类型及其 `status` 属性 |

只有在消息文本本身是契约时才断言精确文本，例如 Python 等价性所固定的消息。其他所有地方都断言消息包含它必须携带的事实。用 `matches!` 匹配无字段变体是可以的，但对持有原因的错误使用完整的 `assert_eq!` 则不行，因为原因按指针比较

返回 `Result` 的测试在失败时只报告错误的 `Debug`。优先使用带简短原因的 `expect`，或使用 `unwrap_err` 后对谓词进行断言
