- 这是网关和 Rust 缓存 crate 共用的唯一一个异步 Redis 客户端。它负责连接、超时、错误分类和键命名空间
- 它对领域（domain）一无所知，因此键构造器、TTL 策略、值格式和回退决策都留在拥有该状态的 crate 中。每次写入的 TTL 都由调用方提供，没有默认值
- 仅异步。在进程边界为每个 Redis 实例构建一个 `RedisClient` 并克隆它。绝不要添加连接池、同步 API、`spawn_blocking`，或在路由内部构建客户端
- 每个连接都设置 TCP_NODELAY，就像 redis-py 的 `socket.setsockopt(IPPROTO_TCP, TCP_NODELAY, 1)` 一样。显式设置每个 redis-rs 的超时和重试，并在每个常量旁引用 redis-py 5.3.1 或 `litellm/` 源码。它的默认值（500ms 响应、1s 连接、6 次重连重试）不是 Python 代理的默认值。`Timeouts` 接受 `socket_timeout` 和 `socket_connect_timeout`，连接超时像 redis-py 一样回退到 socket 超时。独立模式（Standalone）在下一条命令时重连，不重试失败的那条命令，与 redis-py 的 `Retry(NoBackoff(), 0)` 一致。redis-rs 会保留命令超时的 socket，因此 `connection.rs` 中的 `Renewing` 会换成新的 `ConnectionManager`，或像 redis-py 集群的 `aclose` 那样在超时后换成新的集群连接。没有它，一个静默的 socket 会让每条命令都超时，直到 TCP 放弃它。集群保留 redis-py 的 3 次 `cluster_error_retry_attempts`，并在它们之间固定等待 250ms，即 redis-py 的 CLUSTERDOWN sleep。redis-py 带抖动的每节点重连退避在 redis-rs 中没有对应物。重试集合也不同，redis-rs 在内部重试 LOADING 和 READONLY，而 redis-py 5.3.1 会抛出它们。不要声称重试行为完全一致
- 像 `litellm/_redis.py` 那样从 `config.yaml` / `REDIS_*` 环境变量解析配置，属于读取该配置的消费者，而不在这里。`RedisConfig` 接受已经解析好的值

## 错误

- `Transport`、`Server`、`Decode`，各自将 redis-rs 错误包装为 `#[source]`。`ConnectError` 是单独的，因为只有 `connect` 会返回它
- 用 `Error::classify(error, deployment)` 分类，绝不要用裸的 `From<RedisError>`，因为 redis-py（5.3.1）按拓扑决定分类。`Transport` 是 Python 的 `_redis_health_error_types` 所统计的内容：所有拓扑下的 LOADING，仅集群上的 CLUSTERDOWN 和 MASTERDOWN（只有 `ClusterParser` 映射它们），仅 Sentinel 下的 READONLY（其中 `SentinelManagedConnection` 将其变成 `ConnectionError` 并重新发现），加上 NOAUTH、WRONGPASS 以及 redis-py 映射为 `ConnectionError` 的 `ERR` 消息，匹配方式与 `parse_error` 完全相同。TRYAGAIN 属于 `Server`，因为集群客户端已经重试过它。每个代码都有自己的 rstest 用例，由解析出的 RESP 错误构建
- `Server` 错误绝不会丢弃连接
- `Transport` 包括超时，此时命令可能已经生效。计数器和锁的调用方将其视为未知结果
- 绝不要吞掉错误或将其变成未命中（miss）。由调用方选择回退
- 读取返回 `Option<T>`：缺失的键是 `None`，无法解码为 `T` 的值（将 `"15.0"` 当作 `i64`）是 `Decode`

## 熔断器

