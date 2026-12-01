- `fsm` 是通用的状态机运行时，对断路器一无所知。`breaker` 是通用的断路器，对 Redis 一无所知。决定哪些错误算作失败属于使用方的职责
- `Machine::step` 保持纯粹。`&self` 是配置，时间通过事件传入，绝不在状态机内部读取。唯一一次时钟读取是 `Admission` 的 drop，位于调用点边界
- 转换规则是每台状态机一个 `match (state, event)`，不使用宏 DSL，也不使用会向编译器隐藏新状态的 `_` 分支
- 只有当状态的枚举变体发生变化时，`Shared` 才会计数一次转换、递增代数（generation）并调用观察器。变体内部的数据（失败计数器、`since`）变化时不产生转换
- 观察器在锁内运行，以便按代数顺序看到转换。保持它只做日志记录或指标上报
- 禁用的断路器在使用方表现为 `Option<Breaker>::None`，而不是状态机内部的标志。`Config` 传入时已经是解析好的，读取 `REDIS_CIRCUIT_BREAKER_*` 环境变量是使用方的职责

## 唯一的 Redis 断路器

- Python 的 `RedisCache` 通过 `NativeRedisBreaker`（`python-bridge/src/redis/breaker.rs`）经由该断路器准入，与原生客户端通过 `redis-connect` 的 `RedisHosts` 共享每个 Redis 服务器一个实例，因此它所取代的 Python `RedisCircuitBreaker` 已被移除
- rstest 测试表 `matches_the_python_redis_circuit_breaker` 已针对该 Python 类逐例核对，现在固定了其行为。此处的任何行为变化都会改变代理中所有 Redis 调用方所见的行为
- 与旧 Python 类的差异，均为有意为之：
  - 使用单调的 `Instant` 而非 `time.time()`，因此系统时钟跳变不会打开或关闭断路器
  - 探测用的 `Admission` 在没有结果的情况下被 drop 会记录为硬失败并重新打开断路器。Python 中因 `CancelledError`（属于 `BaseException`）而中断的探测不记录任何内容，导致断路器永远停留在 HALF_OPEN，而 Rust 中被 drop 的 future 很常见
  - 删除了 `_failure_count`，它只用于提供一条日志
  - 没有 `enabled` 标志，见上文
