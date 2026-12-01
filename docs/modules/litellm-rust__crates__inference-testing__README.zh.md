# 真实提供商路由测试

每个路由 crate 拥有自己的 `tests/live.rs`。针对该路由支持的行为，使用具名的 `rstest` 提供商用例。共享设置位于 `litellm_inference_testing::live` 中，包含生产 HTTP 设置、认证服务、环境密钥和一个截止时间

这些测试针对真实提供商执行 Rust 路由。它们不证明 Python 等价性、网关授权、计费持久化或智能体兼容性。这些属于相应的边界测试套件和网关测试套件

所有真实用例都使用 `#[ignore = "calls a real provider, requires credentials and a live model"]`。普通的 Cargo 运行会将它们报告为已忽略。被显式选中的用例在凭据缺失、模型不可用、提供商错误或超时时会失败。绝不要提前返回并把缺失的覆盖当作通过

将 `LITELLM_LIVE_<ROUTE>_<PROVIDER>_MODEL` 设置为测试账户可用的最新模型。该模型没有编译时的默认值，因为供应商的可用性变化独立于 LiteLLM。凭据使用该提供商现有的配置，而不是另一套仅用于测试的密钥约定。运行测试前请在 shell 中导出凭据。测试框架不会加载 `.env`，也不会在测试运行期间修改进程环境

## Messages

补全检查文本和词元用量。流式消费 SSE 直到结束，并检查文本、词元用量和终止事件。工具往返会请求一次工具调用，并将其返回的 ID 连同结果发回。每个用例都检查提供商的执行事实，并拒绝缓存结果

Messages 的设置和断言位于 `inference-messages/tests/live/support.rs`。`tests/live/` 下的提供商模块选择各自的载荷和工具策略。共享辅助函数会完整消费流，并为后续请求重建文本、思考签名和工具参数

最初的提供商用例是 `vertex_ai` 和 `edenai`。一个已注册的被忽略用例代表可用的覆盖，而不是它已针对该提供商通过的证据

显式运行某个提供商的用例

```bash
LITELLM_LIVE_MESSAGES_VERTEX_AI_MODEL=<claude-model-on-vertex> \
  cargo test --manifest-path litellm-rust/Cargo.toml \
  -p litellm-inference-messages --test live vertex_ai \
  -- --ignored --nocapture --test-threads=1
```

对于 Vertex AI，将 `LITELLM_LIVE_MESSAGES_VERTEX_AI_MODEL` 设置为该项目所在区域内发布的 Claude 模型。凭据、项目和位置通过生产环境的 Rust GCP 认证解析，来源为 `GOOGLE_APPLICATION_CREDENTIALS` 或 `VERTEXAI_CREDENTIALS`，以及 `VERTEXAI_PROJECT` 和 `VERTEXAI_LOCATION`

Vertex AI 用例位于 `inference-messages/tests/live/vertex_ai.rs`。它们覆盖普通消息和系统消息、文本流式，以及完整的和流式的工具往返。工具用例使用自动选择，因为当前的 Claude 模型拒绝强制的 `tool_choice`。每个用例仍然要求一次工具调用，检查其参数，并发送工具结果

对于 EdenAI，设置 `LITELLM_LIVE_MESSAGES_EDENAI_MODEL` 和 `EDENAI_API_KEY`，并选择 `edenai`。EdenAI 的真实覆盖需要生产令牌，因为沙箱令牌返回的是虚拟响应

EdenAI 用例位于 `inference-messages/tests/live/edenai.rs`。它们覆盖系统消息、可移植缓存提示、提供商报告的成本交接、文本流式，以及完整的和流式的工具往返。成本断言将公共响应与执行事实进行比较，而不是固定某个供应商的价格
EdenAI 的工具用例使用自动选择，因为当前的 Claude 模型拒绝强制的 `tool_choice`。测试仍然要求一次工具调用，并验证其参数和后续响应

其他工具用例需要支持强制 `tool_choice` 的模型，除非某个提供商的章节另有说明。提供商的拒绝会使选中的用例失败，而不是跳过它

通过测试名称选择某个行为，例如 `completion::case_1_basic`。要在不联系任何提供商的情况下列出所有可用单元

```bash
cargo test --manifest-path litellm-rust/Cargo.toml \
  -p litellm-inference-messages --test live -- --list
```

对于其他路由，复用 `LiveResources`、`model` 和 `within_deadline`。将载荷构造和响应断言保留在该路由的测试文件中。只添加受支持的提供商行为，并记录任何缺口，而不是用 mock 替代或跳过失败。串行运行用例，以保持支出和限流可预测
