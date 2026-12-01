# 实时端到端覆盖

针对代理实时 websocket 端点（`/v1/realtime`）的在线测试。一个支持 GA 协议的 websocket 客户端驱动所有提供商；代理将每个提供商的流规范化为 OpenAI GA 事件 schema，因此相同的断言适用于所有提供商，只有模型别名不同。

## 断言内容

对于每个配置好的提供商，`test_text_conversation` 检查会话生命周期（`session.created`，随后 `session.update` 被 `session.updated` 回显）、规范的响应序列（`response.created`、`response.output_item.added` 直到 `response.done`）、流式增量能否重建出非空的转录文本，以及 `response.done` 是否携带规范化后的用量。

`test_tool_call_round_trip` 检查完整的工具调用路径：模型发出规范化的 `response.function_call_arguments.done`，其中带有合法 JSON 参数以及匹配的 `function_call` 输出项，测试回传一个 `function_call_output`，随后的响应吸收该结果（出现温度 72）。这条原始 websocket 工具路径是工具调用的真值来源。

音频相关的接口自行配置各自的 OpenAI 和 Azure 部署。`TestRealtimeTranslation` 将口述的天气问题流式传入 `/v1/realtime/translations`，以法语为目标语言，并断言有翻译后的音频、法语转录文本以及一条已计费的支出记录。`TestRealtimeLiveTranscription` 将其流式传入 gpt-live-transcribe 上的 `/v1/realtime?intent=transcription`，断言各增量之和等于完整转录文本，且该会话已计费。`test_azure_ga_text_turn_is_answered_and_billed` 守护 Azure GA 部署上的一次纯文本交互，同样包含支出记录。

`test_pipecat_tool_smoke` 是通过 pipecat 增加的一层真实性测试，仅覆盖 openai、azure 和 gemini（不含 vertex_ai：在 pipecat 工具调用下原生音频实时模式不稳定，而原始 websocket 工具测试通过；参见 pipecat-ai/pipecat#2544）。其断言较粗；原始 websocket 仍然是权威。需要 `pipecat-ai`。

Pipecat 音频覆盖位于 `test_realtime_pipecat_audio_e2e.py`（VAD / 音频 I/O）。

## 资源配置

测试套件在会话开始时通过 `/model/new` 注册每个提供商的实时部署（`realtime_models` fixture），并在拆卸时删除它们，因此从不依赖静态或配置错误的网关 `model_list`。每个部署都以 `model_info.mode: realtime` 和带标记的唯一名称创建，其 `litellm_params` 将凭据指向网关在调用时解析的 `os.environ/*` 引用。下面的提供商表是真值来源；要修改或新增模型，请编辑 `realtime_client.py` 中的 `PROVIDERS`。

| 提供商 | 模型别名 | 上游模型 |
|----------|-------------|----------------|
| openai | `openai-realtime` | `openai/gpt-realtime-2` |
| azure | `azure-realtime` | `azure/gpt-realtime-2`（GA 协议） |
| gemini | `gemini-realtime` | `gemini/gemini-3.1-flash-live-preview` |
| vertex_ai | `vertex-realtime` | `vertex_ai/gemini-live-2.5-flash-native-audio` |

Bedrock 和 xai（`xai/grok-4-1-fast-non-reasoning`）受代理支持，但在它们在此处通过端到端测试之前，在 `PROVIDERS` 中保持注释状态；取消其条目的注释即可重新启用。

Azure 实时翻译被明确跳过，等待对间歇性缺失转录文本问题的调查，且不计为合格覆盖。OpenAI 翻译和其他 Azure 实时用例仍保持启用。根据 `tests/e2e/AGENTS.md`，当没有代理响应时，全套件存活探针会硬性失败；如果某个提供商的凭据或上游实时模型在网关上缺失，同样是硬性失败而非跳过。为网关配置每个提供商的凭据即可让其测试变绿。

## 运行

启动一个代理，并在其环境中设置提供商密钥（测试套件会自行注册部署），然后执行：

```
uv run pytest tests/e2e/llm_translation/realtime/ -v
```

当 `LITELLM_PROXY_URL`（默认 `http://localhost:4000`）上没有代理响应 `GET /health/liveliness` 时，整个套件在 setup 阶段硬性失败。
