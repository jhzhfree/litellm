# e2e 覆盖率登记表

本目录是 e2e 测试覆盖率的**分母**：我们希望覆盖的行为集合，每个行为一行，已签入仓库，使覆盖率成为我们可以跟踪的数字而不是猜测。它实现了 "E2E Coverage Tracking" 说明中的计划；命名语法位于 `tests/e2e/AGENTS.md`。

## 模型

一个**单元格（cell）**是一个客户可感知的行为，单个 e2e 测试可以对其断言通过/失败，例如 `llm.chat_completions.bedrock_converse.tool_use.stream.works`。单元格按 `module > feature > test` 分组，其中 LLM 单元格为仪表板目的拆分为 `Core LLMs` 和 `Non-Core LLMs`。每个单元格带有一个层级（P0/P1/P2）、一个来源和一个 `fail_before_fix` 标记。

这些行位于按前缀划分的 YAML 文件（`llm_*.yaml`、`mgmt.yaml`、`mcp.yaml`、`reliability.yaml`、`quota_management.yaml`、`logging.yaml`、`guardrail.yaml`、`other.yaml`）中，并根据 `schema.py` 中的可辨识联合（discriminated union）校验，因此 LLM 行不能携带护栏字段，反之亦然。`subject_endpoint` 为 `chat_completions`、`messages` 或 `responses` 的 `llm` 行汇总到 `Core LLMs`；所有其他 LLM 端点汇总到 `Non-Core LLMs`。LLM 端点、路由和能力（capability）的值在 `schema.py` 中是类型化的，因此新的分类值需要显式修改 schema。`logging` 和 `guardrail` 是两个 id 前缀，它们汇总到单一的 `Logging & Guardrails` 仪表板模块。

测试通过标记声明其覆盖内容：

```python
@pytest.mark.covers("llm.chat_completions.openai.tool_use.stream.works")
def test_openai_streaming_tool_calls(self) -> None:
    ...
```

## 数字

`collector.py` 将登记表与这些标记做差异比较，并按模块报告覆盖率。它是静态的：collect-only 过程读取标记，因此不运行任何测试，也不需要运行中的代理。某个已覆盖的单元格当前通过还是失败是一个独立的、实时的问题。

跳过的测试不做任何断言，因此其标记不计入。只有当至少一个 pytest 实际会运行的测试声明了某个单元格时，该单元格才算被覆盖；同时被活跃测试和跳过测试认领的单元格仍保持覆盖。跳过状态来自 pytest 自身的求值器，因此 `skip` 和 `skipif` 的解析与 e2e 运行中完全一致，这也意味着当凭据缺失时，`skipif` 会使该单元格在测试无法运行的环境里变为未覆盖。以这种方式未覆盖的单元格会列在标题下（并由 `litellm_e2e_coverage_skipped_markers` 计数），从而使"未跳过的待处理"缺口可见，而不是抬高数字。收集器唯一看不到的跳过是在测试体内调用的 `pytest.skip()`，因为它在测试运行之前不存在。

```
cd tests/e2e && PYTHONPATH=. python -m coverage_registry.collector
```

在同一个 Kubernetes job/pod 中运行 e2e pytest 之后，使用 `--format loki` 打印供 Loki 使用的结构化 stdout 行：

```
cd tests/e2e && PYTHONPATH=. python -m coverage_registry.collector --format loki --strict
```

这会恰好输出一行 `COVERAGE_TOTAL`，以及按 `MODULE_ORDER` 顺序、每个模块一行 `COVERAGE_MODULE`。Loki 使用 `LOKI_MODULE_LABELS` 中日志安全的 `module=` 标签（`core_llms`、`management_ui` 等），以便现有的 JSON 和 Prometheus 消费者保持其人类可读的模块名称不变。

标题是总体覆盖率。收集器还会列出指向登记表中不存在 id 的标记，以便拼写错误或未枚举的行为浮现出来，而不是被静默丢弃。

在现有草稿标记协调好之后，在 CI 中使用严格模式：

```
cd tests/e2e && PYTHONPATH=. python -m coverage_registry.collector --strict
```

严格模式对未签入登记表的 `@pytest.mark.covers(...)` id 以非零状态退出。当 job 还应在 pytest 收集错误时失败时，添加 `--fail-on-collection-errors`。

## 提供商 x 特性矩阵：客户运行的 Bedrock 组合

客户实际运行的提供商和特性组合会得到明确的单元格，随着事故暴露出新组合，此处会扩展。当前的 Bedrock 集合源自某客户的生产形态（区域 `us.anthropic.*` 推理配置 id 覆盖两条 chat 路由、提供商响应头用于 AWS 侧关联，以及针对 responses 模式 Bedrock Mantle 部署的 Test Connection 探针）：

| 单元格 | 特性 | 覆盖测试 |
|------|---------|---------------|
| `llm.chat_completions.bedrock_converse.basic.nonstream.works` | 区域 `us.` id，Converse | `llm_translation/test_chat_completions_regression_e2e.py` |
| `llm.chat_completions.bedrock_converse.basic.stream.works` | 区域 `us.` id，Converse stream | `llm_translation/test_chat_completions_regression_e2e.py` |
| `llm.chat_completions.bedrock_invoke.basic.nonstream.works` | 区域 `us.` id，Invoke | `llm_translation/test_bedrock_provider_matrix_e2e.py` |
| `llm.chat_completions.bedrock_invoke.basic.stream.works` | 区域 `us.` id，Invoke stream | `llm_translation/test_bedrock_provider_matrix_e2e.py` |
| `llm.chat_completions.bedrock_converse.response_headers.nonstream.works` | `llm_provider-*` 响应头 | `llm_translation/test_bedrock_provider_matrix_e2e.py` |
| `llm.chat_completions.bedrock_converse.response_headers.stream.works` | `llm_provider-*` 响应头，stream | `llm_translation/test_bedrock_provider_matrix_e2e.py` |
| `mgmt.model.test_connection.happy_path` | Test Connection，Bedrock Mantle | `management/test_model_test_connection_e2e.py` |

## 状态：这是供审阅的草稿

这些单元格是从代码库中枚举出来的，层级是第一版提案。在将该集合视为最终版本之前，已知需要敲定的事项：

- 层级只是提案，尚未批准；125 个 P0 要证明 fail-before-fix 是很多的，因此 P0 可能需要收紧
- 少数单元格需要支持性核查或删减（例如 `llm.embeddings.anthropic.*` 和 `reliability.perf.throughput.under_slo`）
- 认证在两个地方覆盖（`other.auth.*` 和 mgmt 授权断言）；需要决定边界，认证簇可能值得提升为独立模块
- P2 的"小众"单元格按设计各自代表大量集成/提供商的长尾，因此分母有意偏向 P0，而不是完整清单