- `litellm-circuit-breaker` 的 `Breaker` 通过 `RedisConfig::breaker` 注入，并由每个克隆共享。`None` 表示关闭
- 每次公共调用（每条命令、`eval`、一次 `run` 流水线）都通过 `client.rs` 中的 `guarded` / `admit` 获取一次准入。绝不要绕过它直接调用连接
- `Transport` 计为失败（`is_timeout()` 时为 `Timeout`，否则为 `Hard`）。`Server` 和 `Decode` 不计入，因为 Redis 已应答且请求本身有问题。探针拿到其中一个仍会重新打开，通过 `circuit-breaker` 中的丢弃探针规则。如果任一操作返回 `Transport`，流水线计为一次失败，否则计为一次成功
- 打开的熔断器返回 `Error::BreakerOpen`，不触碰 socket

## 命名空间

- 在此处一次性应用于每个键。已经以 `{namespace}:` 开头的键保持不变，与 `RedisCache.check_and_fix_namespace` 一致
- 该规则永不改变，因为 Python 和 Rust pod 在同一个 Redis 中共享键

## 命令

- 命令是一个值，`commands.rs` 中的一个构造器返回 `Command<T>`：其单独形式、流水线形式和应答解码。`RedisClient::send`、`Pipeline::with` 和 `RedisBatch::add` 是唯一的入口，每个入口都对键应用一次命名空间。新命令就是一个构造器，绝不是执行器上的方法。`ping` 和 `subscribe` 保持为方法。空批次（MGET、DEL）不经过往返直接返回，因为 Redis 会拒绝空的 MGET
- 存储通过 `Command::map` 附加其值编解码器，绝不使用此 crate 内部的键空间编解码器
- 在集群上，redis-rs 按槽拆分 MGET 和 DEL，并按输入顺序返回 MGET 值。其他多键命令不拆分，因此新命令需要一个跨槽测试
- 每条命令都是 `RedisCache` 发送的那一条，逐个参数都一致，因此在混合集群上 `MONITOR` 显示的是同一种形态。与 main 的 Python 有任何差异都是缺陷，即使结果相同
- TTL 是 `Duration`，以整秒发送（`SET ... EX`、`EXPIRE`、`TTL`），像 redis-py 的 `int(ttl)` 一样。`set_nx` 在 `NX` 之前发送 `EX`，即 redis-py 构建的顺序
- 数字以 `Amount` 发出，按 redis-py 的编码方式写入：`int` 用 `str()`，`float` 用来自 `python-compat` 的 `repr()`
- 增量是普通命令，绝不是脚本。`incr_by` 即 `increment_cache`：`INCRBY`、`TTL`，然后仅对没有 TTL 的键执行 `EXPIRE`，每次各自一次往返。单独使用的 `incr_by_float` 即 `async_increment`：一次往返内执行 `INCRBYFLOAT` 加上 `EXPIRE`（`Expiry::Refresh`）或 `TTL`（`Expiry::KeepExisting`），对于 `KeepExisting`，第三次 `EXPIRE` 仅对没有 TTL 的键执行。流水线化时它是 `RedisBatch` 的 `_Increment`，先 `INCRBYFLOAT`，给定过期时间时再 `EXPIRE`，`KeepExisting` 降级为 `Refresh`。`Plan` 只保留单独形式与流水线形式不同的用例

## 脚本与流水线

