---
name: rust-redaction
description: Keep secrets out of Debug output in litellm-rust with SecretValue and veil. Use when a struct or enum holds a password, token, key, credential URL or credential provider, when writing or reviewing a Debug impl, or when a type with secrets gets logged or traced
metadata:
  internal: true
---

# Rust 脱敏

Debug 输出中的每个密钥都以同样的方式隐藏，这样审阅者一眼就能看出某个字段已受覆盖，而新字段不会从手写的 impl 中漏出。

## SecretValue 所在位置

`SecretValue` 位于 `crates/secret-value`，在所有地方都以 `litellm_secret_value::SecretValue` 导入。没有任何 crate 重新导出它，因此只有一条导入路径。直接依赖 `litellm-secret-value`。不要仅仅为了获取它而引入 `litellm-auth-types` 或 `litellm-auth`

`crates/secret-value` 只包含该类型。凭据获取（`TokenProvider`、`CredentialPlan`、提供商参数表）保留在 `litellm-auth-types` 中，而 `litellm-redis-client` 等通用客户端不得依赖它

## 规则

- 绝不要手写 `impl Debug` 来隐藏某个值，也绝不要发明诸如 `"<redacted>"`、`"<configured>"` 或 `.map(|_| "...")` 的标记。手写的 impl 会静默打印后来添加的任何字段
- 跨越 crate 边界或存在于配置中的密钥应类型化为 `SecretValue`。它会自我脱敏、以恒定时间比较，并且只通过 `expose()` 交出明文。仅将 `SecretValue` 字段作为密钥的类型可以直接派生普通的 `Debug`
  ```rust
  #[derive(Clone, Debug, PartialEq)]
  pub struct HostEndpoint {
      pub host: String,
      pub port: u16,
      pub username: Option<SecretValue>,
      pub password: Option<SecretValue>,
      pub tls: bool,
      pub db: i64,
  }
  ```
- 将密钥保持为 `SecretValue`，直到最后一次转换为第三方类型（redis-rs、reqwest、某个 SDK）时才在该处调用 `expose()`。过早调用 `expose()` 会让明文 `String` 散布到我们自己的类型中
- 由于 serde 传输格式或第三方结构体拥有该字段而必须保留为原始类型的密钥，通过在持有者上派生 `veil::Redact` 并用 `#[redact(with = "[REDACTED]")]` 标记该字段来覆盖。`Redact` 会取代 `Debug`，因此不要同时派生两者
- 可能携带 userinfo 的 URL 整体都是密钥。不要解析它以显示主机名。将其保持为 `SecretValue`
- 可能包含凭据的未解析设置包（`additional_fields`、原始 kwargs）用 `#[redact(with = "[REDACTED]")]` 整体脱敏
- 对于 `Arc<dyn Trait>` 上 trait 没有 `Debug` 的不透明句柄，为其创建一个 newtype，其 `Debug` 只使用 `finish_non_exhaustive()` 打印类型名。该 impl 不显示任何内容，因此它不是脱敏 impl，第一条规则不适用。持有这种句柄的类型可以派生 `Debug`
- 绝不要将密钥放入 tracing 字段或错误消息中。用 `?value` 记录该类型，或只记录非密钥字段。参见 rust-tracing 和 rust-error 技能

## 测试

- 每个持有密钥的类型都有一个测试，按生产环境的构建方式构建它，断言明文未出现在 `format!("{value:?}")` 中且 `[REDACTED]` 存在
- 使用有辨识度的明文（`"credential-value"`），使缺失检查不会偶然通过
