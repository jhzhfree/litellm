# e2e 测试框架约定

在 `tests/e2e/` 下编写测试的代码风格规则。测试框架已经封装好了底层管道。你的职责是特定于功能的行为，而不是重新发明它。关于一个完整测试必须做什么（生命周期契约、断言记录的状态和强制执行的行为）以及如何运行套件，请参见本目录中的 `CONTRIBUTING.md`。全仓库范围的约定见根目录的 `AGENTS.md`

## 什么样的测试算好

只测试真实提供商能证明的东西。如果脚本化的上游就能成立，那它属于 `tests/integration`

```python
def test_pre_call_masks_pii_on_chat_completions(self, client: GuardrailsClient, resources: ResourceManager, scoped_key: str) -> None:
    name = f"e2e-presidio-pre-chat-{unique_marker()}"
    _register_presidio(client, resources, name=name)
    email = _fake_email()
    _assert_eventually_masked(
        lambda: client.chat(scoped_key, MODEL, _pii_prompt(unique_marker(), email), guardrails=[name], max_tokens=128),
        _first_content,
        email=email,
    )
```

每次运行使用标记，这样遗留的护栏无法通过它。创建时使用 `resources.defer(...)`，这样即使断言失败也会拆卸。断言调用方收到的内容

## 放在哪里

按客户会称呼的表面来分类：`guardrails`、`llm_translation`、`management`。变更检查延后处理。它需要凭据

## 套件目录

`tests/e2e/` 下的每个子目录都是一个套件，作用域限定为某个端点族或行为领域。如果添加新文件夹，必须在此处添加一行说明其中应放哪类测试，以保持布局自描述。`gateway/` 是例外：它只存放代理配置，从不包含测试

- `migrations/` - 隔离的 Docker 启动、并发迁移、崩溃恢复以及旧版数据库兼容性。CircleCI 的迁移工作流启用 `LITELLM_MIGRATION_TESTS=1`。这些测试拥有自己的代理容器和数据库，因此不使用共享的代理预检或共享的数据库清理

