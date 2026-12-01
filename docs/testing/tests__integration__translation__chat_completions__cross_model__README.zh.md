# Cross-model response contracts

每一行都向 `/v1/chat/completions` 发送 `CODING_AGENT_REQUEST`，仅更改 `model`。初始响应和后续响应必须满足独立定义的公共契约，并与其层级中 OpenAI 参考模型的标准响应结构一致。OpenAI 行改为与 Anthropic 比较，因此没有任何行与自身比较。

| 层级 | 模型版本 |
| --- | --- |
| Small | Haiku 4.5 和 5.5、GPT 5 Mini 和 5.4 Mini、GPT 5.6 Luna 和 6 Luna |
| Mid | Opus 5 和 5.5、Sonnet 5.5、Gemini 3.8 Flash 和 3.1 Pro Preview、GPT 5.6 Sol、6 Sol 和 6.1 Sol、GPT 5.6 Terra |
| High | Fable 5 和 5.1、Gemini 4 Argon、GPT 6 Astra |

这 52 行覆盖可访问范围内的 Anthropic 直连、OpenAI 直连、Vertex、Gemini 直连、Azure OpenAI、Azure AI 和 Bedrock Converse。Vertex Haiku 5.5 在录制时不可用，因此未包含在内。

请求包含系统指令、会话历史、之前的助手工具调用和结果、四个函数定义、自动并行工具、较低推理强度以及输出限制。每一行都会测试工具调用响应、原始流式传输、SDK 流组装，以及重放返回的助手消息和工具调用 ID 的后续请求。

## Assertions

先从 `test_cross_model_contract.py` 了解四种场景，再从 `contracts.py` 了解其要求

| 检查项 | 跨模型比较 | 与每行独立期望比较 |
| --- | --- | --- |
| 初始和最终响应 | 标准字段的存在性、类型和嵌套结构，包括索引 0 处的一个 choice | 完整响应，仅明确标记为传输生成的值允许变化 |
| 初始工具 | 两个不同 ID、function 类型、JSON 字符串参数，以及非空字符串 `search_code.query` 和 `run_tests.path` | 完全一致的 ID、名称和参数值 |
| 最终答案 | assistant 角色、非空文本、stop 结束原因、无工具调用 | 完全一致的最终文本和其他响应字段 |
| 原始流 | 相同的封装要求、有效工具索引、assistant 角色、一次 tool-calls 结束、最终用量和一个终止 `[DONE]` | 组装后的文本、工具 ID、名称、解析后的参数值、推理内容和上报的用量计数器 |
| SDK 流 | 通过 `OpenAI.chat.completions.stream()` 完成相同的工具调用契约 | 与原始流相同的独立记录消息和用量值 |
| 提供商请求 | 除模型外共享的客户端请求 | 完全一致的方法、目标、相关请求头和完整请求体，包括重放的助手消息和工具结果 |

`response_structure()` 比较递归形状，而不比较生成的值。ID、时间戳、文本、参数值和词元计数在不同模型之间可能不同。初始工具形状单独比较，与工具顺序无关。内容可以是文本或 null。最终消息中缺失、为 null 或为空的 `tool_calls` 均视为等价。

`OPTIONAL_FIELDS` 列出了存在与否可合理变化的标准字段，包括 `system_fingerprint`、`service_tier`、`logprobs`、`refusal`、`annotations`、`audio`、旧版 `function_call` 和用量详情对象。这些字段存在时会验证其类型，但不会跨模型比较其存在性。`PROVIDER_EXTENSIONS` 明确列出了不参与此比较的提供商特定字段，包括推理格式和 Vertex 元数据。未列出的字段不会被静默丢弃。

流式用例存储 `expected_litellm_message` 和 `expected_litellm_usage`。消息值在拼接增量并解析工具参数 JSON 后进行比较，因此空白和分块边界无关紧要。推理文本、思考签名、脱敏数据和加密推理项必须保留。推理项为空的 `content` 列表可以省略。思考索引属于传输元数据，不作为内容比较。单独的 SDK 组装检查会强制要求增量与 SDK 兼容。

