# 1TB SpendLogs 恢复上的 Admin UI  journey 延迟

针对专用代理、其 Admin UI 以及从仅含元数据的性能种子恢复的一次性数据库运行 `test_ui_journeys.py`。一个无头 Chromium 登录 dashboard 并执行下面的 journey，从用户点击或导航直到数据出现在屏幕上，对每一项计时。不调用任何 LLM。测试不查看是哪些路由、SQL 或表提供了页面，因此无论后端获得更快的查询还是新的聚合表，它都保持有效

## Journey

| name | what the user does | timer stops when |
| --- | --- | --- |
| `logs_open_24h` | opens Logs (default Last 24 Hours) | request rows are rendered and the refresh control is idle |
| `logs_last_7_days` | switches the time range to Last 7 Days | same |
| `logs_next_page` | clicks the next page control | same |
| `logs_filter_key_hash` | filters by the seeded key hash and applies | same |
| `logs_filter_key_alias` | picks the first key alias in the filter drawer and applies | same |
| `logs_filter_team` | picks the first team in the filter drawer and applies | same |
| `logs_filter_model` | picks the first model in the filter drawer and applies | same |
| `usage_open` | opens Usage | summary tiles show dollar values with no skeletons left |
| `usage_last_30_days` | picks Last 30 days in the Usage date picker | same |
| `usage_team_view` | switches the Usage view to Team Usage | same |
| `usage_customer_view` | switches the Usage view to Customer Usage | same |
| `usage_model_activity_30_days` | on the Model Activity tab, picks Last 30 days | same |
| `cache_open` | opens Caching | the Cache Hits tile is visible and the Cache Hits vs API Requests chart has bars |
| `models_open` | opens Models + Endpoints | model rows are rendered and the loading state is gone |
| `keys_open` | opens Virtual Keys | key rows are rendered and the loading state is gone |

这些组合遵循客户反馈较慢的内容：`LiteLLM_SpendLogs` 上的 Logs 页面、`LiteLLM_Daily*Spend` 汇总上的 Usage 页面（30 天范围、Customer 和 Model 视图），以及 Models 和 Keys 页面。

## 种子数据行

快照包含 SpendLogs 行及其 Daily* 汇总。`setup/ui_query_fixture.py` 检查 `LiteLLM_DailyUserSpend` 和 `LiteLLM_DailyTeamSpend` 在锚点前一周有行，然后填充快照没有的表，以便 Keys、Models 和筛选 journey 看到真实的计数：100 个团队（`perf-team-N`）、2,000 个用户（`perf-user-N`）、5,000 个密钥（其词元哈希和 `perf-key-N` 别名与种子日志行匹配），以及 200 个指向 perf mock 提供商的 DB 模型。每次插入都是 `ON CONFLICT DO NOTHING`，因此在同一恢复上重跑是无操作的。这里没有任何内容会在一次性恢复之外运行

每个 journey 先冷启动测量一次，然后从同一起始状态再测量 `E2E_UI_JOURNEY_REPEATS` 次（默认 9 次），都在同一个已登录的标签页内，其时钟固定到种子锚点，以便相对窗口落在种子行上。浏览器时区为 UTC，以与种子匹配

## 安全性

种子来源绝不是目标。`E2E_UI_PERF_DISPOSIBLE=1`、`E2E_RESET_SPEND_LOGS=0` 以及匹配 `db-perf-perf-<id>.litellm.svc` 的主机名都是必需的，并且只有在 journey 之间对该一次性恢复才会取消正在进行中的 SQL（见 `setup/ui_query_isolation.py`）

## 运行

组件化的 perf 栈在与代理相同的路由器后面提供 dashboard，因此 `LITELLM_PROXY_URL` 覆盖 `/ui`。仅当 UI 位于别处时才设置 `E2E_UI_BASE_URL`。管理员登录使用 `E2E_UI_USERNAME`（默认 `admin`）和 `E2E_UI_PASSWORD`（默认主密钥）

```bash
export E2E_PERF_TESTS=1 E2E_UI_PERF_DISPOSABLE=1 E2E_RESET_SPEND_LOGS=0
export DATABASE_URL=postgresql://...@db-perf-perf-<id>.litellm.svc:5432/litellm
export E2E_DATABASE_METRICS_URLS=http://<backend-pod>:4000/metrics
export E2E_ARTIFACT_DIR=/tmp/e2e-artifacts
uv run pytest tests/e2e/perf/test_ui_journeys.py --reruns 0 --junitxml="$E2E_ARTIFACT_DIR/junit.xml" -q
```

`E2E_UI_JOURNEY_TIMEOUT_SECONDS`（默认 120）限定单个 journey。永不稳定的 journey 记录为 `timeout` 样本，页面渲染为空或在浏览器中抛异常的 journey 记录为 `ui` 样本。当任何样本失败，或所有样本的 p50 或 p90 超过该 journey 在 `UI_JOURNEY_LIMITS` 中的 `Ceiling`（`setup/ui_journeys.py`，Logs journey 为 10s/20s，Usage 和 Caching 为 20s/40s，Models 和 Keys 表格为 5s/10s，在首次 1TB 运行设定真实数字前较为宽松）时，测试失败。产物在断言之前写入，因此失败的运行仍会交付其样本

## 产物

每个 JUnit 测试用例 `test_ui_journey_latency[<name>]` 带有 `perf_ui_journeys`、`perf_ui_failures`、`perf_ui_seconds_p50`、`perf_ui_seconds_p90`、`perf_ui_seconds_max`、`perf_ui_first_seconds`、`perf_ui_repeated_seconds_p50`、`perf_ui_repeated_seconds_max` 和 `perf_ui_database_failures`。`ui-journey-<name>.json` 保存每个样本及其屏幕上的行数，`ui-isolation-<name>.jsonl` 保存 SQL 隔离证据

Buildkite 的 `ui_queries` lane 恢复固定快照、等待迁移和索引、不重试地运行这些 journey，并上传 JUnit 和 JSON 产物。先在小规模恢复上验证选择器，然后从完成的 1TB 快照中获取数字

要在同一快照上测量已发布版本，请在 `litellm_sha` 旁创建带有 `perf_gateway_version=<tag>`（例如 `v1.106.1`）的 litellm-perf 构建。随后网关、后端和恢复的 schema 升级来自 `ghcr.io/berriai/litellm-{gateway,backend,migrations}:<tag>`，其中 migrations 镜像运行 `prisma migrate deploy` 并按客户升级的方式构建请求日志索引，而 runner 和这些 journey 来自 `litellm_sha`。当 `_LiteLLMPerfUpgrade` 不存在时，fixture 会跳过其升级 worker 等待。快照的 schema 是 v1.105.1，恢复只会向前迁移，因此无法测量更早的标签

`ui-journey-<name>.json` 中的每个样本还记录页面发出的数据请求的 `status` 和 `request`（方法和路径），如果有第一个非 2xx 的请求则记录它，这样失败的样本能指出网关的回答。状态为 4xx 或 5xx 的失败样本计为 `perf_ui_error_http_<status>`，而不是 `perf_ui_error_ui`。每个 journey 还受 `E2E_UI_JOURNEY_TIMEOUT_SECONDS x (repeats + 2)` 的挂钟限制，因此一个挂起的浏览器调用会以 `wall_clock` 样本结束该 journey，而不是拖垮整个 lane