- `llm_translation/` - Azure 实时翻译被明确跳过，等待对间歇性缺失转录的调查，且仍不具备资格。OpenAI 翻译和其他 Azure 实时用例保持启用。LLM 端点和提供商翻译行为：透传、自定义定价、OCR，以及非 chat 推理端点（`/v1/responses`、`/v1/messages`、`/embeddings`、`/v1/rerank`、`/v1/audio/speech`、`/v1/images/generations`），每个都针对测试通过 `/model/new` 创建并在拆卸时删除的部署
- `access_control/` - 网关的授权和错误形态契约：按密钥的模型允许列表、路由组权限（`allowed_routes`）以及未知模型校验
- `embeddings/` - 跨提供商的 `/embeddings` 端点
- `batches/` - `/batches` 端点。GovCloud 的批次覆盖被明确跳过，直到其基础设施就绪。其他缺失的凭据和提供商错误仍然是失败
- `realtime/` - 实时 websocket 会话，包括 pipecat 音频路径
- `quota_management/` - 配额强制执行和计费，每个行为一个子文件夹：`ratelimit/`（rpm/tpm 拦截、窗口重置、真实流量上的节奏请求头）、`budgets/`（预算定义、强制执行和重置窗口：密钥、团队、标签、软预算、多窗口）以及 `spend_tracking/`（支出日志和 `/spend/*` 上的成本归属）
- `management/` - 密钥/团队/用户/组织管理路由：通过 info 路由验证创建/更新/删除的持久化、团队成员关系，以及仅限 LLM 的密钥路由拒绝（API 表面，不是 Playwright）
- `a2a/` - A2A（agent-to-agent）表面：通过 `/v1/agents` 进行管理注册、由代理置于前端的 `/.well-known/agent-card.json` 卡片发现，以及 JSON-RPC `message/send` 调用，驱动由 litellm 补全桥接（真实提供商）支撑的智能体，并断言协议版本规范化（0.3 与 1.0）
- `mcp/` - 通过 api_key 认证针对真实 Datadog 远程 MCP 服务器的 MCP 服务器表面（见下文「MCP 套件：仅真实 Datadog」）。语义工具过滤测试会打开一个代理全局设置，因此它被标记为 `proxy_wide_config`，并在主运行之后于重新部署的 managed-files 堆栈上运行，绝不与主运行相邻
- `logging/` - 日志集成的投递（datadog 等）
- `security/` - 机密处理和日志泄漏防护
- `router/` - 路由和可靠性行为（回退、冷却）
- `perf/` - 性能类别测试，保持在主套件之外：吞吐量/负载 SLO 测试与功能性 e2e 是不同类别的测试（由方差驱动，历史上不稳定），在作为独立管道重新实现之前（LIT-5163）都位于此套件之外。不要添加在默认收集范围内运行的真实负载测试。这里存放的内容：每周会话异常测试（`test_weekly_session_anomaly_e2e.py`，针对真实提供商运行 Claude Code 形状的多轮会话，对错误率、缓存读/写、轮次耗时和支出设有上限，标记为 `weekly`，除非设置 `E2E_WEEKLY_ANOMALY` 否则被取消选择，由于每周工作流从未有过可用的 Bedrock 凭据，因此手动运行），Redis 混沌测试（`test_redis_chaos_e2e.py`，对 mock 部署执行 locust 负载，在 `/chat/completions` 和 `/v1/messages` 之间轮询分配，每个模拟用户一个端点，在运行中途对代理的 Redis 执行 `CLIENT PAUSE ALL` 以模拟其彻底宕机，断言每个端点上失败请求为零，将 RSS 和每请求 CPU 作为与同一次运行健康阶段相比的比率来预算，并将 p50/p90/p99 延迟和每请求日志字节数保持在固定上限（比率无法约束这两项：断开的断路器会跳过 Redis 而不是等待它，因此混沌阶段的测量可能比基线更廉价，但实际上仍远慢于用户应看到的水平），需要从 `gateway/redis_chaos_ci_config.yml` 在同一主机上启动代理并设置 `E2E_PROXY_PID` 和 `E2E_PROXY_LOG`，标记为 `redis_chaos`，除非设置 `E2E_PERF_TESTS` 否则被取消选择，并像 `perf/` 的其他部分一样被排除在按 PR 的选择器之外，由 `.github/workflows/test-e2e-redis-chaos.yml` 以及 project-releaser 中的 Buildkite `e2e-redis-chaos` 步骤驱动，后者在一个 pod 中将代理、Postgres 和 Valkey 与 pytest 同址运行并设置选择开关）。内存测试（`test_reliability_memory_e2e.py`，由 perf 通道在其自己的全新堆栈上运行：在收集时、任何测试流量之前读取的每个 worker 的 RSS 必须低于固定的空闲预算，这是对像 v1.100.x 那样空闲时接近 pod 限制的 DB 支持启动的检查，以及数百次带重试和回退的失败请求在测量批次内不得使代理 RSS 增长超过宽松上限，这是对 v1.100.0 retry-breadcrumb 泄漏的检查）。新的 perf 测试也放在这里，标记为 `perf`，受同样的 `E2E_PERF_TESTS` 选择开关控制。perf 用例（`test_perf_cases.py`，`perf/cases/` 中每个模块一个 `PerformanceTestCase`，无 `_e2e` 后缀）是请求性能测试运行。一个用例指明网关部署时的配置（模型组和护栏，写在网关配置中：通道中 project-releaser perf helm values 的 `proxy_config` 块，本地为 `gateway/perf_ci_config.yml`，每个部署的 mock 旋钮放在 `x-mock-knobs` 额外请求头中，以便模型 ID 是真实 ID，如 `gpt-6-luna` 和 `anthropic.claude-sonnet-5`），并列出测试创建和发送的内容：团队、Keycloak JWT 用户、虚拟密钥、`RequestShape`（来自 `perf/setup/corpus/` 的编码智能体会话，其输入词元大小按请求从该形状的范围中抽取，带或不带工具，以及输出上限）、一个 `Traffic` 计划（种子、rps、请求数、端点、形状和流比例，或者一个在运行中逐步提高速率的 `Ramp`，用 `ramped()` 构建，其计划携带每个请求的发送秒数，其运行报告 `sustained_rps`，即 pod 保持住的最后一个阶梯，在 `perf/setup/ramp.py` 中评分，每个阶梯的延迟、完成率、非 200 响应、每请求 CPU、Redis 延迟和 Postgres 连接数都从采样器带时间戳的 `Series`（`perf/setup/series.py`）中裁切到该阶梯的窗口，并作为 `perf_ramp_step_<rps>_<reading>` JUnit 属性输出给仪表盘）以及 `Limit`（一个指标在某个百分位上低于某个上限，或对于 `sustained_rps` 高于某个下限）。基础设施部分位于 `perf/setup/`：`provision.py` 检查已部署的配置与用例匹配并构建调用方，`plan.py` 根据种子抽取请求列表，`run.py` 从单独的 Locust 进程（`locustfile.py`）重放它，后者在发送前构造每个请求体，并记录每个请求的状态、请求头、首字节、首词元和总耗时，`observe.py` 将所有这些与 mock 收到的内容以及 worker 的 RSS 结合起来，为每个 `Limit` 评分。限制关注的是调用方看到的内容和网关付出的代价：每个未被拦截的请求都是 200（`unexpected_status_count`），网关在 p50 和 p99 上每请求增加的秒数（`gateway_added_seconds`，对流式则是到首词元），客户端在 p50 和 p99 上到流的首词元的时间（`time_to_first_token_seconds`，包含 mock 延迟），worker 内存增长（`memory_growth_megabytes`），以及一个请求在被转发之前等待的 Postgres 语句和 Redis 命令（`postgres_calls_per_request`、`redis_calls_per_request`：认证和路由读取、限流器脚本），网关在响应之后或定时器上执行的工作（支出写入、每日聚合、配置重载）单独报告为 `postgres_background_calls_per_request` 和 `redis_background_calls_per_request`；以及网关自身报告的相同开销，从每个请求的 `x-litellm-overhead-duration-ms` 请求头读取（`litellm_overhead_seconds`，与 `gateway_added_seconds` 相邻门控，是对同一事物的外部读数，因此两者可以一起制图），以及网关自身从 `x-litellm-response-duration-ms` 得到的端到端耗时（`litellm_response_seconds`），在运行前后从 `/metrics` 抓取（`telemetry.py`，`prometheus_redis_latency_mean_seconds`）得到的网关 `litellm_redis_latency` 直方图的运行均值，以及数据库自身对此次运行的视图，来自同一批 `pg_stat_statements` 行和每秒一次的 `pg_stat_activity` 采样：每墙钟秒的执行秒数（`postgres_active_sessions`，即 RDS 报告为 DB 负载的平均活动会话数）、最慢语句的均值（`postgres_slowest_statement_seconds`，在详情中命名）以及峰值客户端连接数（`postgres_peak_connections`），每项都低于根据最初几次本地运行设定的上限，一旦该通道有了十次运行的基线就应重新调优；`datastore.py` 在运行前后读取 `pg_stat_statements`，并在运行期间保持一个 Redis `MONITOR` 连接，按动词和表对每条语句、按键对每条命令进行排序，运行输出按桶列出排名靠前的语句和命令，这样失败的运行会指出增长的是什么。请求体、护栏调用或支出行是否正确仅作为诊断打印，绝不作为限制，那是功能套件的职责。提供商和护栏是 `perf/setup/mocks/` 中的进程外服务器（`server.py openai|anthropic|bedrock|guardrail`，各自以该提供商的线上格式根据请求生成回复，大小由提示和输出上限决定，在提供工具时返回工具调用，先等待用例的 `mock_latency`，请求日志位于 `/mock/requests` 和 `/mock/calls`），网关配置和测试都通过 `E2E_PERF_MOCK_*_URL` 访问它们。添加一个 perf 测试就是在 `perf/cases/` 中添加一个带 `CASE` 的模块；新的部署或护栏是配置变更；新指标是 `Metric` 中的一个名称加上 `observe.observe` 中的一个分支
- `other/` - 对于还没有归属的 `other.*` 注册表集群的收容套件：主密钥认证门、JWT 认证（由真实 Keycloak 领域签发的访问令牌，`idp.py` 加上 `idp_realm.json`，代理的 `JWT_PUBLIC_KEY_URL` 指向其 JWKS，启动命令和配置块见 CONTRIBUTING.md），以及进程生命周期健康探针（存活性、公开就绪性、带认证的就绪性诊断）。当某个集群足够大/稳定时，将其提升为独立套件
- `secret_manager/` - 网关的 `key_management_system` 针对真实密钥管理器：从其中解析部署密钥（`os.environ/<name>`，其中 name 只存在于管理器中），以及向其中写入和删除虚拟密钥。这些测试与后端无关，每个后端是独立的通道，因为该设置是代理全局的：`E2E_SECRET_MANAGER=<system>` 选择加入并从 `secret_backends.BACKENDS` 挑选后端，代理从 `gateway/secret_manager_<system>_ci_config.yml` 针对真实管理器启动，测试通过后端自己的 `SecretStore`（`secret_store_<system>.py`）访问该管理器。需要并非每个后端都支持的功能的测试带有 `requires_capability(...)`，并在缺少该功能的通道上被取消选择。`secret_manager/backend.sh up <system>` 在 Docker 中运行一个后端并写入代理和测试的环境变量。标记为 `secret_manager`，除非设置 `E2E_SECRET_MANAGER` 否则被取消选择，并保持在按 PR 的选择器之外。目前的后端：`hashicorp_vault` 和 `cyberark`（CyberArk Conjur 不支持删除，因此删除测试仅限 Vault）
- `gateway/` - 仅代理配置（`litellm-config.yml`）。无测试
- `claude_code/` - Claude Code 兼容性矩阵：针对代理驱动真实的 `claude` CLI（和 HTTP 探针），覆盖每个功能 × 提供商单元格，通过 `compat_result` fixture 报告带标签的联合类型结果。自带 driver/builder/publisher，由 `tests/e2e_harness/claude_code/` 覆盖。HTTP 探针使用共享传输（`ProxyClient.count_tokens` / `ProxyClient.messages`）。驱动 CLI 的路径保持定制。`pr_gate_version_resolver.py` 只转发到 `cli_harness/npm_version_resolver.py`，因为 Buildkite runner 镜像仍走该路径并在没有它的情况下安装 @latest
- `cli_harness/` - 无测试，只有所有驱动真实编码智能体 CLI 的套件共享的管道：`npm_version_resolver.py` 选择要安装的 CLI 版本（至少发布三天的、最新的 npm 版本，由 CI 以 `python tests/e2e/cli_harness/npm_version_resolver.py <npm package>` 运行，仅使用标准库），`lockdown.py` 为 CLI 子进程提供允许列表内的环境变量和一个全新的空 HOME，使其永远看不到 runner 的凭据或 dotfile，`rate_limiter.py` 是按上游的跨进程令牌桶，使并行的 CLI 运行保持在一个请求速率之下。由 `tests/e2e_harness/cli_harness/` 覆盖。只有一个 CLI 套件需要的代码留在该套件内
- `codex/` - Codex 兼容性套件：通过网关驱动真实的 `codex exec --json` CLI，每行一个类（命令往返、使用 patch 工具编辑文件、一个长会话逐条命令地跟随一串文件、自动压缩，其中 Codex 读取一个随机值、通过网关压缩，并在文件被删除后被要求给出该值，以及一个 MCP 工具，其中 Codex 调用 `mcp_server.py` 的工具，这是一个 stdio MCP 服务器，测试通过 `add_mcp_server` 交给它，在首轮和恢复的轮次上，以及一个子智能体，其中 Codex 的多智能体 v2 把一个随机密码交给一个 helper 作为其任务，并关闭 shell 工具，使 helper 只能从任务中获知它，helper 自己的最终回复从其 rollout 中读取），每行针对 `setups.py` 中的 `SETUPS` 参数化，每个设置一个 `pytest.param`（GPT on Bedrock Mantle、Bedrock Runtime、Azure OpenAI 和 OpenAI，加上 Claude on Bedrock）。某一行中某个设置因已知 bug 损坏时，通过 `with_expected_failure(<setup id>, reason=...)` 参数化，即 `SETUPS` 对该设置加上严格 xfail。`setup` fixture 通过 `/model/new` 以新名称注册该设置的部署，`codex` fixture 制作一个限定于它的密钥，两者都在拆卸时删除。`harness.py` 为每个测试提供一个一次性的 HOME 和 CODEX_HOME，其 `config.toml` 将自定义 `responses` 提供商指向网关，并让 Codex 从网关的 `/v1/models` 读取其模型列表（提供商上的 `model_catalog_url`），开启沙箱（`workspace-write`）并关闭审批，且在 `cli_harness` 的环境锁定和限流器下运行 CLI。`run.py` 将 JSONL 事件读入 `CodexRun`：命令及其输出、打过补丁的文件、MCP 工具调用及其返回的文本、最后一条智能体消息作为 `answer`、用量和错误，其中错误的 `status_code` 使套件的 5xx 重跑规则能够捕获 Codex 放弃的轮次。`codex exec --json` 在 Codex 压缩时不打印任何内容，因此 `rollout.py` 从 CODEX_HOME/sessions 下线程的 rollout 文件中读取压缩，当替换后的历史保留了提供商的 `compaction` 条目时，该压缩是远程的。`subagents` 从各自的 rollout 中读取一个线程派生出的子智能体，其 `session_meta` 将该线程命名为其父级，每个子智能体带有其最终回复以及它是否 fork 了父对话（`forked_from_id`），这样子智能体行可以拒绝一个在继承历史而非其任务中看到密码的 helper。`exec` 接受 `enable` 和 `disable`，即它作为 `--enable` 和 `--disable` 传递的 Codex 功能名。`exec` 和 `resume` 接受 `compact_after_tokens`，它强制 Codex 在网关提供商上进行远程压缩（通过 `/v1/responses` 的 `compaction_trigger` 条目，否则 Codex 只对 OpenAI 和 Azure 走该路径），并在上下文增长超过该词元数后压缩一次。测试通过一个模型只能经由网关获知的随机值来通过，绝不以模型的措辞或它键入的确切命令为准。它需要 PATH 上有 `codex`，否则失败。由 `tests/e2e_harness/codex/` 覆盖
- `ui/` - Admin UI 浏览器套件：用 TypeScript 编写的 Playwright，驱动由 4000 端口上真实代理提供服务的仪表盘（已播种 postgres + mock LLM 上游，见其 `run_e2e.sh`）。它是一个自带 lockfile 的独立 npm 包，不使用 Python 测试框架、pytest 标记或共享传输。本文件中的 Python 规则（类型化模型、`Result` 联合类型、basedpyright 零错误门）在其中不适用。它唯一的 Python 文件 `fixtures/mock_llm_server/server.py` 通过根 `pyrightconfig.json` 被排除在 e2e basedpyright 检查之外。其规范遵循仪表盘的规则，即不测试 shadcn 和 Base UI 已经保证的内容，见 `ui/litellm-dashboard/AGENTS.md`