- `Script` 在 KEYS 中声明它触碰的每个键。在集群上，未声明的键是否可用取决于哪个节点拥有其槽，因此它可能通过测试却在生产中出错
- `eval` 走 redis-rs 的 `invoke_async`，它在 NOSCRIPT 时加载脚本。在流水线内部，脚本以 `EVALSHA` 发送，与 `RedisBatch` 一样。`NOSCRIPT` 应答意味着该操作没有执行任何内容，因此在流水线之后通过 `invoke_async`（`EVALSHA`、`SCRIPT LOAD`、`EVALSHA`）单独重跑一次，与 `RedisBatch` 的 `_settle_alone` 一样。随后它会落在周围操作之后，与 Python 中一致
- `Plan::Script` 将脚本调用与普通命令分开，且那一次重发只针对应答为 `NOSCRIPT` 的 `ScriptCall`。任何东西都不能重发流水线或已经执行过的命令，因此重试绝不会把一个增量应用两次
- `RedisBatch::pipelined` 是一个 `Pipeline`，其操作以带类型的 `Declared<T>` 应答。发送自己流水线的存储应使用它与解码 `run` 的原始 `Value` 相对
- 流水线绝不是原子的。从 `.ignore_errors()` 开始，每个操作都有自己的 `Result`，因此一个被拒绝的操作不会影响其他操作。传输失败会使该次往返的所有操作都失败
- redis-rs 拒绝操作跨槽的异步集群流水线。`Pipeline` 按第一个键的槽对操作分组，并发运行各个槽，并按输入顺序返回结果。在一个槽内，幂等操作（GET、SET、DEL、EXPIRE）的连续片段共享一个请求，每个脚本操作各自获得一个请求，按顺序发送。redis-rs 会整体重试集群请求，因此如果脚本操作与其他操作批量在一起，当只有邻近操作失败时它会被应用两次
- 流水线操作各接受一个键。多键操作会在一个组内跨槽。一个操作可以为该键发送多条命令（`INCRBYFLOAT` 然后 `EXPIRE`），并以第一个应答结算，若其任何应答失败则失败
- 命令构造器位于 `commands.rs`，每个执行器都发送它们，因此命令只编写一次

## 发布/订阅

- 经典的 `PUBLISH` / `SUBSCRIBE`，绝不分片，因为 redis-py 通过一个普通客户端发布和订阅，而集群会把经典消息广播到每个节点。有效载荷是原始字节，编解码器属于拥有该通道的存储
- 通道名不加命名空间。Python 自己构建 `{namespace}:{channel}`，因此存储也这样做
- `publish` 和其他命令一样，受熔断器保护并上报事件
- `subscribe` 返回一个 `Stream`，首次轮询时打开自己的 RESP2 `PubSub` 连接，像 redis-py 的 `PubSub` 一样，连接到端点、第一个可达的集群节点，或当时的 Sentinel 主节点名称。它绝不触碰熔断器或事件，就像 Python 的订阅者从自己的连接读取一样
- 连接丢失或订阅失败后，它等待并重新订阅，5s 翻倍到 60s，成功订阅后重置，与 `AuthCacheInvalidationSubscriber._run` 一样。停机期间发布的消息会丢失。该连接没有空闲 ping，因此静默失效的 socket 只有 TCP 才能发现
- redis-rs 的 `PubSub` 不接受凭据提供程序，因此在订阅连接时向提供程序请求一次当前凭据，这正是 redis-py 的 pubsub 连接请求它的时刻。连接受连接超时限制

## 批次

- `RedisBatch` 就是 litellm 的 `RedisBatch`（`litellm/caching/redis_batch.py`）。它将每个声明的操作保留为数据，并在独立或 Sentinel Redis 上稍后作为一条 `Pipeline` 发送，因此继承了上述所有流水线规则。在集群上它绝不流水线，而是每个操作并发地单独运行，就像 `_settle_alone` 调用其背后的 `RedisCache` 方法一样。在那里增量保留键已有的 TTL，如同 `async_increment`，而流水线的增量像 `_Increment` 一样刷新 TTL
- `mget` 是一次按输入顺序对键的 `MGET`，重复项只读一次，与 `_MGet` 一样，并按给定顺序为每个键返回一个值。当 Python 在一次调用中读取多个键时，用它代替每个键一次 `get`
- 它对请求一无所知。拥有请求的宿主（Axum 处理器、pyo3 适配器）构建一个并作为值向下传递，绝不通过 task-local
- `RedisBatch::alone` 像集群路径一样让每个操作单独运行，因此新建的 alone 批次就是"立即发送"，而 `Declared<T>` 是每条路径上唯一的应答句柄
- 每个操作返回一个由 oneshot 支撑的 `Declared<T>`。`flush` 发送目前声明的所有内容，一次只 flush 一次，空 flush 不产生往返。`resolve` 只在其操作尚未发出时才 flush，因此在另一个调用方 resolve 之后声明的操作会多花一次往返。事先知道其读取内容的阶段会声明全部读取并调用一次 `flush`
- flush 被取消的操作会解析为 `Transport`，因为它可能已经到达 Redis
- `settled` 等待承载该操作的那个 flush，绝不自己发送，适用于不得强制 flush 的后续操作。`RedisClient::same_client` 区分同一客户端的克隆与第二个连接，因此宿主可以为每个客户端保留一个批次
- 针对来自 `litellm-redis-testing` 的真实 Redis，绝不使用模拟线路或断言命令字节
- 只需要公共 API 的测试位于 `tests/<module>.rs`，客户端构造器位于 `tests/support`。内联 `#[cfg(test)]` 模块仅用于私有项（`error.rs`、`namespace.rs`）
- 从服务端观察连接（`RedisDeployment::clients`、`cli_on_every_node`），绝不深入访问 `RedisClient` 的连接
- 每个命令测试都通过 `#[values(Topology::Standalone, Topology::Cluster)]` 在每种拓扑上运行。只有当某个行为只存在于一种拓扑时，测试才是单一拓扑的（一个 `db` 编号在集群中没有意义）
- 断言值和 Redis 状态。故障来自容器（`restart`、`freeze` / `thaw`），而不是 `DEBUG`，官方镜像禁用了它。永不应答的 socket 来自 `TcpProxy::blackhole_open_connections`，因为 `thaw` 会复活同一个 socket
- 在故障测试中使用较短的客户端超时以保持快速。绝不要 sleep 等待某个状态；用带截止时间的轮询

