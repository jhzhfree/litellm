# OpenTelemetry 埋点

本包为 LiteLLM 生成 OpenTelemetry 链路追踪。它由 `LITELLM_OTEL_V2` 环境变量启用（见 [`config.py`](../../litellm/integrations/otel/model/config.py) 中的 `is_otel_v2_enabled()`）；若未设置，本包中的任何代码都不会运行。

## 追踪哪些内容

一次被追踪的代理请求会产生一条 trace，其中包含两类 span：

```
SERVER span  "POST /v1/chat/completions"        ← FastAPI instrumentation
├── INTERNAL span  "auth /v1/chat/completions"   ← auth phase     ┐
│   ├── CLIENT span  "postgres.select LiteLLM_VerificationToken"  │
│   └── CLIENT span  "postgres.select LiteLLM_TeamMembership"      │
├── INTERNAL span  "execute_guardrail …"         ← guardrail       │ this package
├── INTERNAL span  "cache.get llm_response"       ← response cache  │
│   └── CLIENT span  "redis.get llm_response"                      │
├── INTERNAL span  "route gpt-4o"                 ← deployment pick │
│   └── CLIENT span  "redis.mget router_cooldowns"                 │
├── CLIENT span    "chat gpt-4o"                  ← LLM call        │
└── CLIENT span    "postgres.update LiteLLM_UserTable" ← spend flush┘
```

Gen-AI span 是 server span 下的同级节点。特别地，guardrail span 是 LLM 调用的同级节点，而不是它的子节点：调用前/调用中/调用后的 guardrail 钩子属于请求生命周期的一部分（调用前 guardrail 甚至在 LLM 调用开始之前就运行了），因此它们直接隶属于 server span，与 LLM 调用并列。

请求级别的 span（LLM 调用、guardrail）通过**显式锚点**将父级指向 server span —— `context.set_request_root_span` 在请求入口处捕获一次 server span，`resolve_request_span_context` 读取它 —— 而不是指向当时恰好处于活动状态的任意 span。仅依赖环境（ambient）上下文的父子关系在两个边界处是错误的：在活动的 `auth` 阶段 span 内部，活动 span 是 `auth`（因此该 span 会嵌套在 auth 之下）；而直通请求是从一个脱离的 `asyncio.create_task` 中关闭其 span 的，此时 server span 已不再活动（因此该 span 会成为孤立 span，落入自己的 trace 中）。锚点（一个被这些子任务继承的 contextvar）在这两种情况下都提供了稳定的父级。DB/服务 span 保持环境式父子关系，因此 auth 阶段的数据库查询仍会嵌套在 `auth` 之下。

锚点也是 `litellm.request.route` 的读取来源：`request_root_http_route` 返回 server span 自身的 `http.route`，因此 LLM 调用 span 不会与其父级就"哪个端点处理了该请求"产生分歧。这意味着普通路由上是路由模板，而直通前缀上是字面路径，因为直通钩子重写了该属性；MCP 调用锚定同一个 server span，因此它报告 `/mcp` 挂载点。span 结束后属性仍可读，所以异步关闭回调读取到的是相同的值。如果完全没有锚定 server span，则回退到代理在 auth 阶段记录的路由（`metadata.user_api_key_request_route`）。

**哪些服务调用会成为 span（`spans.span_role_for_service`）。** LiteLLM 的服务日志层对许多内部函数进行了埋点，但只有一部分是可追踪的工作单元：

- **`DB_CALL`（CLIENT）** —— 对数据存储的出站调用（redis、postgres、`batch_write_to_db`），携带 `db.system.name` / `db.operation.name` 语义约定。
- **`SERVICE`（INTERNAL）** —— 值得单独成 span 的真正内部工作（后台预算/重置任务、pod 锁管理器）。
- **仅指标（无 span）** —— `self`（`track_llm_api_timing` 包装器，与 LLM 调用 span 重复）、`router`（与请求重复）和 `proxy_pre_call`（guardrail 真正的 span 是 `execute_guardrail …`）。这些仍通过各自的钩子将数据送入 Prometheus/Datadog；只是不会进入 trace。`auth` 也不在此列，因为它获得的是一个**实时阶段 span**（见下文）。

