# 支出跟踪测试覆盖矩阵

范围：每一条不同的支出跟踪代码路径，映射到覆盖它的测试及其运行层级。重点标出只有实时 e2e 检查才能发现回归的地方。

配套：实时测试套件 `test_spend_tracking_e2e.py` + 路由覆盖面 `test_spend_routes.py`（本目录）。离线回归套件：`tests/unit/proxy/spend_tracking/`。参考 PR：BerriAI/litellm#29956。

层级：`unit` 为模拟；`integration` 为真实数据库/成本映射；`live` 为真实提供商 + 代理 + SpendLogs 行。状态：`covered` / `partial` / `gap`。

---

## SpendLogs 行构建（`spend_tracking_utils.get_logging_payload`）

| Path | Existing | Level | Status | Live e2e |
|------|----------|-------|--------|----------|
| `_get_status_for_spend_log` | `test_spend_tracking_utils.py` | unit | covered | 是（从行中读取状态） |
| 缓存命中 `request_id` 后缀 | `test_spend_tracking_utils.py` | unit | covered | 是（`test_cache_hit_is_zero_cost_and_suffixed`） |
| 失败状态 + 零支出 | `test_spend_tracking_utils.py` | unit | partial | 是（`test_failure_call_writes_failure_status_row`） |
| 按模型 / 按提供商归属 | `test_spend_tracking_utils.py` | unit | covered | 是（`test_each_model_on_a_shared_key_gets_its_own_row`） |
| 字段填充（model/tokens/api_key/team/org） | `test_spend_tracking_utils.py` | unit | partial | 是（断言真实值） |
| `request_tags` 传播 | `test_db_spend_update_writer.py` | unit | partial | 是（`test_request_tags_round_trip`） |
| `end_user` 归属 | unit | unit | partial | 是（`test_end_user_spend_attributed_on_row`、`test_end_user_header_attributes_responses_row`） |

## 按模态计算成本

| Modality | Existing | Status | Live e2e |
|----------|----------|--------|----------|
| Chat（非流式） | `test_cost_calculator.py`、`local_testing/test_completion_cost.py` | covered | 是（`test_chat_completion_writes_nonzero_spend_row`） |
| Chat（流式） | `test_streaming_interrupt_spend_tracking.py` | partial | 是（`test_streaming_chat_completion_tracks_spend`） |
| Embedding | `test_cost_calculator.py`（#29956） | partial | 是（`test_embedding_writes_nonzero_spend_row`） |
| 透传（Gemini/Vertex） | `tests/integration/observability/test_passthrough_upstream_error_visibility.py`、`tests/unit/proxy/pass_through_endpoints/test_pass_through_endpoints.py` 及 `tests/e2e/llm_translation/` | covered | 是（集成和 e2e 套件） |
| Image / audio / rerank / responses / realtime | 按提供商的单元成本测试 | partial/gap | gap |

## 实体支出聚合

| Entity | Existing | Status | Live e2e |
|--------|----------|--------|----------|
| API 密钥 | `test_db_spend_update_writer.py`、`test_spend_counters.py` | covered | 是（`test_key_spend_equals_sum_of_logs`） |
| 标签 | `test_update_daily_tag_spend.py` | partial | 是（`test_tag_spend_matches_sum_of_tagged_logs`） |
| 最终用户 | `test_proxy_update_spend.py` | covered | 是 |
| 支出 == sum(logs) 一致性 | 无 | gap | 是（密钥 + 标签聚合 == 各行的总和） |
| 并发增量（一个密钥，并行写入） | `tests/integration/spend/test_spend_rollup_accuracy.py`、`tests/integration/spend/test_chaos_burst_spend_once.py`（突发） | partial | 是（`test_burst_of_concurrent_calls_loses_no_spend`） |

## 支出读取端点（验证面）

| Endpoint | Existing | Status | Live e2e |
|----------|----------|--------|----------|
| `/spend/logs`（request_id / api_key） | `test_spend_management_endpoints.py` | covered | 是（主要读取路径；`test_spend_logs_endpoint_returns_spend` 断言 200 + 支出，绝不返回 5xx） |
| `/spend/calculate` | `unit/proxy/spend_tracking/test_spend_management_endpoints.py` | covered | 是（`test_spend_calculate_returns_nonzero_cost`） |
| `/spend/tags` | `test_spend_management_endpoints.py` | partial | 是（标签准确性测试） |
| `/spend/logs/v2` 分页（total/total_pages/超出范围） | `test_spend_query_optimization.py` | covered | 是（`test_spend_logs_v2_pagination_caps_pages_and_keeps_total`；过滤器接收哈希词元，而非原始密钥） |
| 整个支出 GET 面（22 个路由） | 每个处理器的单元测试 | partial | 是（`test_spend_routes.py` 探测每个路由是否 404/5xx） |

## 本套件锁定的不变量

| Test | Invariant |
|------|-----------|
| `test_chat_completion_writes_nonzero_spend_row` | 非零成本、词元算术、状态，可通过 `response.id` 找到行 |
| `test_streaming_chat_completion_tracks_spend` | 流式响应仍会计入成本 |
| `test_embedding_writes_nonzero_spend_row` | embedding 成本，`completion_tokens == 0` |
| `test_cache_hit_is_zero_cost_and_suffixed` | 缓存命中不会重复计费；`_cache_hit` 后缀 |
| `test_key_spend_equals_sum_of_logs` | 密钥聚合 == 各行总和 |
| `test_request_tags_round_trip` | 标签持久化到该行上 |
| `test_tag_spend_matches_sum_of_tagged_logs` | `/spend/tags` 的 SUM/COUNT == 带标签的行 |
| `test_end_user_spend_attributed_on_row` | `end_user` 已归属并计费 |
| `test_end_user_header_attributes_responses_row` | `/v1/responses` 上的 `x-litellm-customer-id` / `x-litellm-end-user-id` + `x-litellm-tags` 请求头（Codex CLI 的 `http_headers` 形态）已归属、打标签并计费，且 `/customer/info` 支出等于该行 |
| `test_each_model_on_a_shared_key_gets_its_own_row` | 按模型/提供商分行，模型和成本正确，不同的 request_id 与响应 id 匹配 |
| `test_failure_call_writes_failure_status_row` | 失败的调用 → `status=failure`、`spend=0` |
| `test_spend_calculate_returns_nonzero_cost` | 成本映射冒烟测试（不等待批处理） |
| `test_spend_logs_endpoint_returns_spend` | `/spend/logs` 返回 200 + 该密钥的支出，绝不返回 5xx（间歇性 500 回归） |
| `test_burst_of_concurrent_calls_loses_no_spend` | 一个密钥上的 N 个并行调用：N 条不同的已计费行，密钥聚合 == 总和（无丢失增量） |
| `test_spend_logs_v2_pagination_caps_pages_and_keeps_total` | `/spend/logs/v2` 页数上限，超出范围的页上总数稳定，过滤器无匹配时总数为零 |
| `test_spend_routes.py`（23） | 没有支出路由返回 404 或 5xx |

## 设计与时序

`proxy_batch_write_at`（约 60 秒）意味着行会延迟落库；每次读取都会轮询至截止时间。
每个测试使用全新的限定作用域密钥（隔离、xdist 安全、已清理）。断言不变量
（`spend > 0`、`total == prompt + completion`、聚合 == 总和），而不是字面的
美元/词元数值，这样定价漂移不会导致失败。当没有代理响应时硬失败，当行为出错时失败
（真实返回 2xx 的调用却带有错误/缺失的行）。
