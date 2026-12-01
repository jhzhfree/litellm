# 转换测试

这些测试以 `TranslationTestCase` 上的字面量检查一次经过代理的请求：测试发送的 `litellm_endpoint` 和 `litellm_request`、假提供商必须收到的 `expected_provider_endpoint`、`expected_provider_headers` 和 `expected_provider_request`、它回复所用的 `mock_provider_response`，以及测试必须得到的 `expected_litellm_status_code` 和 `expected_litellm_response`。运行器会完整比较提供商请求体、除传输请求头外的每个提供商请求头以及 LiteLLM 响应体，因此新增、删除、重命名或移动字段都会导致失败。文件夹先按客户端端点、再按特性组织，例如 `translation/messages/reasoning/`。每个端点在 `<endpoint>/bases/<provider>.py` 中为每个模型保留一个完整的基准用例，命名为 `<MODEL>_TEST_CASE`（例如 `CLAUDE_SONNET_4_6_TEST_CASE`），由 `<endpoint>/basic/` 单独运行。特性用例是 `<MODEL>_<SCENARIO>_TEST_CASE = dataclasses.replace(<MODEL>_TEST_CASE, ...)`，以基准用例自身的名称导入它，而不是作为 `BASE` 导入，并且只列出它改变的字段

某些响应字段由 LiteLLM 在每次运行时生成，例如聊天补全的 `id` 和 `created`，或 responses 的 `id`、`created_at` 和输出消息 `id`。用例将这些字段写为 `unittest.mock.ANY`，因此该字段仍必须存在，但任何值都可通过。只对 LiteLLM 生成的值使用 `ANY`，绝不要对从提供商回复复制来的值使用

## 共享模板

每个客户端端点在 `<endpoint>/templates.py` 中有一个请求和一个预期响应。每个上游提供商端点在 `templates/<provider>.py` 中有一个请求和一个捕获的响应。Anthropic 试点中的三个客户端端点共享 `/v1/messages` 提供商模板。原生 Messages 复用提供商响应形状。这些是普通字典，不是调用生产转换器的构建器

基准模板数量是客户端端点数量的两倍，再加上受支持的上游端点格式总数的两倍。模型选择模板并覆盖其差异字段，而不是为每个模型再创建一个模板。流式和其他不同形状需要变体

例如，Chat Completions 的 Sonnet 基准绑定四个模板

```python
litellm_request={**CHAT_COMPLETIONS_REQUEST, "model": "anthropic/claude-sonnet-5-5"},
expected_provider_request={**ANTHROPIC_MESSAGES_REQUEST, "model": "claude-sonnet-5-5"},
mock_provider_response={**ANTHROPIC_MESSAGES_RESPONSE, "model": "claude-sonnet-5-5"},
expected_litellm_response={**CHAT_COMPLETIONS_RESPONSE, "model": "anthropic/claude-sonnet-5-5"},
```

共享样本来自 Sonnet 5.5 的捕获。添加另一个模型时会复用端点请求，并对不支持的特性做少量显式覆盖。用完全相同的请求进行一次实时捕获，检查其转换结果，然后在该模型的用例中覆盖不同的提供商和客户端响应字段。不要把 Sonnet 的捕获重新标记为另一个模型的实时证据。新的提供商端点需要自己的线格式模板，而不是另一段客户端对话

模板省略了 `model`，因此用例需显式绑定部署、提供商模型和返回的模型。保持捕获的 ID、内容、思考签名和用量完全不变。Messages 和 Responses 的试点用例保留其端点特有的捕获差异。原生 Messages 可以在提供商响应和客户端响应之间共享未变的内容和用量，而经过转换的响应字段仍作为独立记录的预期值

使用字典解包和新的嵌套值来构建覆盖，绝不要修改模板或其嵌套值。不要通过调用 LiteLLM 来计算预期转换结果。编辑共享模板时，请审查并运行每个使用它的用例。较旧的基准在迁移到匹配的实时证据之前保留其现有捕获