## MCP 套件：仅真实 Datadog

`tests/e2e/mcp/` 下的每个测试都必须针对真实 Datadog 远程 MCP 服务器验证代理。不要为此套件添加 compose 服务、FastMCP fixture、mock 上游或任何其他伪造的 MCP 宿主

- 通过 `tests/e2e/mcp/datadog_mcp.py` 中的 `register_datadog_mcp` 注册（如果你需要同一 Datadog 端点的不同 `toolsets=` / `allowed_tools` 切片，则扩展该辅助函数）。它会 POST `/v1/mcp/server`，带上 `url=datadog_mcp_url(...)` 以及来自进程环境的静态请求头 `DD-API-KEY` / `DD-APPLICATION-KEY`
- 认证使用 Datadog 文档化的 CI/请求头路径，而不是浏览器 OAuth 授权/令牌流程。当 `DD_API_KEY` 或 `DD_APP_KEY` 缺失时硬失败（`assert_dd_mcp_creds`）。绝不要因为缺少伪造的上游而跳过
- 优先调用能证明产品路径的真实 Datadog 工具（例如用于列表/调用和权限拒绝的 `search_datadog_logs`）。当你需要一条工具能找到的日志时，在聊天补全中植入一个唯一标记（`e2e-datadog-mcp-*`）。当投递很重要时，用 conftest 中的 `dd_logs` 双重读取
- 通过 `resources.defer` 删除 MCP 服务器（以及任何密钥），与其他所有套件的拆卸方式相同
- 如果新的 MCP 行为无法用 Datadog 的工具表面覆盖，请在 PR 中说明并在发明另一个上游之前获得同意。默认始终是 Datadog
- 网关管理的 OAuth（授权/令牌流程和按用户存储的令牌）不在此范围内，因为 Datadog 只接受静态请求头。这些流程是针对自有授权服务器替身的集成测试，位于 `tests/integration/mcp/test_mcp_oauth_flows.py`，以及针对使用调用方存储令牌调用工具的聊天补全的 `tests/integration/security/test_mcp_slots.py` 的 F2-chat 用例。不要添加需要保存浏览器登录的第三方 OAuth 上游

