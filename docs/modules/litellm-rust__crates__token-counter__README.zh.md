# 词元计数

`Tokenizer` 是文本计数接口。`TextCodec` 增加了编码、解码和名称。`TokenCounter` 使用任意 `Tokenizer` 执行 LiteLLM 的请求、消息和工具计数。

计数遵循编解码器：tiktoken 将特殊词元的拼写视为普通文本，而 Hugging Face 会应用其添加的词元、后处理、填充和截断。`fast=True` 保留这些语义，并在可用时请求加速。不支持的配置使用普通编解码器，包括没有扫描器（scanner）的 tiktoken 编码以及未编译 `fast` 特性的构建。无效输入和进程保护（process-guard）错误仍会向上传播。运行时请求计数目前使用普通编解码器；自定义加速器保留用于显式使用和测试。

`FastCounter: TextCodec` 在已加载的编解码器之上暴露一个可选的加速器。`None` 表示调用方应使用那个编解码器。Python bridge 按不可变的 tokenizer 缓存此选择，与请求计数器共享，并在释放 GIL 的情况下初始化它。当添加的词元有需要时，Hugging Face 还可以按输入选择完整的编码器。

`fast` 特性提供来自 `litellm-token-counter-fast` 的 `fast::FastTokenizer`。`TokenCounter::from_json_fast` 使用该实现。

`huggingface` 特性通过上游 `tokenizers` 库提供 `huggingface::HuggingFaceTokenizer`。`TokenCounter::from_json` 使用该实现。

`tiktoken` 特性通过 `tiktoken-rs` 提供 `tiktoken::TiktokenTokenizer`。使用 `TokenCounter::from_tiktoken` 选择编码。支持的值为 `cl100k_base`、`o200k_base`、`o200k_harmony`、`p50k_base`、`p50k_edit`、`r50k_base` 和 `gpt2`

本 crate 和 Python 扩展默认启用全部三个后端。使用 `default-features = false` 时，Rust 调用方可以向 `TokenCounter::new` 提供自己的 `Tokenizer`，而无需编译内置后端。

Python 的 `tiktoken` 和 `tokenizers` 仍然是运行时依赖和默认实现。目录（catalog）独立选择 tokenizer 和请求计数路由。启用 Rust 会改变工厂分发；现有的 tokenizer 对象保留其后端。原生 Hugging Face 包装器提供不可变的编码和解码 API，而训练和可变配置仍通过 Python 后端提供

预算检查、成本计算和 `max_tokens` 调整策略属于 `litellm-core-utils`。计数器不拥有价格、预算或请求限制

运行特性矩阵：

```sh
cargo test -p litellm-token-counter
cargo test -p litellm-token-counter --no-default-features
cargo test -p litellm-token-counter --no-default-features --features fast
cargo test -p litellm-token-counter --no-default-features --features huggingface
cargo test -p litellm-token-counter --no-default-features --features tiktoken
```