Redis span 命名为 `"{service}.{verb} {target}"`（例如 `"redis.get llm_response"`、`"redis.mget auth_objects"`），即 OTel 数据库约定的 `{db.operation.name} {target}` 形式：动词来自缓存方法（`spans._SERVICE_VERB_BY_CALL_TYPE`），目标来自在 `litellm._internal_context.service_target(...)` 中运行该调用的生产者，它是一个键族（key family）（`llm_response`、`auth_objects`、`router_cooldowns`、`router_cooldowns_usage`、`router_usage`、`router_budgets`、`router_session_pins`、`rate_limits`、`model_budgets`、`session_budgets`、`session_iterations`、`sensitive_route_pins`、`prompt_cache_pins`、`prompt_cache_predictions`、`spend_counters`、`config_params`、`daily_report_schedule`），绝不会是单个键。整个 `auth` 阶段运行在 `auth_objects` 之下，因此它触发的每次缓存读取都是 `redis.get auth_objects` / `redis.mget auth_objects`，调用后写回同一批 auth 对象的支出（spend）也是如此。代理钩子或路由策略在其入口处用 `@with_service_target("rate_limits")` 一次性声明自己的族，因此它发出的每次读写（包括辅助函数）都携带该族；响应缓存门面（`Cache.get_cache` / `async_get_cache` / `add_cache` / `async_add_cache` / `async_add_cache_pipeline`）自身开启 `cache.get llm_response` / `cache.set llm_response` 阶段，因此由原生桥接发起的查找与由 `caching_handler.py` 发起的查找一样带有阶段和目标。动词是该方法发出的 Redis 命令（`get`、`mget`、`set`、`sadd`、`incr`、`ttl`、`expire`、`delete`、`rpush`、`lpop`、`scan`、`ping`），因此冷却失败计数器显示为 `redis.incr router_cooldowns`，随后是 `redis.ttl router_cooldowns` / `redis.expire router_cooldowns`。后台生产者以同样方式声明族（`pod_lock`、`budget_reset`、`spend_queue`、`health_check`、`scheduler_queue`、`managed_files`、`mcp_servers` 等），因此一次任务滴答呈现为 `redis.set pod_lock`，而不是光秃秃的 `redis.set`；`tests/unit/test_internal_context.py` 会扫描 `litellm/` 和 `enterprise/` 下调用共享缓存或在请求批处理上声明读写的每个模块（`reserve_redis_batch_reads`、`batch.mget`、`batch.set`、`batch.script`），若有模块未声明族则测试失败，唯一的豁免项是进程本地的 `InMemoryCache` 调用方。批处理操作携带其声明时处于活动状态的族，因此在部署选择之前预备的路由预取（`RoutingPrefetch.arm`）在只发出冷却键时是 `router_cooldowns`，只有用量计数器时是 `router_usage`，两者同处一次 MGET 时是 `router_cooldowns_usage`，无论之后由哪条流水线或独立读取来结算它。携带单一族操作的每请求流水线（`RedisBatch`）命名为 `"redis.pipeline auth_objects"`；携带多个所有者操作的流水线命名为 `"redis.pipeline mixed"`，并在 `litellm.redis.families` 上附带排序后的族列表、在 `litellm.metadata.op_count` 上附带操作计数（整数，绝不字符串化）。集群客户端无法跨槽位使用流水线，因此那里每个批处理操作各自结算，一次对三个 auth 对象的写回呈现为三个具有相同调用方的并行 `redis.set auth_objects` span，而不是一个流水线 span。Redis 缓存层发出的每个 `call_type` 都映射到一个动词，因此 Redis 的 `{service} {call_type}` 回退分支不可达（有测试断言这一点）。Postgres 辅助函数命名为 `postgres.{verb} {table}`（`"postgres.select LiteLLM_VerificationToken"`、`"postgres.update LiteLLM_TeamTable"`、`"postgres.insert LiteLLM_SpendLogs"`）：SQL 动词来自 `model/spans.py` 中的 `_POSTGRES_OPERATION_BY_CALL_TYPE`，当辅助函数只触及一个模型时表名来自该映射，否则来自事件的 `table_name` 元数据（`PrismaClient` 的 CRUD 字面量，或来自 `db_span` 的 `LiteLLM_*` 模型名）。映射中不认识的辅助函数，或表名未解析出来的辅助函数，保留 `"postgres {call_type}"`，因此绝不会出现只命名一半的 `"postgres.select"`；每个 `PrismaClient` CRUD 调用点都传入字面量 `table_name`，单元测试中的静态扫描保证这一点。对于没有生产者包装的原生语句，`_TrackedPrismaEngine` 自身根据 Prisma 载荷命名（`query_raw` 对应 `postgres.select LiteLLM_UserTable`，`postgres.set statement_timeout`，健康探针对应 `postgres.ping`），参见 https://github.com/BerriAI/litellm/pull/44240。动词落在 `db.operation.name` 上，表名落在 `db.collection.name` 上，`"{VERB} {table}"` 落在 `db.query.summary` 上。其他所有非 Redis 服务保留 `"{service} {call_type}"`（`"reset_budget_job reset_budget"`）：采用统一方案 —— 当方法映射到动词时为 `{service}.{verb} {target}`，否则为 `{service} {call_type}`，绝不在名称中放入计数、键或 id。无论哪种情况，原始方法名都保留在 `litellm.service.call_type` 上（以及指标所依据的裸 `call_type`；对 Redis 它同时也是 `db.operation.name`），目标落在 `litellm.service.target` 上，而发出该调用的 litellm 调用链（`_retrieve_from_cache <- _async_get_cache`）作为 `ServiceLoggerPayload.caller` 传到 `litellm.service.caller` 上，其中转发帧（缓存门面、熔断器守卫、批处理重试包装器、原生执行的 `lifecycle`/`streams` 驱动）被跳过，以便它指向真正想要该调用的代码。如果某次调用自身的帧全是转发帧（批处理操作在集群客户端上或 NOSCRIPT 重试时于独立任务中结算），则报告其声明代码捕获并通过 `service_caller(...)` 传递的调用链，绝不会是转发帧，若没有则报告 `unknown`。缓存键本身绝不出现在 span 上：它是无界的，且携带键哈希和会话 id，而 span 已按键族命名。与其他所有 span 一样，它们以**环境**上下文为父级，仅当环境中没有活动 span 时才回退到传入的 `litellm_parent_otel_span`；既无环境父级也无传入父级的后台任务会开启自己的根 trace。

