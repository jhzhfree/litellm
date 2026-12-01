- 保持本 crate 为薄组合层：挂载端点 router 并服务于所提供的 listener
- 服务器生命周期和共享的入站中间件属于这里，包括客户端认证、限流和请求日志
- 端点路径、请求处理、模型解析和响应编码属于被挂载的 crate。提供商执行属于 `inference-<fmt>` crates 和 `llms`
- 注入共享状态和基础设施。避免全局运行时、重复的客户端池，以及为假想的端点组所做的抽象
- 通过公共 HTTP 行为测试挂载和服务器生命周期。在归属 crate 中测试端点语义

## Redis

- `build_redis` 在启动时构建一次 Redis 客户端（`src/redis/mod.rs`）。组件通过字段获得一个 clone，绝不使用逐请求提取器或连接池。redis-rs 对每个节点复用一条连接，因此没有连接池，像 `max_connections` 这样的池设置虽被接受但会被忽略
- 哪个 Redis 支撑哪个角色与网关保持一致：协调使用 `general_settings.coordination_redis`，否则当 `cache: true` 且 `type: redis` 时使用 `cache_params` 中的 Redis，再否则使用 `REDIS_*` 环境变量。事务缓冲区重用协调用的 Redis，当 `use_redis_transaction_buffer` 开启时则回退到环境变量。响应缓存获得自己的客户端，使大值永远不会排在协调命令之前
- `src/redis/layers.rs` 是 `litellm/_redis.py` 中 `_merge_redis_kwargs` 的 Rust 版本，只有本宿主需要它，因为 Python 宿主在 Python 中完成合并。它将配置好的 kwargs 置于其 `REDIS_*` 值之上，并在与 Python 读取它们相同的条件下，从 `redis-resolve` 的 `SETTINGS` 行中填充 `get_secret` 回退值，然后将结果交给 `litellm_redis_resolve::interpret`。值来自启动时填充一次的 `SecretSnapshot`，按 `get_secret` 的方式读取（先是密钥管理器，然后是环境变量，其中 `true` 和 `false` 作为布尔值读取），唯一直接读取环境变量的是 Azure 的 `REDIS_USERNAME`
- 一个接口形态就是一个 `ConfiguredRedis` 构造函数：`coordination` 对应 `general_settings.coordination_redis`，它像网关的 `CoordinationRedisParams` pydantic 模型一样拒绝格式错误的 `port`；`cache_params` 对应 `litellm_settings.cache_params`，它会丢弃仅限缓存的键并读取 `redis_startup_nodes` 别名；`redis_cache_kwargs` 对应契约测试中的 `RedisCache.redis_kwargs` 字典。新增接口形态就是新增构造函数，绝不使用标志位
- null 的处理取决于接口形态。`coordination_redis` 像 `model_dump(exclude_none=True)` 一样丢弃所有 null；`cache_params` 保留 null 作为显式的 `None`，除非 `Cache` 或 `RedisCache` 点名该参数，否则它会隐藏 `REDIS_*` 值；`RedisCache.redis_kwargs` 保留每一个 null。缺失的 `os.environ/` 引用就是 null，因为 `load_config` 会解析它
- Rust 客户端无法兑现的设置会发出警告并被丢弃，并且只有无法强制执行的安全检查才会导致启动失败，遵循 `redis-resolve/AGENTS.md`
- 启动时绝不等待配置好的 Redis（客户端惰性连接）。只有纯环境变量的协调回退会被 ping 2 秒，不可达时视为不存在，与 Python 中一致
- `/health/readiness` 绝不触碰 Redis，与网关一致
