---
name: rust-string-enums
description: Define or refactor Rust string-valued enums and their Serde adapters in litellm-rust, using Strum and serde_with while preserving parsing, wire values, and schemas
metadata:
  internal: true
---

# Rust 字符串枚举

当需要添加或更改由单个字符串表示的枚举，或排查手写的字符串转换时，请使用本技能

## 选择表示方式

对于具有固定拼写且带未知字符串回退（fallback）的枚举，优先使用 `strum::EnumString` 和 `strum::Display`，配合 `serde_with::DeserializeFromStr` 与 `serde_with::SerializeDisplay`。将每种线上（wire）拼写保留在 Strum 属性中，而不要在手写的 Serde match 中重复它

Strum 实现的是字符串转换 trait，而不是 Serde trait。`EnumString` 实现 `FromStr`；`Display` 格式化线上字符串。两个 `serde_with` derive 将这些 trait 连接到 Serde。`AsRefStr` 提供借用字符串访问器，是可选的

```rust
#[derive(
    Clone,
    Debug,
    PartialEq,
    Eq,
    strum::AsRefStr,
    strum::EnumString,
    strum::Display,
    serde_with::DeserializeFromStr,
    serde_with::SerializeDisplay,
)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[cfg_attr(feature = "schema", schemars(from = "String", into = "String"))]
pub enum EventType {
    #[strum(serialize = "event.created")]
    Created,
    #[strum(default, transparent)]
    Other(String),
}
```

用 `#[strum(serialize = "...")]` 显式拼写每个变体；不要使用 `serialize_all`。当接受多个别名时，将 `to_string` 设置为现有的规范输出：否则 Strum 的 Display 会选择最长的 `serialize` 拼写

只使用契约所需的 derive。仅用于反序列化的类型应保持仅反序列化。不要向封闭枚举添加未知变体，也不要为当前没有序列化契约的类型派生 Serde

对于封闭的单元枚举，带 `rename` 或 `rename_all` 的普通 Serde derive 仍然适用。仅仅为替换正常工作的 Serde derive 而引入 Strum 和 serde_with 几乎没有价值。当某个类型同时具有 Serde 和 Strum 解析时，在共享解析器之前先比较它们接受的输入：Strum 不区分大小写的解析不得在无意中让严格的 JSON 解析也不区分大小写

## 在迁移期间保持行为

在更改某个类型之前，先阅读该类型、它的调用方和现有测试。保留规范输出、接受的别名、大小写敏感性、空白处理、未知值、格式错误输入的拒绝，以及现有的公共转换契约。那些只委托给 Strum 派生 trait 的包装器应删除而不是保留：调用方直接使用 `FromStr` 和 `From<Enum> for &'static str`。即使 Serde 不再使用，也要保留那些为调用方或兼容性增加所需行为的转换

使用 workspace 依赖，并且只在需要时在某个 crate 中启用 `serde_with.workspace = true`。检查 `Cargo.toml` 和 `Cargo.lock` 中的版本和已启用的特性，而不是为了本次重构升级依赖

删除被替换的手写 Serde 实现和过时的 Serde 转换属性。不要将新的 derive 与已经派生相同 Serde trait 的 `wire_type`、`request_type` 或 `response_type` 别名组合使用。在局部展开必要的非 Serde derive 和 schema 属性，而不要为无关类型更改共享别名

保留生成的 schema，包括标题和定义名称。开放字符串枚举需要字符串 schema，包括未知值。当替换此前提供该 schema 的 Serde `from`/`into` 属性时，用 `#[cfg_attr(feature = "schema", schemars(from = "String", into = "String"))]` 保留其 schema 行为，并比较完整的生成结果。`schemars(with = "String")` 也会生成字符串 schema，但会更改 schema 名称和标题，因此只在它已与契约匹配时才保留它

对于 Strum 无法忠实表达的结构化字符串或校验，保留自定义 `FromStr` 和 `Display` 实现。它们的 Serde 适配器仍可使用 `DeserializeFromStr` 和 `SerializeDisplay`。不要用字符串解析替换 JSON visitor、带标签的 payload 枚举、宽松的值包装器或领域转换

对于所要求的排查（survey），记录候选和例外情况，但不要迁移源码。如果用户要求批准批量迁移，请先给出具体的范围并等待批准

## 验证契约

在现有映射测试中扩展带命名的 `rstest` 用例。既要断言解析为预期变体，也要断言序列化为预期的线上字符串。对于开放枚举，要包含未知字符串和空字符串、已接受的别名（如果存在），以及对非字符串 JSON 的拒绝。只有解码的断言并不能证明往返（round trip）正确

用有效和无效的 payload 测试结构化解析器，包括其现有的错误行为。对于支持 schema 的类型，检查字符串 schema，并在启用 schema 特性的情况下运行受影响的 crate 测试。当转换 API 或 derive 别名发生变化时，运行受影响的下游检查

## 上游参考

在撰写本指南时，workspace 使用的是 Strum 0.28.0 和 serde_with 3.16.1。请查阅对应版本的 [EnumString 文档](https://docs.rs/strum/0.28.0/strum/derive.EnumString.html)、[Display 文档](https://docs.rs/strum_macros/0.28.0/strum_macros/derive.Display.html)、[DeserializeFromStr 文档](https://docs.rs/serde_with/3.16.1/serde_with/derive.DeserializeFromStr.html) 和 [SerializeDisplay 文档](https://docs.rs/serde_with/3.16.1/serde_with/derive.SerializeDisplay.html)。Schemars 文档说明了 [schema 覆盖和 Serde 转换属性](https://docs.rs/schemars/1.2.2/schemars/derive.JsonSchema.html)