**响应后的工作属于独立的 trace。** 支出跟踪、响应缓存写入和支出计数器递增都在响应已上线之后运行，因此它们不会增加请求的延迟。将它们挂在（已结束的）server span 之下会使请求 trace 延伸到请求本身之后，而查看器显示的正是这个 trace 时长。`context.resolve_service_span_context` 在两种情况下将调用分离出来：它是从响应后阶段记录的（`litellm._internal_context.post_response_phase`，由成功处理器和响应缓存写入任务进入，并被其中衍生的每个任务继承），或者它在已解析的父 span 结束之后才完成。无论哪种情况，它都会开启一条**新的根 trace**，并带有一个指回请求 span 的**span 链接**（OpenTracing 的 `FollowsFrom` 关系；OTel Ruby ActiveJob 和 Sidekiq 埋点的默认 `:link` 传播样式）。阶段检查对流式响应很重要：流结束回调在 ASGI server span 关闭之前运行，因此仅凭结束时间判断会使缓存写入看起来像是请求延迟的一部分。Identity Baggage 仍随行，因此被分离的 span 保留其团队/密钥/用户属性。只有 SDK span 才会分离：被采样丢弃的或远程的 `NonRecordingSpan` 从不记录，但仍是正确的父级。在 server span 之前结束的调用仍保持为子 span，即使其由 `asyncio.create_task` 分派的钩子在响应之后运行。

调用方提供的 `event_metadata` 在进入 span 之前会被**清理**（仅限原始类型，不含活动对象，不含机密/请求头，且有界）—— 参见 `payloads.sanitize_event_metadata`。