## TLS、凭据与 Sentinel

- `TlsOptions` 遵循 redis-py 5.3.1。默认验证证书，默认跳过主机名检查（`ssl_check_hostname=False`），信任系统根证书加上 `ca_certs`
- rustls 只读取未加密的密钥，因此 PKCS#8 `ENCRYPTED PRIVATE KEY` 在到达 redis-rs 之前用 `key_password` 解密。旧版 `Proc-Type: 4,ENCRYPTED` PEM 密钥会被拒绝并报 `KeyError::LegacyEncryption`，而不是用手写的 OpenSSL 密钥派生来解密
- redis-rs 为每次 TLS 连接加载系统信任存储，若加载失败则连接失败，即使设置了 `ca_certs` 也是如此。在 macOS keychain 被阻止的场景（agent 沙箱），用 `SSL_CERT_FILE=/etc/ssl/cert.pem` 运行 TLS 测试
- `Credentials::Static` 在连接时发送，URL userinfo 优先于它们，与 redis-py 的 `from_url` 一样
- URL 的 `?protocol=` 被忽略，所有连接都使用 RESP2，每个应答解码都如此假设
- `Credentials::Provider` 包装一个 redis-rs `StreamingCredentialsProvider`。redis-rs 在连接时取第一项，之后每个后续项都会对活跃连接重新 `AUTH`，在每个集群节点上。提供程序推送，redis-rs 绝不轮询。使用提供程序时，redis-rs 在连接时覆盖 URL userinfo，这与 Python 从 URL 中剥离 `user:pass@` 一致
- Sentinel 在每次新连接时发现主节点，并在传输失败或 READONLY 应答时丢弃它，无论是对一条命令还是在流水线中，与 redis-py 的 `SentinelConnectionPool` 一样
- redis-rs 在使用 Sentinel 命名的主节点之前会向其发送 `ROLE`，而 redis-py 从不这样做。该探针获取数据凭据（提供程序的当前凭据对）和 TLS，因此每次发现都会构建 Sentinel 客户端。redis-rs 无法让探针跳过主机名检查，且在证书未验证时会丢弃客户端证书，因此证书未命名所公布地址的 TLS 主节点，或在验证关闭时要求客户端证书的主节点，会在发现阶段失败，而 Python 却能连接
- Sentinel 监控使用 `sentinel_password`，当设置了该密码时使用数据用户名，以及 TLS 模式和证书。Python 的 `_sentinel_auth_kwargs` 还会转发其他所有连接 kwargs，并且即使没有 sentinel 密码也会发送用户名
- `Debug` 实现绝不显示秘密。遵循 `.agents/skills/rust-redaction`