## 把模式落实到类中

将一个功能的用例保持在同一个类内，这样文件读起来就像该功能在生产中如何表现的规范。类名说明被测对象。每个方法是一种行为。把它当作记录契约，大致意图如下

```python
# pseudo-code to convey intent, not the real API
class TestPromptCompression:
    def test_prompt_compression_add_to_virtual_key(self):
        new_key = self.resources.create_key(user_id, compression=True)  # turn the feature on
        resources._defer(new_key)  # queue key deletion

    def test_prompt_compression_accumulate_spend(self, key_id, user_id):
        for _ in range(10):
            response = self.resources.proxy.post("gemini-2.5-flash", key_id, user_id)
        compressed_value = ...
        assert response.cost == compressed_value  # the cost was actually reduced
```

这段代码片段只传达意图。你实际编写的内容使用真实的测试框架：你的套件的 `client` fixture、用于自动删除密钥的 `scoped_key` fixture、`models.py` 中类型化的 pydantic 请求体，以及对带标签联合类型结果使用 `unwrap(...)`。`tests/e2e/llm_translation/test_custom_pricing_e2e.py` 是要照抄的参考。它创建一个限定范围的密钥，驱动一次真实的 gemini 调用，轮询 `/spend/logs` 直到截止时间为成本明细行，然后断言输入和输出成本与配置的自定义费率匹配，并且兄弟部署保持其自己的价格。在编写你自己的测试前先阅读它

## 使用共享传输，绝不直接碰 requests

每个 HTTP 调用都走共享传输，测试绝不通过 `requests.*`。`e2e_http.py` 是唯一允许调用 `requests.*` 的模块，CI 通过 `tests/code_coverage_tests/check_e2e_no_raw_requests.py` 强制执行这一点。导入 requests 的测试将无法通过该检查

一个有意设置的例外：`llm_translation/` 中的 LLM 端点调用通过套件的 `sdk` fixture（`llm_translation/sdk_clients.py`）走真实提供商 SDK（OpenAI、Anthropic），因为这才是客户实际针对代理运行的方式（LIT-4577）。SDK 在失败时抛出自己的类型化异常，这正是客户可观察的契约。管理路由（模型/密钥 CRUD、支出回读）以及没有官方 SDK 覆盖的端点（例如 `/v1/rerank`、`/v1/ocr`、自定义透传路径）仍走共享传输。无论如何，原始 HTTP 客户端导入仍然被禁止

这种分层形态是为了让测试保持声明式

`transport.py` 暴露一个 `Transport` Protocol，包含 `post`、`get`、`delete`、`send`、`stream`、`probe`，以及 `bearer(key)` 和 `master` 请求头。`HttpTransport` 实现它，`SplitTransport` 按路径将每次调用路由到数据平面或控制平面，因此拆分控制平面/数据平面的部署无需测试做任何改动即可工作

`proxy_client.py` 包含 `ProxyClient`，这是一个冻结的 dataclass，包装一个 `Transport` 并添加测试复用的操作：`generate_key` / `delete_key` / `key_info`、`model_info`、LLM 调用 `chat` / `chat_stream` / `embed` / `ocr`、支出回读 `spend_logs`，以及轮询辅助函数 `poll_logs_for_key` / `poll_logs_for_request_id`，它们循环到 `poll_timeout` 而不是只 sleep 一次。它作为会话级 `proxy` fixture 暴露（见 tests/e2e/conftest.py），每个套件的 `client` fixture 依赖并注入它。添加新路由时在此处添加为方法，以便其他套件免费获得

每个套件提供自己的 `client` fixture（见 `llm_translation/passthrough_client.py`），这是一个冻结的 dataclass，持有共享的 `ProxyClient`（作为 `.proxy`）并添加特定于套件的路由。清理通过同一个 `ProxyClient` 进行，因此你的测试创建的任何密钥或客户都会被 `resources` fixture 拆卸

请求和响应主体是 `models.py` 中类型化的 pydantic 模型。只对测试读取的字段建模，绝不传递原始 dict。结果以 `Result[R]` 带标签联合类型返回（`Success`、`NetworkError`、`UnauthorizedError`、`RateLimitedError`、`ValidationError`、`UnknownApiError`）。用 `match` 处理它们，或在非成功应导致测试失败时调用 `unwrap(...)`。测试框架硬失败且从不跳过：当没有代理响应其存活性探针时，标记为 `e2e` 的测试失败，而一旦请求到达代理，任何错误行为同样是硬失败，因此缺失的代理会让运行变红，而不会被误认为通过

用 `@pytest.mark.e2e` 标记真实测试（在类或模块上）。测试框架自身的覆盖位于套件之外的 `tests/e2e_harness/`（见其 `AGENTS.md`），并在没有代理的情况下运行，因此 `tests/e2e/` 下没有无标记的测试。测量代理自身的测试（RSS、延迟）无法与套件的其他部分共享堆栈，因此放在 `perf/` 中，标记为 `perf`。使用 `scoped_key` 获取一个自动删除的、全模型的新密钥，当需要创建和拆卸多个密钥时使用 `resources`，并使用 `e2e_config` 中的 `unique_marker()` 防止提示、标签和客户 ID 在并发运行和共享响应缓存中冲突

## 录制与回放 fixture

`E2E_FIXTURE_MODE` 限定代理与提供商绑定的流量：`live`（默认，未设置变量时即此含义：一切不变）、`record`（代理的提供商调用通过本地边缘服务器转发到真实提供商，并写入 fixture 包）或 `replay`（边缘服务器从包中回答这些调用，因此运行不产生任何提供商调用，也不花钱）。在所有模式下，测试到代理的流量始终走网络：record 和 replay 都需要真实的代理和数据库，因为重点是密钥认证、路由、成本计算和支出日志写入都真实执行，而只有提供商被替换掉。代理中任何一项被破坏都会让回放运行变红

接缝是 `provider_edge.py`：`start_provider_edge` 启动一个进程内 HTTP 服务器（每个 pytest 进程共享一个实例，`e2e_config.provider_edge_base` 是访问器），将每个受支持的提供商挂载在一个路径前缀下（`EDGE_MOUNTS`：`/openai` -> `https://api.openai.com`、`/anthropic` -> `https://api.anthropic.com`）。测试通过将其部署注册为 `api_base=provider_edge_base("openai")` 加上提供商的路径后缀来参与。`quota_management/spend_tracking/test_provider_edge_spend_e2e.py` 是参考。在 live 模式下访问器返回 None，部署默认为真实提供商，因此接入边缘的测试在三种模式下无需改动即可运行。未接入的测试在所有模式下都真实访问其提供商。边缘绑定 `E2E_PROVIDER_EDGE_BIND_HOST`（默认 127.0.0.1），并在其发出的 api_base 中通告 `E2E_PROVIDER_EDGE_ADVERTISE_HOST`，供运行在容器中的代理使用

