# Rust 桥接测试

测试桥接的每一侧各自做什么，而不是测试选择某一侧的发布策略。`LITELLM_RUST` 和 `catalog.RULES` 会随着路由或后端逐步推出而不断变化，因此通过设置环境变量或打补丁 catalog 来到达某条路径的测试，会在策略变更时变红，即使被测代码本身没有问题

而应直接用显式的决策调用每条路径。Python 路径是分发器回退到的实现，例如 `litellm.responses.main.responses`。Rust 路径是原生绑定，例如 `litellm/rust_bridge/ocr/entrypoints.py` 中的 `NATIVE_OCR.load()`，使用分发会针对每条公共推理路由交给它的 `NativeCall` 信封来调用。当原生侧读取策略派生的设置（如 `settings.secret_manager().native`）时，在测试中固定该字段，而不是从 catalog 推导它。`ocr/test_secrets.py` 展示了这种模式

发布策略本身，即哪条规则匹配以及 `LITELLM_RUST` 改变了什么，属于 `test_catalog.py` 和 `test_configuration.py`，应针对测试自己构建的规则来测试，而不是针对随产品发布的 `catalog.RULES`。在这些规则下公共调用走哪条路径，是分发测试，目前位于 `tests/test_litellm_rust/` 中

在此添加测试之前，先问它是否检查了 Rust 无法检查的东西。`host/routes/<route>.py` 模块是原生路由的 Python 一半：它将仅限 Python 的状态（成本映射、`litellm.*` 设置、请求 kwargs）投影为 Rust 侧消费的普通值，并将原生失败映射回公共异常。这些投影才属于这里，因为错误的键或被忽略的提供商前缀会把错误的值传给 Rust，而任何 Rust 测试都看不到。`host/routes/test_messages.py` 展示了这种形态。位于 Rust 中的行为（给定输入的请求转换、请求头组装、流转发）在 crate 中测试，而路由端到端则在 `tests/test_litellm_rust/` 中针对录制服务器测试。只重新检查路由宿主碰巧调用的某个 Python 辅助函数的测试，是该辅助函数自身测试的重复，不应添加