**实时阶段 span。** `auth` 在认证期间被包裹在一个真实、活动的 span 中（`logger.phase_span`），因此它触发的数据库查询会嵌套在**其下**，而不是平铺到 server span 上。响应缓存也是如此：查找运行在 `cache.get llm_response` 内部（server span 的子节点，因此其 Redis 读取在因果顺序上位于 `chat {model}` 之前），写入运行在 `cache.set llm_response` 内部。部署选择运行在 `route {model_group}` 内部（`Router.async_get_available_deployment`，是所请求的组，绝不是它选中的部署），因此路由器发出的冷却、用量和模型 id 读取都嵌套在其下、位于 `chat {model}` 之前；该阶段在 Python 中开启，绝不在原生生命周期内部开启。唯一已知的排序限制出现在原生路径（`LITELLM_RUST`）：其生命周期在让出缓存 await 之前就触发调用前日志，因此在那里 `cache.get llm_response` 在 `chat {model}` 之后才开始，而要改变这一点需要原生代码改动，而 `litellm/rust_bridge/AGENTS.md` 禁止这样做。写入运行在响应后阶段，因此该 span 是带链接的根 span，而不是会拉长请求时长的子 span，且它发出的 Redis 写入嵌套在其下，而不是开启第三条 trace（`context.post_response_root`）。Identity Baggage（团队/密钥/用户）在密钥解析后即被植入，因此每个认证后的 span 都继承它；在密钥已知之前运行的 auth 内部数据库查询保持未标记，这是正确的。

**状态。** 成功时 span 的状态保持 `UNSET`（语义约定默认值，与 FastAPI server span 一致）；只有真正的错误才设置 `ERROR`。

- **Server span**（每条 HTTP 路由一个）由 `opentelemetry-instrumentation-fastapi` 包创建。它打上 `http.*` 属性并提取入站的 `traceparent` 请求头。本包**不**创建 server span。它会重命名直通 server span、在其上设置 `litellm.call_id`，并通过 `traceresponse` 响应头将每个被采样的 server span 返回给客户端（`trace_response.py`）。被转发的上游 `traceresponse` 会被保留，当该上游重启了 trace 时，server span 会链接到它。
- **Gen-AI span**（LLM 调用、guardrail、内部服务调用）由本包根据 LiteLLM 的日志回调创建。请求级别的 span 通过捕获的锚点将父级指向 server span；DB/服务 span 以活动 span（环境上下文）为父级，以便嵌套在触发它们的请求阶段之下。

两类 span 共享同一个 `TracerProvider`，因此属于同一条 trace，并通过同一组配置好的导出器导出。FastAPI 中间件只能在应用开始提供服务之前添加，因此应用在导入时就在**没有** provider 的情况下完成埋点 —— 它绑定到 OTel 全局的 `ProxyTracerProvider`。一旦配置（及回调）加载完成，代理就将所选 logger 的 `TracerProvider` 通过 `trace.set_tracer_provider(...)` 发布为全局 provider，server span 随即委托给它。当配置了预设回调（`arize`、`langfuse_otel` 等）时，其 provider 成为全局 provider，因此 server span 也会导出到该后端。

## 请求如何流转