用量要求为非负整数计数，提示和补全计数为正数，并满足 `total_tokens == prompt_tokens + completion_tokens`。完整归一化用量必须等于独立期望的计数器，包括缓存词元、推理词元以及派生的文本/缓存明细。缺失、变化或意外的计数器都会导致失败。仅排除为 null 的可选字段、明确列出的提供商元数据/重复计数器以及计算得到的 `cost`。因此，即使调整总数，错误的提示计数仍会失败。

原始流检查按索引组装工具名称和参数片段。SDK 检查单独使用 `OpenAI.chat.completions.stream()`，且不移除推理字段。全部 52 项 SDK 检查都会运行，包括 7 个 Haiku 行。[LIT-9653](https://linear.app/litellm-ai/issue/LIT-9653) 已在 [#46611](https://github.com/BerriAI/litellm/pull/46611) 中修复，因此不再跳过 Haiku。

## Recorded upstreams

这些用例使用 `TranslationTestCase` 和 `StreamingTranslationTestCase`、共享客户端和提供商模板，以及翻译运行器。现有模型基础保持不变，Agent 场景使用 `dataclasses.replace`。没有基础的模型会在 `chat_completions/bases/` 中创建一个。`case.py` 中的三个层级元组对这些用例进行分组，无需第二种捕获格式或 JSON 加载器。

原生提供商请求和响应使用共享的合成会话录制。常规 CI 通过 `SharedProvider` 和真实代理重放它们。流式用例使用独立的期望消息值和上报用量，而不是固定生成的分块 ID 或依赖传输的分块边界。分块 ID 在同一流内必须保持一致。Bedrock 帧使用共享运行器的 AWS event-stream 编码。CI 不需要真实的提供商凭据。

要刷新某一行，请按照父级翻译 README 中的捕获流程，并使用 `CODING_AGENT_REQUEST`。在每次调用提供商之前深拷贝请求，防止提供商转换影响后续捕获。捕获初始调用、启用流式和使用量的同一请求，以及根据返回的助手消息和 `TOOL_RESULTS` 构建的后续请求。

将项目路径、签名、加密推理和脱敏块替换为合成值，并保留响应与其后续请求之间的关系。保持文档记录的 Gemini 跳过验证签名不变。目标使用合成部署的 API 基础地址，因此 OpenAI 目标省略 `/v1`，Vertex Anthropic 流式目标包含 `?alt=sse`。

不要使用 LiteLLM 转换器生成期望值。将模型的合成部署添加到共享代理配置中。复用 `chat_completions/templates.py` 中的公共请求以及 `translation/templates/<provider>.py` 中对应的线上请求。仅将模型特定差异存储在基础或 Agent 变体中。根据提供商自身的帧填充流式消息和用量期望，包括任何上报的可选计数器。将其初始、后续和流式用例添加到相应的层级元组。

## Run

断言验证拒绝了 2,179 个格式错误的有效载荷，同时 137 个有效对照通过。它覆盖缺失或多余字段、错误类型、拆分的 choice、变化的工具参数、丢失的推理内容，以及缺失、变化或意外的用量计数器。一个带有 `cached_tokens=600` 的合成正对照也会拒绝丢弃或更改该值。这些是断言级变异，而非历史生产版本重放，录制的矩阵本身不测试非零缓存命中。

```bash
INTEGRATION_WORKERS=2 .venv/bin/python tests/integration/run.py providers \
  tests/integration/translation/chat_completions/cross_model/test_cross_model_contract.py
```

首个请求不覆盖图像输入、严格结构化输出、非零缓存命中、搜索引用、拒绝或截断。即使提供商使用 Responses 或 Messages，它也只测试面向客户端的 Chat Completions 端点。缺少的触发场景（例如工具之前存在多个 Responses 消息项）需要单独的变体。计时、超时、语义缓存状态、最小 SDK 安装和回调需要其他测试组。仅凭这些断言无法证明稳定版本发布门禁能够阻断回归。
