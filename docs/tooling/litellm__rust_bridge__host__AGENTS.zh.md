# Rust 宿主模块

Rust 需要但不拥有的 Python 状态，按"一个问题一个模块"组织。Rust 按路径导入这里的模块，并按名称调用函数。

- 一个模块只回答一个问题：`model_capabilities`（模型能做什么）、`callbacks_legacy_python`（旧版回调注册表）、`settings`（配置快照）、`cache`（当前配置的缓存）、`diagnostics`（旧版失败日志）、`secret_manager`（配置的机密管理器及原生配置捕获）、`http_transport`（正在使用的异步传输）、`timeouts`（超时转为秒）、`redis_events`（向 `ServiceLogging` 报告原生 Redis 调用和熔断器状态转换）、`redis_credentials`（调用方的 redis-py `CredentialProvider` 使用什么进行认证）
- 模块是 Rust 读取该 Python 状态的唯一位置。Rust 绝不会对全局变量执行 `py.import("litellm").getattr(...)`；它在这里询问
- 每个模块复用 Python 路由所运行的 Python 实现（`AnthropicModelInfo`、`Logging`）。不要在这里或 Rust 中重新推导这些规则；一个解析器，两个调用方
- 模块路径和函数签名是一份契约。Rust 一侧在发起询问的 crate 中以 `const MODULE` 固定路径（`python-bridge/src/routes/messages/host.rs`、`python-bridge/src/secrets/`、`callbacks-legacy-python/src/python.rs`）；两侧要一起修改，并保持 `tests/unit/rust_bridge/host/` 通过
- 输入和输出使用值以及冻结的快照。当需要身份识别时，将调用方拥有的客户端和缓存保留为不透明引用；Rust 绝不通过模块全局变量发现它们
- 把一个问题移入 Rust 意味着用原生调用替换函数体，而不是增加第二个解析器。Python 签名保持不变
- `routes/<route>.py` 存放某条路由要询问的问题，每条路由使用相同的函数名（`response`、`map_failure`、`connection_defaults`），因此 Rust 只需指定模块名。两条路由都要问的问题则放在这里的顶层模块中