1. **应用创建**（`proxy_server` 导入时）：当开关打开时，`mount.instrument_fastapi_app(app)` 在**不带** provider 的情况下调用 `FastAPIInstrumentor.instrument_app`（应用一旦开始服务，中间件栈就冻结了，因此不能等到启动时再做）。它绑定到 OTel 全局的 `ProxyTracerProvider`。默认排除嘈杂的非 LLM 路由（`mount._DEFAULT_EXCLUDED_ROUTES`）：健康检查（`/health*`）、Prometheus 抓取（`/metrics`）以及静态 UI/文档资源（`/litellm-asset-prefix`、`/_next`、`/ui`、`/swagger`、`/docs`、`/redoc`、`/openapi.json`、favicon、`/.well-known`）—— 这样负载均衡器轮询、指标抓取和静态资源获取就不会淹没 trace。条目按子串匹配，因此 `/metrics` 也会丢弃 `/model/metrics` 管理分析 span。设置 `OTEL_PYTHON_FASTAPI_EXCLUDED_URLS` 可覆盖整个集合（例如设为 `""` 以追踪所有内容，或填入你自己的逗号分隔路径列表）。
2. **启动**（`proxy_server.proxy_startup_event`）：配置（及回调）加载后，复用已注册的预设 `OpenTelemetryV2` logger —— 若未配置预设，则构建一个读取 `OTEL_*` 环境变量的通用 logger —— 并通过 `trace.set_tracer_provider(...)` 将其 `TracerProvider` 发布为 OTel 全局 provider。代理 tracer 随即委托给它，因此 server span 与 gen-ai span 共享一个 provider 和同一条 trace。
3. **请求**：FastAPI 埋点启动 server span，并使其成为请求任务的活动上下文。代理首次调用 V2 logger（`create_litellm_proxy_request_started_span`，位于 auth 边界）时**将其捕获为请求锚点**（`set_request_root_span`），因此之后每个请求级别的 span 都有稳定的显式父级，而不受其发出时哪个 span 处于活动状态影响。
4. **LLM 调用 span（在边界处诞生）**：`OpenTelemetryV2.log_pre_api_call` 在请求任务中同步运行，恰在上游调用之前，**开启** LLM 调用 span，其父级为锚定的 server span（`resolve_request_span_context`）。开启的 span 保存在一个以 `litellm_call_id` 为键的有界缓存中（这是回调 kwargs 在 `pre_call` 和关闭时都携带的原始类型值），因此不会有活动的 `Span` 对象穿过 `litellm_params` 元数据字典。要让边界钩子触发，logger 必须注册进 `litellm.input_callback` —— 即 `Logging.pre_call` 遍历的那个列表。之后的异步成功/失败回调负责**关闭**它：它从带类型的 `standard_logging_object` 构建 `LLMCallSpanData`（词元用量和成本直到此时才计算出来），打上属性、设置状态并结束 span。同步回调是空操作（关闭仅限异步）。当 `pre_call` 在请求任务之外运行时 —— 例如由线程池驱动的仅同步 provider，contextvar（以及锚点）不会随之传递 —— 那里看不到父级，因此创建操作被**延迟**到异步回调，其工作上下文在入队时已从请求任务复制，因而仍携带锚点。延迟创建的 span 从 provider 交接点（`api_call_start_time`）开始，而不是从日志对象的创建时间开始，因此它界定的是 provider 尝试的时长，而非整个请求。**直通**端点同样在请求任务中调用 `logging_obj.pre_call`，然后从一个脱离的 `asyncio.create_task` 中关闭；锚点（而非此时已不活动的 server span）使其 LLM 调用 span 留在请求的 trace 中。`pre_call` 是 litellm 通用的"记录尝试"钩子，因此它也会为合成的代理门禁错误日志（auth/限流拒绝）触发；这些日志携带 `LITELLM_LOGGING_NO_UPSTREAM_LLM_CALL` 并被跳过，因此未到达 provider 就被拒绝的请求不会产生幽灵 CLIENT span。
5. **Guardrail / 服务**：调用后钩子和钩子服务以相同方式发出 guardrail span 和服务 span —— 带类型数据 → 引擎 → span。服务 span（Redis/Postgres）由 `litellm/_service_logger.py` 分派，它识别 V2 的 `OpenTelemetryV2` logger（一个普通的 `CustomLogger`，而非旧版 `OpenTelemetry` 的子类）。它将每次服务调用交给该 logger —— 包括没有父 span 的调用 —— 由 V2 适配器决定角色（`DB_CALL` 还是 `SERVICE`）、父级（环境 → 传入 → 根），以及该调用是可追踪操作还是仅指标的 ping。Guardrail span 数据由带类型、与提供商无关的 `StandardLoggingGuardrailInformation` 构建 —— 不假设任何单一提供商的字段结构。
6. **导出**：每个 span 结束后交给 provider 的 span 处理器，由它们导出到配置的后端（OTLP、控制台、内存等）。

## 组件

### 真值来源（`model/`，不导入 OpenTelemetry）