## 丰富的捕获示例

使用 Anthropic 的 `CLAUDE_SONNET_5_5_TEST_CASE` 基准作为丰富的对话示例。它们包含合成系统指令、多轮对话、两个只读工具定义、一次先前的工具调用及结果，以及一个带 `cache_control` 的后续请求。显式的高推理投入在 Chat Completions 中使用 `reasoning_effort`，在 Responses 中使用 `reasoning.effort`，在 Messages 中使用原生 `thinking` 加 `output_config.effort`。它们的提供商请求体是针对每个客户端端点分别捕获的，包括工具调用、思考签名和完整用量。在记录预期输出之前，保持该端点的原生请求形状并检查转换结果。LiteLLM 输出发生变化并不因为代理返回了它就自动正确

每个丰富的基准都捕获了一次真实的提供商缓存写入。其在 `prompt_caching/` 中派生的 `CLAUDE_SONNET_5_5_CACHE_HIT_TEST_CASE` 使用完全相同的请求和随后的真实缓存命中响应。CI 通过假提供商独立重放这些请求体，检查请求转换和用量换算，无需实时缓存或测试顺序。`cache_control` 配置提供商的提示词缓存，而 `cache: {"no-cache": true}` 防止 LiteLLM 的响应缓存绕过提供商

让专门特性的捕获与其原始请求保持配对。如果丰富某个基准改变了继承的请求，请重新捕获该特性或显式覆盖其请求，就像单独的 Anthropic 流式用例所做的那样。维护中的提供商/模型目标列表只存在于每日转换同步的自动化提示中，而不在第二个仓库清单里

`StreamingTranslationTestCase` 存储流式请求、确切的提供商请求以及提供商和 LiteLLM 的 SSE 帧。运行器精确比较解析后的帧，并检查它们拼接成的最终消息是否与 `expected_litellm_response` 一致，流式用例位于 `<endpoint>/streaming/`

转换测试使用的部署由整个测试套件共享，在 `proxy_config.yaml` 的 `model_list` 下声明，其中 `model_name` 等于 litellm 模型字符串，`api_base: http://127.0.0.1:8191`，并使用一个合成密钥。用例在其客户端请求中按字面量指定该部署。它们背后的假提供商是 `provider` fixture：pytest 进程内端口 8191 上的一个 `wire_server`，在测试首次请求时启动。测试通过 `provider.expect(...)` 排队其回复，并通过 `provider.received()` 读取代理发送的内容。使用它的测试一次只运行一个。每次测试后，如果有排队的回复从未被请求，或收到的请求从未被读取，fixture 就会失败；每次测试前，如果其间有请求到达，也会失败并指出前一个测试。它拒绝在 pytest-xdist 下启动，因此 `mcp` 和 `cost` 组不能使用它。客户端请求带有 `"cache": {"no-cache": True}`，因为代理会在 Redis 中缓存响应

转换用例中的提供商响应只从真实提供商捕获一次，并逐字存储。先针对假提供商运行新用例；代理发送的请求体就是该用例的 `expected_provider_request`。使用 1Password `Shared` 保险库（`/qa-keys`）中的密钥，将该请求体原样发送到真实提供商端点，只有提供商返回 2xx 时才存储该用例。只保留响应体并丢弃所有响应请求头，因为请求头带有组织 ID 和限流信息等账户标识符。切勿打印或保存你发送的请求头。提交前，检查响应体中不含密钥和任何账户标识符，例如组织 ID、ARN 中的 AWS 账户 ID、GCP 项目 ID 或 Azure 资源名称，并确认提示词是合成的。将该响应体粘贴为用例的 `mock_provider_response`，不要缩短 ID、词元计数或签名，并将思考签名等长而不透明的值移到模块级常量中，供 `mock_provider_response` 和 `expected_litellm_response` 共同使用。不要提交用于捕获的脚本