一个包（默认 `tests/e2e/.fixtures`，可用 `E2E_FIXTURE_DIR` 覆盖）是一个目录：`manifest.json` 携带录制时间戳、测试框架 git 版本和格式版本，每个测试获得一个子目录，其中按调用顺序存放每次提供商调用的一个 JSON 文件（`0000-post-openai-v1-chat-completions.json`）。请求头从不存储（提供商凭据绝不落盘），非 JSON 请求体存储规范化的 sha256 摘要而非原始字节，`multipart/form-data` 请求体存储其普通字段以及上传部分的 `[field, filename, content-type]` 三元组的 JSON 列表和它们内容的摘要，因此每次请求的随机边界和信封永远不会进入键，响应存储状态、过滤后的请求头以及按原样 base64 编码的正文，这也是包被 gitignore 的部分原因。响应有两种形态，通过 `kind` 标签区分：普通形态持有一个 base64 正文，以及针对提供商流式响应（`content-type: text/event-stream`）的形态，它按顺序持有其传输分块以及流提前结束的原因（如果有），因此回放能复现提供商选择的分块点，而不是一个合并后的正文。`fixture_bundle.py` 拥有该格式，`BUNDLE_FORMAT_VERSION` 在加载时校验，因此按旧规则录制的包会被按名称拒绝，而不是被部分读取。录制时为代理提供与之后回放相同的过滤后存储响应，流式则逐块提供，因此两种模式从代理的套接字侧看是逐字节相同的。回放不复现提供商的分块间时序（分块以套接字能接受的速度发出），因此按时钟判断流式的测试，例如首个内容增量与 `message_stop` 之间的 `stream_event_arrivals` 前置时间，会在 `provider_paces_stream()` 上对该断言设门，并在回放中只证明事件语法

Multipart 的身份识别是棘手的角落，这些规则的存在是因为每一条背后都曾有过冲突。一个部分如果带有 filename 或声明了自己的内容类型，就算作上传，其他一切都算作普通字段。字段名在重复时获得 `name[n]` 后缀，且字面的 `[` 首先被翻倍，因此重复 `purpose` 的表单绝不会与字面上发送 `purpose[1]` 的表单得到相同的键。名称看起来像凭据的字段存储为 `<secret>`，这保持键不变，因为键是从存储的请求重新计算的，而不是与请求一起保存的，因此携带真实值的真实请求仍与其脱敏后的 fixture 匹配。非 UTF-8 的字段值存储为 base64 sha256 摘要，用 base64 而非十六进制，因为规范化器会将任何 64 字符的十六进制串重写为 `<sha256>`，从而会把每个二进制值折叠到同一个键上。上传的部分贡献一个 JSON 列表而非 `field:filename` 字符串，因此文件名中的分隔符无法伪装成字段边界，其字节长度存储供读取者参考，但有意排除在键之外，因为规范化器会吸收文件内部的时间戳和 ID 漂移，而这些会改变其长度

回放按测试通过规范化键匹配调用：`fixture_canonical.py` 规范化录制的请求（去除易变请求头和凭据字段，将唯一标记、生成的 ID、uuid 和时间戳替换为固定占位符，对象键排序），键是方法、边缘路径和内容哈希，因此身份在重新录制和机器更换后仍然存在，而任何真实内容漂移都会以 HTTP 599 返回，命名计算出的键、最接近的录制键及其文件以及内容差异，且绝不会退回到真实调用。不同键之间的匹配与顺序无关（并发调用可能交错），同一键内则按 FIFO（重试循环按录制顺序回放其响应）。通过的测试还必须消费完它的整段录制，否则拆卸会失败并指出遗留的键。无论哪种情况，修复方式始终是用 `E2E_FIXTURE_MODE=record` 重新录制。所有重写规则都在 `fixture_canonical.py` 中，因此新的易变请求头、凭据字段名或生成 ID 形态只需在那里改一处。录制每次都从头开始：它会清除之前的包（拒绝清除不是包的目录）且从不读取它。manifest 超过七天的回放包会在收集时硬失败并指出包的年龄，因此回放绝不能用与真实提供商漂移超过一周的 fixture 来认证

回放的响应携带录制的提供商响应 ID，而 `AI-SecurityGw_SpendLogs.request_id`（该表的主键）就是该 ID，因此针对仍保留录制运行记录的数据库进行回放会静默地对其支出插入去重，任何支出断言都会因零匹配行而变红，且代理日志中什么都没有。两种模式都用 `E2E_RESET_SPEND_LOGS=1` 运行（加上 runner 环境中的 `DATABASE_URL`），使每个会话在自身之后截断该表，或者针对全新数据库回放，这就是 CI 的形态

相同的 ID 重用会影响受管理对象表。回放的 `/v1/files` 或 `/v1/batches` 响应携带录制的提供商对象 ID，而 `AI-SecurityGw_ManagedObjectTable.model_object_id` 是唯一的，因此针对仍保留录制运行行的数据库回放统一批次创建会因 Prisma 唯一约束冲突而失败，表现为 500，使路由器重试并耗尽录制。请针对全新数据库回放批次套件，或在运行前截断 `AI-SecurityGw_ManagedObjectTable` 和 `AI-SecurityGw_ManagedFileTable`

当前已接入边缘的：`quota_management/spend_tracking/test_provider_edge_spend_e2e.py`（参考）、`llm_translation/test_chat_completions_contract_e2e.py`、`llm_translation/test_embeddings_endpoint_e2e.py` 中的 OpenAI 注册、`llm_translation/test_messages_e2e.py` 中的 Anthropic 部署（包括流式测试），以及 `batches/` 后面的 OpenAI 批次部署（`capabilities.openai_batch_params`）。两个提供商的挂载基址不同：OpenAI 部署注册 `f"{base}/v1"`，Anthropic 部署只注册 `base`，因为 litellm 的 Anthropic 处理器会自行向 `api_base` 追加 `/v1/messages`，而 OpenAI 处理器只追加 `/chat/completions`。在本地录制一个套件就是对你已经启动的代理运行两次：

```bash
E2E_FIXTURE_MODE=record E2E_FIXTURE_DIR=/tmp/e2e-fixtures E2E_RESET_SPEND_LOGS=1 uv run pytest tests/e2e/llm_translation/test_chat_completions_contract_e2e.py
E2E_FIXTURE_MODE=replay E2E_FIXTURE_DIR=/tmp/e2e-fixtures E2E_RESET_SPEND_LOGS=1 uv run pytest tests/e2e/llm_translation/test_chat_completions_contract_e2e.py
```