这些模块定义 span 的结构，但不依赖 OTel SDK，因此可以在任何地方导入。它们位于 [`model/`](../../litellm/integrations/otel/model)，并构成一个封闭集合 —— 其中没有任何代码向外部导入：

- [`semconv.py`](../../litellm/integrations/otel/model/semconv.py) —— 属性键常量（`gen_ai.*`、`http.*`、`litellm.*`）、GenAI 操作/提供商枚举，以及将 LiteLLM 提供商/调用类型字符串映射到约定值的函数。
- [`spans.py`](../../litellm/integrations/otel/model/spans.py) —— span 注册表：每种 span 角色、其 OTel span 类型、在层级中的位置，以及名称构建器。
- [`payloads.py`](../../litellm/integrations/otel/model/payloads.py) —— 冻结的 dataclass（`LLMCallSpanData`、`GuardrailSpanData`、`ServiceSpanData` 等），通过 `from_*` 类方法从异构日志载荷构建。
- [`config.py`](../../litellm/integrations/otel/model/config.py) —— `OpenTelemetryV2Config`，一个读取 `OTEL_*` / `LITELLM_OTEL_*` 环境变量的 pydantic-settings 模型，外加功能开关。`capture_span_content` 控制是否允许将提示/响应正文写为 span 属性；默认**关闭**（`no_content`）。团队或密钥可以通过 `capture_message_content` 按 OTel v2 目的地覆盖全局模式；省略的值遵循代理自身针对该后端的回调设置，否则遵循全局模式。Baggage 允许列表是可配置的，而非硬编码：设置环境变量 `LITELLM_OTEL_BAGGAGE_PROMOTED_KEYS` / `LITELLM_OTEL_BAGGAGE_METADATA_KEYS` / `LITELLM_OTEL_BAGGAGE_TEAM_METADATA_KEYS`（逗号分隔），或在 `config.yaml` 的 `callback_settings.otel` 下设置 `baggage_promoted_keys` / `baggage_metadata_keys` / `baggage_team_metadata_keys`（YAML 列表）—— 后者通过 logger 构造函数的 kwargs 进入配置。`baggage_team_metadata_keys` 默认为空，因此在每个子键被显式加入允许列表之前，团队的任何自由格式元数据都不会被提升。`excluded_services` 会对密钥/团队的 `callback_vars` 目的地屏蔽数据存储 span，而运维人员自己的导出器仍保留这些 span：设置 `LITELLM_OTEL_EXCLUDED_SERVICES`（逗号分隔）或 `callback_settings.otel` 下的 `excluded_services`（YAML 列表），命名要屏蔽的数据存储服务（`redis`、`postgres`、`batch_write_to_db`、`redis_*`，或其 `db.system.name` 写法 `redis` / `postgresql`）。未知的全局名称会记录为错误并忽略。团队和密钥的回调值在保存时校验，无效值会被拒绝。当 span 的 `db.system.name` / `db.system` 属性位于该集合中时，该 span 被屏蔽，因此请求根 span、auth、guardrail 和模型 span 永远不会被排除。团队和密钥目的地可以通过其自身 `callback_vars` 中的 `excluded_services` 替换全局集合；`"none"` 表示不排除任何数据存储 span，省略的值则遵循全局集合。这些目的地覆盖要求 OTel v2，且仅在 `langfuse_otel`、`arize`、`weave_otel` 和 `newrelic` 回调上接受。
- [`baggage.py`](../../litellm/integrations/otel/model/baggage.py) —— 对哪些请求身份值被提升进 Baggage（以便子 span 继承）、以哪些属性键提升的唯一定义。
- [`utils.py`](../../litellm/integrations/otel/model/utils.py) —— 值强制转换、JSON 序列化和提取器表应用，全包共享。

### 引擎

