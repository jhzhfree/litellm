# 规则

## 范围

- 本 crate 对应 `litellm/llms/`：基础配置 trait 位于 `src/base_llm/<format>/`，提供商转换位于 `src/<provider>/<format>/transformation.rs`
- 传输（客户端、媒体获取、请求头辅助函数、传输错误）位于 `litellm-http`。crate 分层参见 `../inference/AGENTS.md`

## 分层

- `litellm-llms-types` 拥有 API 数据契约
- `src/base_llm/<format>/` 拥有适配器契约和与提供商无关的机制。它绝不导入提供商，也不在 trait 默认值、归一化或上下文默认值中嵌入提供商策略
- `src/<provider>/<format>/` 拥有该提供商的实现和策略
- `inference-<format>` 拥有调用编排
- 这些是预期的边界，并不表示所有代码都已经满足它们

## 提供商目录

- `src/<provider>/` 保存提供商范围的策略：凭据、认证、端点、模型能力。`common_utils.rs` 表示在该提供商的各格式之间共享，而不是跨提供商共享
- 被该提供商多个格式使用的共享常量和线上类型放在 `litellm-llms-types/src/providers/<provider>/`
- 当某个提供商的策略适用于后端时，它可以显式复用另一个提供商的辅助函数（Bedrock、Vertex 和 Azure 对 Claude 复用 `anthropic/messages` 的塑形）。这并不使该策略成为全格式通用的
- 纯粹的请求负载重写属于转换，而不是传输处理器，即使文件名为 `handler.rs`

## AGENTS.md 约定

- 每个文件以 `# rules` 开头，然后是 `# references`，两者都保持简洁的要点形式。较长的 `# rules` 拆分为 `##` 主题小节
- 只有当一个目录确实增加了内容时才为其添加 AGENTS.md：偏差、显式复用另一提供商，或其他文件未列出的上游文档。没有 AGENTS.md 的目录遵循最近的父级
- 每个 `src/<provider>/<format>/` 目录都要有一个，因为它对接自己的上游端点
- 规则放在仍然成立的最高层级文件中。绝不重复父级的规则
- 每个上游 URL 只出现在一个 AGENTS.md 中，即拥有该契约的那个文件。其他文件通过路径指向该文件
  - 格式规范：`litellm-llms-types/src/formats/<format>/`
  - 提供商线上类型文档：`litellm-llms-types/src/providers/<provider>/`
  - 提供商范围文档（认证、错误、区域）：`src/<provider>/`
  - 单个宿主的端点文档：`src/<provider>/<format>/`

## 流式传输

- 每种格式的 `src/base_llm/<format>/streaming.rs` 都暴露相同的三个名字：`event_stream`（字节到类型化事件）、`decode`（整个流到类型化事件）和 `encode`（一个类型化事件到 AI-SecurityGw 代理发送给客户端的 SSE 帧）。调用方使用模块路径，绝不使用厂商前缀
- SSE 分帧、`[DONE]` 和通用辅助函数位于 `src/base_llm/sse.rs`。Messages 帧是 `event:` 加 `data:`；Chat Completions 和 Responses 帧是裸 `data:`，与 Python 代理写入的方式一致
- 解码是严格的：格式错误的事件，或 Messages 流上的 `[DONE]`，都是 `InvalidResponse` 并结束流。Python 从不会以这种方式让流失败；这种差异是刻意的，`src/base_llm/sse.rs` 列出了 Python 针对每种格式的行为。在事件中间被切断的流会丢弃该事件，这是 SSE 规范的要求
- 什么会结束或失败流属于该格式的事件类型（`is_terminal`、`is_failure`）。`inference/src/caching.rs` 中缓存的成功检查仍然匹配类型字符串；应将其迁移到类型化事件上，而不是增加新的字符串匹配

## Python 对照

- Python 路径用于识别对应物，但不规定 Rust 模块名称或类层次结构。保留行为和概念，而不是结构
- 职责相同时保留操作和参数名。Rust 类型保留 Python 名称，但采用 Rust 缩写大小写（`BaseOCRConfig` -> `BaseOcrConfig`）。Python 私有辅助函数去掉前导下划线
- Rust 独有的辅助函数使用不同的职责名称，而不是重用 trait 方法名
- 对于未改变的继承行为使用 trait 默认值，对于共享的提供商行为使用显式委托。Config trait 代表真实的提供商契约，因此不要用额外 trait 重建继承关系
- 每个提供商格式都要写出自己的 `impl Base<Format>Config for <Provider><Format>Config`。不要通过跨提供商的单一包装器路由多个提供商的方法
- 对齐转换时以基础 OCR 和 Mistral OCR 对照为参考

## 方法顺序

- OCR 配置：支持的参数、凭据元数据和连接解析、健康检查输入、参数映射、环境校验、URL、请求、异步请求、响应、异步响应、错误转换
- 其他格式：参数支持和映射、环境校验、URL、请求、响应，然后是 Rust 独有的运行时钩子
- 常量和数据类型在配置之前，私有辅助函数按操作顺序放在配置之后，测试最后

## 已知的部分移植

- `AnthropicConfig`、`AmazonConverseConfig` 和非 OCR 基础 trait 是部分实现。保留它们的接收门控、透传和宿主回退契约
- `OpenAiResponsesApiConfig` 实现了 WebSocket 转换和直接 HTTP Responses，但没有 Python 中针对特定模型的参数重写或 Responses 到 Chat 的模拟
- OpenAI 兼容的 Responses 宿主（`openrouter`）将 OpenAI 请求和响应转换作为自由函数复用，只拥有自己的凭据和 base URL
- Chat 的 `supported_openai_param_mappings` 列出 OpenAI/提供商名称对，与 Python 只列名称的列表不同。音频的 `map_transcription_params` 是 Rust 的过滤辅助函数
- 认证解析在配置和 `inference-<format>` 的路由准备之间拆分

## OCR 细节

- `BaseOcrConfig::prepare_request` 与 Python 的 HTTP 处理器准备过程一致。`validate_request_body` 是 Rust 独有的
- `src/base_llm/ocr/error.rs` 和 `document.rs` 是 Rust 独有的：与路由共享的 OCR 错误分类和内联文档辅助函数
- Mistral 认证密钥处理以及顶层响应 extra 的保留与 Python 不同。布局重构必须保持这些行为及其测试

## 代码

- 提供商选择认证和请求头策略，共享的认证和 HTTP 基础设施负责应用它们。通用配置查找使用现有的配置工具
- 按操作选择遍历方式（逐块 map、filter，或当块之间互相依赖时整条消息处理）。只在出现重复职责时添加抽象

## 测试

- 使用具名的 `#[rstest]` 用例而不是循环，用 `#[fixture]` 做设置，用 `#[with(...)]` 做覆盖
- 验证可观察的认证优先级、请求头、序列化、透传和转换，绝不验证代码结构
