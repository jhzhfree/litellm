## 概念

一行中的每个价格都会降级为一个 `Price { meter, channel, when }` 及其 `UnitPrice`。这些键来自 `FlatKey::parse` 测试

- `input_cost_per_token`
  - meter `Input(Token(Text))`、channel `Online`、tier `Standard`、band `Base`
- `output_cost_per_token_above_272k_tokens_priority`
  - meter `Output(Token(Text))`、channel `Online`
  - `_priority` 设置 tier `Priority`
  - `_above_272k_tokens` 设置 band `OverPromptTokens(272000)`
- `cache_creation_input_token_cost_above_1hr_above_200k_tokens`
  - meter `CacheWrite { Text, OneHour }`，其中 `_above_1hr` 是缓存 TTL，而不是 band
  - `_above_200k_tokens` 设置 band `OverPromptTokens(200000)`
  - channel `Online`、tier `Standard`
- `ocr_cost_per_page_batches`
  - meter `Feature(OcrPage)`、tier `Standard`、band `Base`
  - `_batches` 设置 channel `Batch`

- Meter 是被计量的对象，例如文本输入词元、推理词元、给定尺寸的图像或一次网页搜索
  - 只有某一个 meter 才有的变体保留在该 meter 内部（缓存 TTL、图像尺寸、分辨率、`_above_Ns_interval`、`max_results_range`）
- `UnitPrice` 是一个 meter 单位（如一个词元、图像、页面或秒）对应的美元价格
- Band 是提示词规模的一个范围，从 `_above_<N>_tokens` 或 `_above_<N>k_tokens` 所指示的位置开始
  - `Prices::band` 仅根据提示词词元选择一个 band，越过的最高边界胜出，`Band::Base` 低于所有边界
  - 整个调用都会移动，因此每个词元 meter（包括输出）的所有词元都按该 band 的费率计费
  - `Billing::band_edge` 说明恰好位于边界上的提示词是否属于该 band（默认排他，xAI 为包含）
  - 只有另一个 tier 或 batch channel 才定价的 band 不会移动调用
- `When` 是请求的条件，即其服务层级和 band
  - 缺失的价格从 `(tier, band)` 回退到 `(standard, band)`，再到 `(tier, base)`，最后到 `(standard, base)`
- `Channel` 是调用读取其价格表的路由，各自的回退方式不同
  - `Online` 按上述方式跨 `When` 回退
  - `Batch`（`_batches`）使用 band 但不使用服务层级，缺失的价格为在线费率的一半
  - `Decisions`（`_decisions`，OpenAI `/v1/decisions`）覆盖单个在线字段，缺失的价格为完整的在线费率
- 非高峰和 `Adjustments` 永远不是价格
  - 非高峰在某个 UTC 窗口开启时换用其他词元费率
  - `Adjustments` 针对区域、驻留地、地理或 `speed: fast` 乘以已定价的调用
  - `Prices` 上的 `Billing` 保存改变其价格适用方式的行属性（文本单位、band 边界、缓存读取回退、挂钟、网页搜索单位、tier 范围）
  - `lower.rs` 从该行及其 `litellm_provider` 推导出它，因此 `litellm-cost` 不持有提供商列表

## 布局

`wire/` 按写入原样读取一条条目。`EntryWire::read` 对条目的键做一次遍历，并将每个非空键恰好放到一个位置，即一个属性、一个由 `FlatKey::parse` 解析的扁平价格、一个价格块、一个 `supports_*` 能力或 `unknown`。已知键的值错误会变成指出该键的 `Error`，而条目的其余部分仍会被读取

`lower.rs` 是唯一同时了解 wire 类型和 `litellm-cost` 的代码。它将 `EntryWire` 降级为 `Prices`、`Adjustments` 和 `Model`，并检查跨键的规则，例如每个 meter 和条件一个价格、连续的 tier、块内无后缀、非高峰需要小时和价格。降级只朝一个方向进行。没有任何东西会把 `Prices` 转回 JSON，因为原始字段被保留

`catalog.rs` 读取文档、索引别名并运行跨条目的检查。有问题的条目会保留其原始字段，其错误列在 `Loaded.errors` 中。如何处理这些错误是调用方的职责。`Catalog::written` 按文档顺序返回文档写入时的每个顶层键和值。`Catalog::served` 按 Python 提供服务的方式返回每个模型和别名，不含 `sample_spec` 和 `fallback_generalizations`

`store/` 是目录的内存存储，也是唯一索引模型名称的地方。其规则在 [src/store/AGENTS.md](../../litellm-rust/crates/model-catalog/src/store/AGENTS.md) 中

`layers.rs`、`resolve/`、`model_info.rs` 和 `register.rs` 只包含类型。对它们操作的函数随其第一个调用方一起落地

目录错误使用一个不透明的 `Error`，带有类型化原因和 JSON Pointer 访问器（`path`、`key`、`field`）。`Error::rejects` 独自决定一个错误是使文档失败、拒绝其行还是都不做，而 `ErrorKind` 是宿主报告它所用的稳定名称

## 价格

价格词汇表位于 `litellm-cost` 中，只有本 crate 知道 JSON 键名

现有键形状中的新 `N`、图像尺寸或分辨率无需更改 Rust 即可解析。新的单位、词元类型、功能或 tier 需要在 `litellm-cost` 中添加一个变体，并在 `wire/flat_key.rs` 中添加其拼写以及在 `schema.rs` 中添加 `FLAT_KEY_PATTERN`

`Prices::band` 和 `Prices::rate` 通过 `tests/price_lookup_reference.json` 固定到 Python 的 `_get_token_base_cost`。在 Python 中更改计费后，请从仓库根目录用 `PYTHONPATH=. python litellm-rust/crates/model-catalog/tests/generate_price_lookup_reference.py` 重新生成它

## 测试

`BUNDLED_REGISTRY` 嵌入了根目录的 `model_prices_and_context_window.json`，因此针对它的测试会因 JSON 变更中的错误值或没有类型读取的键而失败

`Catalog::problems` 是可合并成本映射的唯一定义。捆绑测试断言它为空，成本映射守卫工作流通过 `cargo run --bin check-registry <path>` 对 PR 的 JSON 运行它