- [`emitter.py`](../../litellm/integrations/otel/emitter.py) —— `SpanEmitter.emit(role, data)`：去重 → 启动 span → 运行映射器链打上属性 → 设置状态 → 结束。它不拥有任何属性键。去重集合（用于合并同一请求的同步+异步触发）是有界 LRU，因此不会无限增长。
- [`mappers/`](../../litellm/integrations/otel/mappers) —— 每个映射器将带类型的 span 数据转换为扁平的 `{属性键: 值}` 字典。它们可以组合：在配置中列出多个映射器名称，会将多套属性词汇叠加到同一个 span 上。
  - `genai` —— 规范的 OpenTelemetry GenAI 词汇，始终存在。
  - `legacy` —— 一套额外词汇，使用较早的 semconv-ai / Traceloop 属性键名，供读取这些键名的后端使用。
  - `openinference`、`langfuse`、`weave`、`langtrace` —— 厂商词汇。
  - `resolve_mappers(names)` 将配置中的名称转换为映射器实例。

### 管道（`plumbing/`）

OTel SDK 的接线代码。这里的一切只导入 `model/` 和彼此；位于 [`plumbing/`](../../litellm/integrations/otel/plumbing)：

- [`providers.py`](../../litellm/integrations/otel/plumbing/providers.py) —— 构建 `TracerProvider`、其导出器（根据 `ExporterSpec`）以及将允许列表中的 Baggage 条目复制到每个 span 上的 span 处理器。`register_exporter_factory(kind, factory)` 让预设能够提供自定义导出器 `kind`（例如惰性获取认证令牌的导出器），而无需将该模块与任何厂商耦合。
- [`context.py`](../../litellm/integrations/otel/plumbing/context.py) —— trace 上下文和 Baggage 的读写辅助函数。
- [`routing.py`](../../litellm/integrations/otel/plumbing/routing.py) —— `TenantTracerCache`：当请求携带团队/密钥作用域的厂商凭据时，将其 span 通过以凭据为键的 `TracerProvider` 路由，从而让一个 logger 服务多个租户。该缓存是有界 LRU，会刷新并关闭被驱逐的 provider，因为键来自请求提供的凭据，不能无限增长（或泄漏线程）。
- [`metrics.py`](../../litellm/integrations/otel/plumbing/metrics.py) —— GenAI 客户端指标工具。六个 `gen_ai.client.*` 直方图通过 `providers.resolve_meter_provider` 解析的 meter 记录：注入的 provider 优先（测试/依赖注入），否则复用运维人员全局配置的 `MeterProvider`，以便其 reader/exporter 与 server 指标一同接收这些指标；只有在未设置任何 provider 时才构建并注册一个全局 provider（与 V2 拥有 trace 导出的方式一致）。**失败**的调用同样记录 `gen_ai.client.operation.duration`，并携带语义约定的 `error.type`（映射后的提供商异常类名），从而该直方图覆盖全部流量，可据此构建失败率面板；其余五个工具描述的是已完成的生成，会被跳过而非填入伪造的零值。`error.type` 在基数过滤之后打上，因此 `otel.attributes` 列表无法将失败序列重新合并回成功序列。代理门禁拒绝（auth / 限流）不记录任何指标，原因与它不产生 span 相同：没有发生上游调用。两条路径都会在运维人员自己的 `otel.attributes` 过滤器运行之前，将属性数量限制在 `METRIC_ATTRIBUTE_CEILING` 以内，因此该过滤器只能缩小集合，绝不能放大。这个上限使序列数量受限于部署自身的密钥/团队/用户/部署数量，而非其流量：每个请求都会变化的标签值会为每个请求生成一条时间序列，这在托管后端既按请求计费，又会留下无法聚合的直方图。因此客户端提供和每请求的元数据（`requester_metadata`、`spend_logs_metadata`、`user_api_key_end_user_id`、`requester_ip_address`）不具备指标资格，只保留在 span 上（那里基数不产生成本），而 `hidden_params` 标签仅携带 `model_id`，即按部署维度面板所关联的部署标识。`api_base` 虽指向同一部署，但被排除，因为它是一个有文档记录的按调用参数，在 SDK 使用中由调用方选择。由于共享校验器接受所有 span 属性名，当过滤器指定了一个不具备指标资格的属性名时，会在过滤器解析时记录一次警告，而不是静默地完全不发出该属性。
- [`events.py`](../../litellm/integrations/otel/plumbing/events.py) —— GenAI 客户端事件。由 `enable_events`（`LITELLM_OTEL_INTEGRATION_ENABLE_EVENTS`）控制，失败的 LLM 调用会在 WARN 级别记录语义约定的 `gen_ai.client.operation.exception` 日志事件，携带 `exception.type` / `exception.message` / `exception.stacktrace`，并通过 trace 和 span id 与失败的 span 关联。`LoggerProvider` 的解析方式与 meter provider 类似，但显式的全局 `NoOpLoggerProvider` 是运维人员的退出选项，此时根本不会构建记录器。已弃用的 `error.*` span 属性和 `exception` span 事件仍由 emitter 打上，以保持向后兼容。

