# Store

`Store<R: Rows>` 是一个内存存储，一个专为三种查询而构建的小型数据库。它对目录（catalog）一无所知。数据源自行选择其 `Rows::Row` 类型、名称如何折叠以进行匹配，以及每个键被列在哪个分组下。目录的数据源折叠为小写并按原始 `litellm_provider` 分组

| 查询 | 方法 | 实际调用方 |
|---|---|---|
| 按精确键取行 | `Store::get` | 读取 `litellm.model_cost["gpt-4o"]` |
| 对折叠后形式相同的名称取实际键 | `Store::find_key` | `get_model_info("GPT-4o")` 找到 `gpt-4o` |
| 分组中的键 | `Store::keys_in` | 提供商集合，`litellm.open_ai_chat_completion_models` |

## 规则

- `store/` 中的任何内容都不得从 crate 的其他部分导入。线路类型（wire types）、大小写规则和诸如 `litellm_provider` 之类的字段名属于实现 `Rows` 的数据源
- `name_index.rs` 中的索引为 store 私有。切勿在工作区的其他任何地方构建折叠名称映射或提供商分组。新的查找模式应当是新的 `Store` 方法，由 `NameIndex` 支撑
- 索引只保存键，绝不保存行。行始终从 `Rows` 读取，因此价格编辑会在下一次读取时生效，并且永远不会重建索引
- `find_key` 和 `keys_in` 绝不返回行中缺失的键。命中一个已移除的键时，会重建索引一次并再次查询
- `keys_in` 按数据源写入的原样精确匹配分组。诸如 `vertex_ai` 覆盖 `vertex_ai-language-models` 的提供商别名是 Python 的职责
- 当两个键折叠为同一名称时，按行顺序靠后的键胜出，与 main 的 `_model_cost_lowercase_map` 一致

## 标记（Stamps）

`Rows::stamp` 是 store 得知索引可能已过期的方式。store 保留构建索引时的标记，并在数据源返回不同的标记时重建。只要某个键或某个键的分组发生变化，数据源就必须更改其标记，因为这两者正是索引所保存的内容

| 数据源 | 标记 | 盲区 |
|---|---|---|
| `Catalog` 的 `CatalogRows` | `()`，每次变更都经过 `Store::edit`，后者会丢弃索引 | 无 |
| python-bridge 绑定的 `litellm.model_cost` | 字典对象及其 `len` | 两次读取之间先删后增，或在现有键上重写 `litellm_provider` |

存在盲区的数据源在知道键发生变化时应调用 `Store::invalidate`。在此之前，在盲区中新增的键无法被找到，而移动到另一个提供商的键仍列在旧提供商下。已移除的键仍然绝不会被返回

## 测试

测试位于 `mod.rs` 的 `tests` 模块中，通过 `ModelCost` 驱动 store；`ModelCost` 是伪造的 `litellm.model_cost`，带有真实的打包键，其行只是它的 `litellm_provider`。每次 Python 写入都是一个方法（`set`、`del`、`rebind`），其标记即 python-bridge 所能看到的内容。将场景添加为命名测试，使其读起来像它所代表的 Python 用户代码

两个属性测试将每个答案与对同一字典的线性扫描进行比较。对于能观察到每次键变更的标记，答案必须完全一致。对于字典标记，每个答案必须可靠（存在、折叠名称相同），并且 `invalidate` 必须使它们重新一致。若 store 的变更未通过其中任何一个测试，那是 store 的缺陷，而不是测试的缺陷