在回放运行时让代理使用虚假的提供商凭据，它仍然必须通过：这正是证明没有任何东西离开进程的充分证据。包从不提交。`tests/e2e/.fixtures` 被 gitignore，因为包持有逐字的提供商响应正文且七天后硬失败。CI 按计划在 `.github/workflows/e2e_record_replay.yml` 中录制并回放在该通道，将包作为私有的 `e2e-fixtures-bundle` 工件发布而不是提交，通过 `@pytest.mark.replayable` 标记选择测试，并通过 `.github/scripts/e2e_egress_sentinel.py` 统计提供商出向流量来证明虚假凭据回放是封闭的

当前限制：Bedrock 无法在录制或回放中挂载（SigV4 对 Host 请求头签名，因此重写的 api_base 会导致签名验证失败）。需要观察 Converse 请求体的测试会注册自己的 `LiveEdge`，用 `provider_edge_bedrock.bedrock_signer` 对转发的请求重新签名，并带有 `provider_edge_host` 选择加入标记，因为网关必须能到达 pytest 主机，而 Buildkite 的临时堆栈无法做到，因此这些测试除非设置了 `E2E_PROVIDER_EDGE_HOST_REACHABLE` 否则被取消选择，例如在网关能到达 pytest 主机的本地运行中。烘焙进代理配置文件的部署无法接入边缘（只有 `/model/new` 注册能携带边缘 api_base），而通过代理 `files_settings` 块按 `custom_llm_provider` 路由的文件上传根本不会传递部署，因此批次套件的 `model_param` 和 `provider_fallback` 场景在所有模式下都保持真实上传

## 类型化

测试框架完全类型化，没有错误预算：`make lint-e2e-basedpyright` 必须报告零 basedpyright 错误，CI 对任何触及 `tests/e2e/**/*.py` 的 PR 强制执行这一点。当响应字段没有类型时，在 `models.py` 中对其建模（只建模你读取的字段）并让 pydantic 验证它，而不是在测试中传递 `dict` 或 `Any`

## 类型化的测试元数据

与覆盖注册表分离且对其补充：`e2e_metadata.py` 中的 `@meta(Subject(...))` 说明测试驱动了什么，使用封闭枚举而非字符串 ID。`@pytest.mark.covers("cell.id")` 不变且完全照旧工作。两个标记共存于同一个测试上，`@meta` 始终放在 `@covers` 下方，这样 `Item.location` 仍锚定在第一个装饰器上，每个 `source` 深链接保持原位

```python
@pytest.mark.covers("quota_management.budget.key.blocks_over_limit")
@meta(
    Subject(
        domain=Domain.SPEND_BUDGETS,
        providers=(Provider.ANTHROPIC,),
        models=(CHEAP_ANTHROPIC_MODEL,),
        mode=Mode.NONSTREAM,
    )
)
def test_bare_key_blocks_over_its_own_budget(...) -> None: ...
```

`route` 是测试正在检查的端点：对 `/team/update` 测试是 `TEAM_MANAGEMENT`，对 `/spend/logs` 测试是 `SPEND_REPORTING`，对 `/v1/messages` 上支出测试是 `MESSAGES`。其聊天调用只是触发被测行为的测试，如上面的预算拦截，将其留空，因为其步骤已经命名了该调用

`tests/e2e/` 下的每个 pytest 测试都声明一个至少带 `domain` 的 `Subject`，但 `perf/` 套件除外，它被排除在默认收集之外。测试框架自身在 `tests/e2e_harness/` 中的测试不带任何 `Subject`，因为它们不驱动任何东西。字段本身保持可选，因为不发起 LLM 调用的测试没有提供商、模型或模式可命名。每个字段都是封闭枚举，因此拼写错误会在调用点成为 basedpyright 错误，而不是一个静默从未出现的属性。`providers`、`models` 和 `capabilities` 即使只有一个成员也是元组，因为一个测试节点通常会驱动多个：claude_code 矩阵在一个测试体内运行 haiku、sonnet 和 opus，而一个支出测试用一个密钥调用两个提供商。声明测试驱动的每个提供商和每个模型，包括回退。这三者是独立集合，彼此之间没有位置配对（一个提供商 × 三个模型是常见情况），并且每个都在声明时去重和排序，使提交的运行产物能干净地 diff。`models=("gpt-5.5")` 是 str 而非元组，因此任何非元组都会在装饰器运行时引发 `TypeError`，并表现为指出文件的收集错误。`Subject` 用 `dataclasses.asdict` 序列化，因此新增标量字段无需修改序列化器。空字段完全不发出 `<property>`。声明的模型命名的是测试驱动的常量（`CHEAP_ANTHROPIC_MODEL`、文件自己的 `BACKEND`），绝不是其值的副本，因此该属性不能声称是一个模型而环境覆盖却运行了另一个。`e2e_metadata` 及其调用点从不导入 litellm，只导入标准库、pytest 和 pydantic：`Provider` 镜像 litellm 的 `LlmProviders` 值而不是导入它们，因为 tests/e2e 是单独运送到 runner 镜像的，模块作用域的 `from litellm...` 会使 litellm 包成为收集该套件的硬依赖。`tests/code_coverage_tests/test_e2e_metadata.py` 中的 `TestProviderMirrorsLitellm` 在 litellm 可导入的任何地方都会因漂移而失败，在不可导入的地方则跳过，因此添加一个提供商只需在 `e2e_metadata` 中加一行

声明的字段作为 JUnit `<property>` 条目在固定前缀下输出，与步骤的方式相同：每个标量以其字段名输出，每个复数类型的值以其单数名称（`provider`、`model`、`capability`）作为重复属性输出。下游的结果 JSON 将它们重新归组到复数键下，因此 `providers`、`models` 和 `capabilities` 在那里是数组，为空时为 `[]`

## 记录的测试步骤

`e2e_metadata.py` 中的 `@step` 放在测试框架辅助函数（客户端方法和轮询循环）上，绝不放在测试上。每次调用都会按调用顺序向正在运行的测试的步骤列表添加一句简单的英文句子，因此该列表读起来就是测试做了什么。步骤在辅助函数运行之前记录，因此当测试失败时，它的最后一步就是失败发生的位置。没有人手写步骤。它们来自测试实际发出的调用，因此不会与发生的事情脱节

每个测试框架都有步骤：`ProxyClient`、每个套件自己的客户端，以及创建资源、轮询或驱动 CLI 的模块级辅助函数。每个新的、做事情的公共方法或函数（HTTP 调用、轮询、登录、CLI 运行）都会获得一个 `@step`。纯粹的构建器、解析器和 `_private` 辅助函数则不会。`tests/code_coverage_tests/test_e2e_metadata.py` 中的 `TestLabelTemplates` 会自行找到 tests/e2e 下的每个 `@step`，因此新的测试框架无需在任何地方注册就会被检查：每个点分占位符必须命名一个始终被设置的真实字段，并且标签能打印的每个请求模型都必须隐藏其机密字段

### 编写标签