### 适配器

- [`logger.py`](../../litellm/integrations/otel/logger.py) —— `OpenTelemetryV2`，一个 `CustomLogger`，将 LiteLLM 的日志回调转换为带类型的 span 数据并交给引擎。LLM 调用 span 在 `log_pre_api_call` 边界开启（通过环境上下文将父级指向活动的 server span），并在异步成功/失败回调中关闭；开启的 span 保存在以 `litellm_call_id` 为键的有界缓存中，绝不穿过元数据字典。该 logger 将自身注册进 `litellm.input_callback`，使 `Logging.pre_call` 触发边界钩子。
- [`mount.py`](../../litellm/integrations/otel/mount.py) —— `instrument_fastapi_app(app)`，唯一挂载 `opentelemetry-instrumentation-fastapi` 以获取 SERVER span 的调用点。它负责健康检查排除默认值（`OTEL_PYTHON_FASTAPI_EXCLUDED_URLS`）和直通 span 命名钩子（`PASSTHROUGH_PREFIXES`），使 `proxy_server` 不包含任何 OTel 细节。当开关关闭或埋点包不存在时，它是安全的空操作；必须在应用创建时调用（应用一旦开始服务，中间件栈即冻结）。

### 预设

- [`presets/`](../../litellm/integrations/otel/presets) —— 每个预设读取某个集成的环境变量，返回一个 `OpenTelemetryV2Config`（导出目的地 + 映射器词汇 + 资源属性）。`PRESET_BY_CALLBACK` 将回调名（`"arize"`、`"langfuse_otel"` 等）映射到其预设。支持团队/密钥作用域凭据的集成还提供按请求的 OTLP 请求头构建器（`DYNAMIC_HEADERS_BY_CALLBACK`）。预设在构建时**不**执行任何网络 I/O：例如 AgentOps 在首次导出时（在 `BatchSpanProcessor` 工作线程中）于自定义导出器内惰性签发其 JWT，绝不在事件循环上签发。当构建某个预设时已有另一个 `OpenTelemetryV2` logger 被注册（例如某个密钥或团队的 `logging` 条目指定了 `arize`，而运维人员同时配置了 `otel`），该预设只保留自身贡献的导出器：已注册的 logger 已经将所有调用投递到运维人员的收集器，若再复制一份基础导出器会使每个 `chat` span 在那里被导出两次。不贡献自身导出器的预设（Langtrace 只是叠加在运维人员收集器上的映射器）则保留基础导出器，因为它没有可替换的东西。

## 扩展

- **为某个后端新增属性词汇**：在 `mappers/` 中添加一个映射器（一个带有 `map(data) -> AttributeMap` 方法的类，通常由 `键 -> 提取器` 表构建），并将其注册到 `mappers/__init__._PLAIN_MAPPERS`。如果它按索引逐一展开声明的工具定义，则改为注册到 `_TOOL_DEFINITION_MAPPERS`，并在其构造函数中接收共享的属性预算，使该族在整个 span 范围内有界，而不是按词汇分别计算。
- **新增集成**：在 `presets/` 中添加一个返回 `OpenTelemetryV2Config` 的预设，并将其注册到 `presets/__init__.PRESET_BY_CALLBACK`。如果它支持动态凭据，则在 `DYNAMIC_HEADERS_BY_CALLBACK` 中添加请求头构建器。
- **新增 span 类型**：在 `spans.py` 中添加一个角色（注册表条目 + 名称构建器）、在 `payloads.py` 中添加一个载荷 dataclass，并在相关映射器中添加分支。
