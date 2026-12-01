# litellm-cost

该 crate 保存价格数据模型，`litellm-model-catalog` 会将每个目录条目降级为该模型；同时它还保存 `calculate` 将要计算的用量、调用上下文和计价结果类型。在词元定价 PR 落地之前，没有 `calculate`。`UnitPrice` 是每单位美元价格，`Usd` 是金额，并且只存在它们之间有意义的运算，因此绝不会把价格加到金额上。`Prices::band` 和 `Prices::rate` 按 Python 的 `_get_token_base_cost` 的方式解析词元费率
