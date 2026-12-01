# LLM 翻译测试覆盖矩阵

范围：代理的两个翻译表面，针对真实代理进行端到端测试。

1. **透传** - 客户端使用提供商的原生 API（Gemini `generateContent`、Anthropic `/v1/messages`）；代理将其转发，但仍然记录一条带成本的 `SpendLogs` 行（`call_type="pass_through_endpoint"`）。路由：`/gemini`、`/anthropic`、`/vertex_ai`、`/openai`、`/bedrock`、`/cohere`、`/mistral`、`/vllm`。
2. **非透传** - 客户端使用 OpenAI 格式（`/chat/completions`、`/embeddings`）；litellm 负责与提供商之间的双向转换。

每一类在生产环境中都必须工作的两个轴：**透传 vs 非透传** 以及 **流式 vs 非流式**，并且每个单元中 **成本记录** 和 **工具调用** 都要正常工作。

配套：真实测试套件 `test_passthrough_e2e.py`（本目录）。非透传的 chat/embedding 单元由 `../spend_tracking/` 覆盖。

级别：`live` 表示真实提供商 + 代理 + SpendLogs 行；`unit` 表示 mock。
状态：`covered` / `partial` / `gap`。

---

## 透传端点（原生提供商格式）

| 提供商 | 非流式 | 流式 | 工具调用 | 成本记录 | 状态 |
|----------|---------------|-----------|------------|-------------|--------|
| Gemini (`/gemini/v1beta/models/{m}:generateContent` / `:streamGenerateContent`) | live | live | live | live | **covered** |
| Anthropic (`/anthropic/v1/messages`) | live | live | live | live | **covered** |
| Vertex AI (`/vertex_ai/v1/projects/{p}/locations/{loc}/.../models/{m}:generateContent`) | live | - | - | live | **partial** |
| OpenAI / Bedrock / Cohere / Mistral / VLLM | - | - | - | - | gap |

每个已覆盖的单元都断言：`call_type == "pass_through_endpoint"`、`spend > 0`、`status == "success"`、正确的 `custom_llm_provider`/`model`，以及通过 `x-litellm-call-id` 请求头关联的行。Gemini 非流式还固定了 `request_tags` 的传播；流式固定 `chunks > 0` 之后出现一条带成本的行；工具测试断言提供商发出了工具调用（`functionCall` / `tool_use`）且该调用被计费。

透传的成本在成功处理器中计算：将原生响应转换为 `ModelResponse` 并调用 `litellm.completion_cost()`；对于流式，分块会被缓冲并在流结束后计费。这是最可能静默出错的路径，也是 mock 无法证明其工作的路径。

## 非透传端点（OpenAI 兼容转换）

| 模态 | 非流式 | 流式 | 工具调用 | 成本记录 | 状态 |
|----------|---------------|-----------|------------|-------------|--------|
| Chat | live (spend suite) | live (spend suite) | gap | live | partial |
| Embeddings | live (spend suite) | n/a | n/a | live | covered |
| Responses（Azure code_interpreter 容器文件） | live | live | live | gap | partial |
| Image / audio / rerank / realtime | - | - | - | - | gap |

## 本套件的文件

| 测试 | 单元 |
|------|------|
| `test_gemini_passthrough_nonstreaming_logs_cost` | gemini 原生、非流式、成本 + 标签 |
| `test_gemini_passthrough_streaming_logs_cost` | gemini 原生、流式、成本 |
| `test_gemini_passthrough_tool_call_logs_cost` | gemini 原生、工具调用、成本 |
| `test_anthropic_passthrough_nonstreaming_logs_cost` | anthropic 原生、非流式、成本 |
| `test_anthropic_passthrough_streaming_logs_cost` | anthropic 原生、流式、成本 |
| `test_anthropic_passthrough_tool_call_logs_cost` | anthropic 原生、工具调用、成本 |
| `test_vertex_passthrough_via_managed_model_logs_cost` | vertex_ai 原生、非流式、成本 |
| `test_service_account_key_reads_container_file_by_native_id` | azure responses code_interpreter、非流式、原生容器 ID、服务账号密钥 |
| `test_service_account_key_reads_container_file_created_by_a_streamed_response` | azure responses code_interpreter、流式、原生容器 ID、服务账号密钥、紧接 `[DONE]` 之后上传 |

Vertex 像 gemini/anthropic 一样将凭据保留在代理上，但部署是在运行时添加的，而不是在网关配置中声明的：测试使用 `use_in_pass_through` POST `/model/new`，代理便为该部署的服务账号注册 `/vertex_ai` 路由，然后在拆卸时删除它。透传调用只发送其 litellm 虚拟密钥（`x-litellm-api-key`），不发送上游 bearer，代理自行铸造 Vertex 令牌。凭据（`VERTEXAI_PROJECT` / `VERTEXAI_CREDENTIALS`）从代理使用的同一环境中读取，因此测试从不铸造令牌。

## 缺口

- Vertex 流式 / 工具调用透传（非流式 + 成本现已覆盖）。
- OpenAI / Bedrock / Cohere 透传（形式相同；待提供商凭据配置后添加）。
- 通过 `/chat/completions` 的非透传工具调用端到端 + 成本。
- Image / audio / rerank / responses / realtime 翻译 + 成本。
- 流式成本注入（`include_cost_in_streaming_usage`）；客户端断开连接时的透传（部分用量记录）。

## 添加提供商/模态

用原生调用扩展 `PassthroughClient`（它从 `ProxyClient` 继承密钥、清理和 SpendLogs 轮询），然后添加一个调用它、`require_successful_call(result)` 和 `_costed_row(...)` 的测试。

## 时序

透传支出在响应之后异步记录，并落在 `proxy_batch_write_at`（约 60 秒）周期上，因此成本断言会轮询 `/spend/logs?request_id=<x-litellm-call-id>` 直到截止时间。流式成本只有在流被完全消费后才能得知。
