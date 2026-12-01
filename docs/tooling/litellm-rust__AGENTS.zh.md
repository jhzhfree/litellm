# Rust 工作区规则

为了将秘密排除在 Debug 输出之外，请遵循 [.agents/skills/rust-redaction/SKILL.md](../../litellm-rust/.agents/skills/rust-redaction/SKILL.md)

对于诊断追踪变更，请遵循 [.agents/skills/rust-tracing/SKILL.md](../../litellm-rust/.agents/skills/rust-tracing/SKILL.md)

对于字符串值枚举及其 Serde 转换，请遵循 [.agents/skills/rust-string-enums/SKILL.md](../../litellm-rust/.agents/skills/rust-string-enums/SKILL.md)

对于错误类型、错误变体以及 crate 错误之间的转换，请遵循 [.agents/skills/rust-error/SKILL.md](../../litellm-rust/.agents/skills/rust-error/SKILL.md)

对于 config.yaml 值、环境分层和来自 Python 的 kwargs 如何变成类型化 Rust，请遵循 [.agents/skills/rust-python-boundary/SKILL.md](../../litellm-rust/.agents/skills/rust-python-boundary/SKILL.md)

进程范围的 rustls `CryptoProvider`（ring）由宿主机安装一次。rust-proxy 在 `main` 顶部通过 `litellm_gateway::install_crypto_provider` 完成，python-bridge 必须在模块初始化中、在构建任何 rustls 配置之前做同样的事。库 crate 绝不安装它。AWS SDK 会把 aws-lc-rs 与 ring 链接在一起，因此如果没有已安装的默认 provider，库构建的第一个 rustls 配置（例如 redis-rs TLS）就会 panic

对于无字段枚举，派生 `strum::VariantArray` 并使用 `VARIANTS`，而不是手工列出的 `ALL` 数组。派生 Strum 字符串转换，而不是手写的变体到字符串 match

直接使用派生转换（`<&'static str>::from(x)` / `.into()`、`str::parse`），不要使用仅仅做转发的 `as_str`/`parse` 包装器，并用显式的 `#[strum(serialize = "...")]` 拼出每个变体，而不是 `serialize_all`

## 测试放置

- 绝不要在 `src/` 下创建 `tests.rs`（或 `test.rs`）文件，也绝不要 `#[path = "tests.rs"] mod tests;`
- 测试默认内联，放在拥有被测代码的文件末尾的 `#[cfg(test)] mod tests { ... }` 中，无论它们是否触及私有项
- `crates/<crate>/tests/` 只用于端到端驱动多个模块的测试，例如一个完整请求穿过路由。对单个类型或函数的测试绝不放在那里
- 多个内联测试模块共享的辅助代码放在 crate 根目录的 `#[cfg(test)] mod test_support;`，并且只在第二个模块需要时才创建
- 对另一个 crate 的项的测试属于那个 crate，而不是下游 crate
- 调用真实提供商的测试放在 `tests/live/<provider>.rs`，位于 `tests/live/main.rs` 之后。每个测试通过 `Option` 夹具从环境读取提供商密钥，未设置时提前返回，绝不使用 `#[ignore]`，这样在密钥导出前 `cargo test` 保持离线
- 绝不要设置 `autotests = false` 或手工列出 `[[test]]` 目标。`tests/` 下直接放置的每个文件都会被 cargo 发现，共享辅助代码放在 `tests/<name>/mod.rs` 或 `tests/<subject>/support.rs`，这样它不会被当作独立测试 crate

## 测试夹具与用例

对新增和更新的测试使用 [`#[rstest]`](https://docs.rs/rstest/latest/rstest/attr.rstest.html)，对可复用设置使用 [`#[fixture]`](https://docs.rs/rstest/latest/rstest/attr.fixture.html)，并通过类型化测试参数注入。用具名的 `#[case::name(...)]` 用例表达输入变化，而不是循环或重复测试，这样每次失败都能识别具体用例。把行为断言放在测试主体中，夹具专注于设置。使用工作区的 `rstest` 依赖

- 绝不在测试主体中遍历输入（`for`、`.iter().for_each`、`.all`）。给每个输入自己的 `#[case::name(...)]`，或使用 `#[values(...)]` 做叉积
- 例外：将 Rust 表与仓库自有数据文件对比的测试（例如 JSON 配置的 `include_str!`）可以遍历该文件的条目
