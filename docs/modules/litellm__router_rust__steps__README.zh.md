# steps

回答 router-core 中需要活 Python 对象的宿主步骤。router-core 做出路由决策；这些模块提供它所询问的仅 Python 可得的事实，或运行仅 Python 可得的对象。

- `selection`：`select` 步骤上的有状态策略（延迟、tpm/rpm、成本、使用量）
- `prerouting`：`pre_route` 步骤上的 auto、complexity、adaptive 和 quality 路由，以及会话绑定
- `precall`：调用前检查所需的词元计数、上下文窗口和参数支持
- `plugins`：`Router(plugins=[...])` 对象
- `callbacks`：作为 `CustomLogger` 的可选调用前检查（预算、亲和性、限流）
- `access`：从认证元数据读取的调用方事实

Rust 宿主可以原生回答这些步骤，也可以在构建时拒绝相应配置。