为你永远不会打开代码的人编写标签，并用辅助函数自己的参数填充它：

```python
@step("Generate a virtual key with {body}")
def generate_key(self, body: KeyGenerateBody) -> str: ...

@step('Send a /chat/completions request to {model} with the prompt "{content}"')
def chat(self, key: str, model: str, content: str, *, max_tokens: int = 16) -> StreamingResponse: ...
```

一个生成带 RPM 限制的密钥然后发送一个请求的测试显示：

```
Generate a virtual key with models: claude-haiku-4-5 and rpm limit: 3
Send a /chat/completions request to claude-haiku-4-5 with the prompt "reply with one word d3940a1c4288"
```

请求模型只打印测试设置的字段，像 `{body.litellm_params.model}` 这样的点分占位符只打印一个字段。标记为 `Field(repr=False)` 的字段永不打印，因此将每个机密字段以及任何能命名内部主机的字段（`api_base`、`langfuse_host`）都这样标记，并且绝不在标签中放入密钥、令牌或凭据。作为兜底，记录器会将标签中出现的任何机密命名环境变量（`*_KEY`、`*_SECRET`、`*_TOKEN`、`*_PASSWORD`、`*_CREDENTIALS`）的值替换为 `***`。这仅覆盖环境中持有的机密，因此测试期间代理返回的密钥仍然绝不会在标签中被命名。不是辅助函数参数之一的占位符会在导入时失败，字面的大括号写作 `{{id}}`。填充后的标签被压平为一行并在 200 字符处截断

### 嵌套与步骤日志

只有最外层的步骤会记录。`ProxyClient.create_model` 调用 `register_model`，领域客户端调用进 `ProxyClient`，因此每层都可以携带自己的标签，而测试仍只显示每个动作一个步骤，措辞处于测试调用的层级

在 `@contextmanager` 辅助函数上，将 `@step` 放在 `@contextmanager` 上方。`yield` 周围的设置和清理算作那一个步骤，测试自身在 `with` 内的代码照常记录其步骤。普通生成器函数在导入时被拒绝，因为其主体与调用方的执行交错。对调用方发出警告的被装饰辅助函数使用 `stacklevel=2 + STEP_FRAMES`，因为包装器增加了一帧。嵌套按线程跟踪，因此将工作交给 worker 线程的辅助函数仍会记录它们的步骤

连续相同的步骤会合并为一个，因此轮询循环只显示一次。日志保留最近的 50 个步骤，并注明丢弃了多少更早的步骤，因为失败发生在末尾。它在每个测试开始时清空，并在设置之后和测试主体之后各保存一次，因此在 fixture 中出错的测试会保留它记录的内容。拆卸步骤被排除，因此清理绝不会显示在测试失败的步骤之后

### 步骤的去向

每个步骤在 JUnit XML 中是它自己的 `<property name="step">`（`junit_properties.py`），因为自由文本没有可以安全连接的分隔符。project-releaser 将它们收集到结果 JSON 的 `steps` 数组中。所有这些的测试位于套件之外，在 `tests/code_coverage_tests/test_e2e_metadata.py` 和 `test_e2e_junit_report.py` 中。第二个在 `-n 2` 下用 `--junitxml` 运行真实的 pytest，并检查落入 XML 的内容

## 覆盖注册表

我们想要的测试集合是签入本仓库的一个注册表，每个行为一行。该文件就是完成定义和分母。每个 e2e 测试用 `@pytest.mark.covers("...")` 声明它覆盖了什么，一个小型收集器将注册表与测试做 diff，并将覆盖情况发送到现有的 Grafana。不用 Allure，不引入新依赖

覆盖按模块 > 功能 > 测试组织。仪表盘模块有 `Core LLMs`、`Non-Core LLMs`、`MCPs`、`Management/UI`、`Reliability & Performance`、`Quota Management`、`Logging & Guardrails` 和 `Other`。Loki stdout 格式化器将这些显示模块映射为日志友好的标签（`core_llms`、`non_core_llms`、`mcp`、`management_ui`、`reliability_performance`、`quota_management`、`logging_guardrails` 和 `other`），而不改变 JSON 或 Prometheus 标签。功能要么是端点（`/chat/completions`），要么是由配置驱动、没有自己路由的行为（回退、限流）。一个单元格读起来像 `llm.chat_completions.bedrock_converse.tool_use.stream.works`

指标是覆盖率：拥有通过的覆盖测试的注册表行所占的比例，按模块报告给 Grafana，这样缺口会表现为未覆盖的行，而不是静默缺失

测试不直接声明仪表盘模块。它们只用 `@pytest.mark.covers("...")` 声明注册表单元格 ID。注册表行决定模块、层级、端点和仪表盘汇总。当你希望 CI 拒绝未知的标记 ID 时，运行 `python -m coverage_registry.collector --strict`。当作业还应因 pytest 收集错误而失败时，添加 `--fail-on-collection-errors`

跳过测试会将其单元格交还给缺口列表：收集器只有在 pytest 实际会运行的测试声明了某单元格时才算其被覆盖，并打印仍只被跳过的测试声称的单元格。因此，对红色单元格加 `@pytest.mark.skip` 是诚实的记账，而不是维持数字的手段

### 各模块的命名语法

LLM - 端点功能（主体 = 路由），由 Claude Code 兼容矩阵播种。`chat_completions`、`messages` 和 `responses` 汇总到 `Core LLMs`。其他 LLM 端点，包括 `batches` 和 `realtime`，汇总到 `Non-Core LLMs`

```
llm.<endpoint>.<route>.<capability>.<streaming>.<assertion>
  endpoint   : chat_completions | messages | responses | embeddings | batches | files
               | rerank | images_generations | audio_speech | audio_transcriptions | moderations
               | realtime
  route      : openai | azure_openai | anthropic | bedrock_converse | bedrock_invoke | vertex
               | azure_foundry | cohere | together_ai | ollama | ollama_chat
               (vocab varies per endpoint, messages is anthropic-format only)
  capability : basic | tool_use | prompt_cache_5m | vision | thinking | structured_output
               | service_tier | mid_conversation_system
  streaming  : stream | nonstream   (omit where n/a)
  assertion  : works | cost_logged | cache_hit
  label (not in id): model = haiku-4.5 | sonnet-4.6 | opus-4.7 | gpt-*
  e.g.  llm.chat_completions.bedrock_converse.tool_use.stream.works
        llm.messages.anthropic.prompt_cache_1h.nonstream.cache_hit
```

Management / UI - 端点功能（表面标签：api | ui）

```
mgmt.<endpoint>.<assertion>
  endpoint  : key.generate | key.update | key.delete | team.new | user.new
              | budget.new | model.add | ... (one per management route)
  assertion : persists | member_forbidden | admin_only | happy_path
  e.g.  mgmt.key.generate.persists        (surface=api)
        mgmt.key.generate.happy_path      (surface=ui)
```

MCPs - 端点功能，以协议操作作为变体

