---
name: rust-error
description: Define, wrap, convert, classify, report or test Rust error types in litellm-rust with thiserror. Use when adding an error type or variant, mapping one crate's error into another, turning an error into a gateway response or Python exception, deciding retry or fault from an error, or replacing call sites that build errors from strings
metadata:
  internal: true
---

# Rust 错误

`crates/http/src/error.rs` 是参考实现。编辑之前，请先阅读你所涉及部分的参考文档，其中每一份都包含其规则背后的推理和完整示例

- [形态](../../litellm-rust/.agents/skills/rust-error/references/shape.md)
  - 每个 crate 在 `src/error.rs` 中只有一个顶层 `Error`。默认是公共枚举，当变体必须保持私有时，使用包裹私有 `Repr` 枚举的不透明结构体。不使用 `#[non_exhaustive]`
  - 一个变体代表调用方会以不同方式处理的一种失败模式。提供商名称和指导说明是数据，绝不是变体
- [消息与原因](../../litellm-rust/.agents/skills/rust-error/references/messages-and-causes.md)
  - 每条消息只写一次，写在 `#[error(...)]` 中，并且只描述自己所在的层。调用点传递类型化的事实，绝不传递字符串
  - 原因是 `source()`，绝不属于消息的一部分。保持其类型化，绝不字符串化或丢弃
  - `reqwest::Error` 只能通过 `litellm_http::Error` 进入我们的类型，后者会剥离其 URL
  - 任何展示给他人的内容都用 `litellm_error::Report` 渲染，绝不使用 `to_string()`
- [转换](../../litellm-rust/.agents/skills/rust-error/references/conversions.md)
  - 每个来源与目标类型对只有一个 `From`，且仅在转换不需要上下文时使用。它只做一次分类和清理
  - 将较低层 crate 的错误嵌套在一个变体中。当含义发生变化时进行转换，绝不要镜像其变体
- [分类](../../litellm-rust/.agents/skills/rust-error/references/classification.md)
  - 调用方通过以其决策命名的谓词来询问，而不是匹配嵌套变体。谓词必须穷尽匹配
  - 分类只陈述事实。重试和回退策略属于了解幂等性的调用方
- [边界](../../litellm-rust/.agents/skills/rust-error/references/boundaries.md)
  - 错误只有在网关 crate、Python 桥接层和 host-python 中每个错误类型对应的一个映射函数里才会变成给他人看的文本。推理网关和桥接层依据相同的谓词做决策
  - 在调用提供商之前发生的失败是"拒绝"。两者都先询问 `declined()`，并原样交还给宿主
- [网关](../../litellm-rust/.agents/skills/rust-error/references/gateway.md)
  - 每个服务路由的网关 crate 都有一个带 `IntoResponse` 的 `Error`。所有失败都流经同一条 `From` 链，在 `status()` 中分类一次，并按界面和分帧方式渲染
- [pyo3](../../litellm-rust/.agents/skills/rust-error/references/pyo3.md)
  - 两个 `create_exception!` 类，负载放在 `args` 中：调用方过错用 `ValueError`，其他情况用 `RuntimeError`，在 `failures.py` 中解码
- [测试](../../litellm-rust/.agents/skills/rust-error/references/testing.md)
  - 按照生产环境的构造方式构建错误，测试谓词、错误链形态和脱敏
- [配方](../../litellm-rust/.agents/skills/rust-error/references/recipes.md)
  - 端到端演示常见任务

工作区对所有错误类型使用 thiserror 2，并且没有库 crate 在公共签名中使用 `anyhow` 或 `Box<dyn Error>`。[derive 文档](https://docs.rs/thiserror/latest/thiserror/)是宏行为的权威，[`std::error::Error` 文档](https://doc.rust-lang.org/std/error/trait.Error.html)则是 `Display` 和 `source()` 含义的权威