```
mcp.<operation>.<auth_family>.<assertion>
  operation   : list_tools | call_tool | list_resources | read_resource | list_prompts | get_prompt
  auth_family : none | api_key | bearer | oauth
  assertion   : succeeds | denied_without_permission
  e.g.  mcp.call_tool.oauth.succeeds
```

Reliability & Performance - 行为功能（无路由，端点为 exercised_on）

```
reliability.<behavior>.<variant>.<assertion>
  behavior  : fallback | retry | cooldown | timeout | routing | cache | circuit_breaker | perf
  variant   : <trigger>   5xx | context_window | content_policy | 429 | timeout
              <strategy>  simple_shuffle | usage_based | latency_based | cost_based | least_busy
              <dimension> latency | throughput | session_anomaly | memory | idle_memory   (perf only, SLO/threshold assertion, not binary)
  assertion : routes_to_fallback | succeeds_within_retries | picks_under_tpm | returns_cached
              | trips_then_recovers | under_slo
  e.g.  reliability.fallback.context_window.routes_to_fallback     exercised_on=[chat_completions]
        reliability.cooldown.429.trips_then_recovers               exercised_on=[chat_completions, messages]
```

Quota Management - 行为功能（由实体或配置驱动的上限及其计费，端点为 exercised_on）

```
quota_management.<behavior>.<variant>.<assertion>
  behavior  : ratelimit | budget | spend_tracking
  variant   : <ratelimit>      rpm | tpm | priority_generous | priority_strict
              <budget>         key | internal_user | end_user | organization | team | team_member | tag
                               | model_access_group | model_max | soft | key_multi_window
                               | team_multi_window | fallback | spend_counter
              <spend_tracking> chat_completions | stream | messages_bridge | embeddings
                               | cache_hit | key_rollup | concurrent_burst | tags | end_user
                               | per_model | failure | spend_calculate | pagination | key_attribution
                               | websearch_interception
  assertion : blocks_over_limit | resets_after_window | headers_report_remaining | picks_under_tpm
              | blocks_then_resets | resets_windows_independently | alerts_without_blocking
              | isolates_per_model | isolates_per_member | isolates_per_group | enforced_across_keys
              | routes_to_fallback | reseed_matches_db | reports_spend | logs_cost | zero_cost
              | matches_sum_of_logs | loses_no_spend | attributes_spend | writes_own_rows
              | writes_failure_row | attributes_provider | returns_cost | keeps_total | joins_key | reports_alias_and_email
              | health_rows_keep_service_account | retrieve_batch_cost_joins_retrieving_key
              | poller_batch_cost_joins_creating_key | bills_under_request_session
  e.g.  quota_management.ratelimit.rpm.blocks_over_limit           exercised_on=[chat_completions, messages]
        quota_management.budget.key.blocks_over_limit              exercised_on=[chat_completions]
```

Logging & Guardrails - 行为功能（由配置驱动，端点为 exercised_on）

```
logging.<integration>.<event>.<assertion>
  integration : langfuse | s3 | otel | prometheus | datadog | ...
  event       : success | failure | stream
  assertion   : logs_spend | writes_object | exports_metric
  e.g.  logging.langfuse.success.logs_spend                        exercised_on=[chat_completions]

guardrail.<provider>.<hook_point>.<assertion>
  provider   : presidio | lakera | bedrock | aporia | ...
  hook_point : pre_call | post_call | during | logging_only
  assertion  : blocks | masks | allows
  e.g.  guardrail.presidio.pre_call.masks                          exercised_on=[chat_completions]
```

Other - 收容所（端点或行为）

```
other.<area>.<case>.<assertion>
  area : auth | lifecycle | config | ...
  rule : audited periodically, and a cluster here promotes to a new component
  e.g.  other.auth.jwt.valid_token_allows
        other.lifecycle.readiness.reports_db
```

## 硬性规则
- 代码中不要写注释，除非确实必要

- 不要在 `tests/e2e` 下对产品功能写单元测试，且其中任何地方都不要写 mock 测试或对代码打补丁：产品功能要靠针对真实代理的端到端测试来证明，绝不能用单元测试。如果贡献者要求你写一个端到端测试，不要同时塞进一个单元测试。如果发现产品缺口，请在 PR 描述中指出。测试框架自身的管道在套件之外的 `tests/e2e_harness/` 中测试（镜像本文件夹的布局），因为 Buildkite 的 e2e 运行会将 `tests/e2e/` 复制到 runner 镜像并运行其中的每个测试，因此放在这里的一个测试框架测试会在夜间数字中被算作产品测试。那些测试在没有代理的情况下运行，并将其输入作为参数或环境变量（通过 pytest 的 `monkeypatch` fixture 设置环境变量是可以的，给函数、类或模块打补丁则不行），并且没有任何覆盖注册表或兼容矩阵单元格依赖它们。判断其中一个改动时要用这个标准，而不是把它当作错放的产品测试

- 使用模型管理端点为测试创建新模型。这可以在 conftest 中或每个测试内联完成。询问用户他们想要什么

- 不要过度设计测试，我需要你写出可读、干净、看起来像自然用户场景的代码

- 在为 API 端点编写输入模式类型时，让它形如 X = A | B | C ...，其中 X = 所有受支持输入模式的穷尽联合，而 A、B、C 通常由一个基础类型组合而成。类型只在 API 请求/响应主体上才好看。确保组合类型，而不是一遍遍重复相同的基础属性

- 通过本地运行 litellm 代理来启动本地代理（`litellm --config <your-e2e-config>.yml --port 4000`，见 CONTRIBUTING.md），确保所有测试通过。如果某个测试因内部发现的问题而失败，请告知用户为其创建 linear 工单。

- 不要使用 xfail 标记，测试应写成最终用户期望它通过的形式
- `codex/` 套件是唯一的例外：一个被 AI-SecurityGw 或提供商 bug 破坏的单一设置可以在该设置的 `pytest.param` 上带有 `pytest.mark.xfail(strict=True, reason=...)`，原因是一句简单的说明，这样它会继续运行，并在 bug 修复后变红。只能用 strict，且绝不能用于不稳定的设置（有时通过有时失败的设置）

- 一个单元格通过其前门（`PROXY_BASE_URL`）像客户一样访问整个堆栈，绝不能按地址访问某个网关 pod，并通过该前门的 N 次独立调用来证明跨副本属性，在其 docstring 中命名未命中几率（两个 pod 时为 2^-N）。`PROXY_REPLICA_URLS` 仅用于本质上按 pod 的回读（轮询直到管理写入在每个副本上收敛、`/metrics`、RSS），绝不用于在选定 pod 上引导某个单元格所断言的场景

## 提供商响应缓存

提供商响应缓存可以通过 `rediss://` URL 共享临时 Valkey 实例。设置 `E2E_PROVIDER_CACHE_REDIS_CLUSTER=1` 以使用感知集群的客户端，包括 ElastiCache Serverless。保留专用的 HMAC 密钥和命名空间，并将测试清理限制在测试自己命名空间内的键
