## 分层

- `gateway-inference`（服务）-> `inference-<fmt>`（某个 API 的调用）-> `inference`（共享基础）
- 本 crate 是每个格式 crate 所依赖的共享基础
  - `Error`（`src/error.rs`）、`CallOptions`（`src/lib.rs`）、`CallContext`（`src/context.rs`）
  - 诊断 span（`src/diagnostic.rs`）、出站发送与签名（`src/outbound.rs`）、提供商解析（`src/provider.rs`）、`CoreResources`（`src/resources.rs`）
  - 响应缓存（`src/caching.rs`）：`Cachable`、`StreamCachable`、`CacheRequest`、`CallCache`、`execute_unary`、`execute_streaming`、流捕获
  - 共享的测试辅助函数属于 litellm-inference-testing，仅作为开发依赖使用
- 此处不出现任何 API 格式名称。特定于格式的代码、常量、测试和测试构建器位于各自的 `inference-<fmt>` crate 中
- 绝不要从这里依赖 `inference-*` crate

## 格式 crate

- `inference-chat`、`inference-messages`、`inference-responses`、`inference-ocr`、`inference-transcription`，每个 API 一个
- 每个 crate 拥有自己的入口点、路由请求类型（`*Request<'a>`）、凭证回退、提供商分发，以及运行提供商配置的处理程序胶水代码
- 每个 crate 拥有自己的 `Protocol`、`Cachable` / `StreamCachable` 实现、常量和测试
- `inference-*` 只负责编排
  - 共享的 API 数据契约属于 `litellm-llms-types`
  - 适配器契约和共享的转换机制位于 `llms/src/base_llm/<format>/`
  - 提供商策略位于 `llms/src/<provider>/<format>/`
- 选择具体的适配器，然后调用它们的契约，而不要将某个提供商的策略应用到每次调用上
- 路由类型描述调用信封（call envelope）和执行状态，而不是复制公共 payload schema
- 特定于格式的规则放在该 crate 的 `AGENTS.md` 中

## 路由

- 主机（host）从共享的 `CoreResources`、HTTP 设置和密钥源组装路由对象
  - 每条路由拥有自己的提供商客户端和认证依赖
  - 网关路由的生命周期与网关相同。Python 每次调用都从其设置快照组装路由
- 调用将 `Interceptors` 和可选的 `ObservationSender` 分开传递
  - 无钩子时使用 `&()`，无观察器时使用 `None`
  - 处理程序接受 `Interceptors`，绝不接受具体的 `ChannelInterceptors`
- 构造不做任何工作。准备工作和生命周期观察从 future 被轮询时开始
- 原生观察器通过共享的调用运行器接收开始和终止事件。流会保留其生命周期直到耗尽、出错或被丢弃。托管路由（hosted routes）将终止观察交给其驱动
- 托管格式的 `route.rs` 声明具体的 `Protocol` 和一个路由方法，该方法接收带类型的请求，并通过 `hosted_call` 构建一个 `litellm_host::call::HostedMachine`。音频转录没有托管机器，直接返回其响应
  - 共享的调用管道负责流的开启、交付、背压和分离
  - 请求解码属于机器启动之前的边界
  - 路由闭包只提供执行依赖和特定于路由的主机能力
  - Python 使用自己的共享驱动，并保留调用方任务的回调执行
- 不属于此处的内容：服务 HTTP（axum 路由、提取器）、配置文件读取、灰度发布（rollout）状态、数据库，或任何形式的回调执行。路由以机器的形式运行，产出主机操作和调用事件。哪些集成消费这些事件是主机的事

## crate 边界

- 依赖只向下指向。Python 包名标识对应物，而非归属关系
- `litellm-llms-types` 拥有共享的推理 API 契约，按格式分组：纯 serde 数据和形状校验，无 I/O
- `litellm-core-utils` 对应 `litellm/litellm_core_utils/`：纯辅助函数（提供商解析、提示词工厂、调用参数、设置查找和分层合并），无网络 I/O
- `litellm-http` 是 Rust 专用且路由中立的：设置解析、池化的 `reqwest` 客户端、TLS、代理、SSRF 安全的媒体获取器、请求和头部辅助函数，以及传输错误
- `litellm-llms` 对应 `litellm/llms/`：`base_llm/<api>/transformation.rs`、`<provider>/<api>/transformation.rs` 和 `base_llm/ocr/handler.rs`
- `litellm-inference-<fmt>` 对应路由包（`litellm/ocr/`、`litellm/messages/` 等）
- 提供商代码绝不从 `inference` 或 `inference-*` 导入
- 处理程序属于 `inference-*` 或 `llms`，绝不属于主机 crate
- 每个条目都从其规范路径导入。绝不重新导出其他 crate 的条目，也不要给某个条目提供第二条公共路径。唯一允许的重新导出是：私有子模块将其条目暴露在模块根目录（`mod error; pub use error::Error;`），以及每个格式 crate 的 `pub use litellm_inference::Error;`，后者保留了拆分前 `<fmt>::Error` 的名称

## 错误放置

- [rust-error 技能](../../litellm-rust/.agents/skills/rust-error/SKILL.md)决定每个 crate 的错误形态。本节决定某个失败属于哪个 crate 和模块
- 一个失败只声明一次，由引发它的最低层 crate 声明
  - 其上的每个 crate 都将其嵌套在一个变体中并委托其谓词，正如 `Error::Llm`、`Error::Auth` 和 `Error::Http` 所做的那样；或者在其含义发生变化时，在共享的 `From` 中转换一次，正如 `From<litellm_llms::Error>` 对 `Unsupported` 所做的，以及 `From<litellm_http::Error>` 对签名器计算出的头部所做的那样
  - `Error` 为每个格式 crate 收集路由失败，绝不重新声明更低层 crate 已引发的变体。路由用 `Error::invalid_request` 和 `Error::invalid_response` 构造转换失败，并用 `Error::after_send` 归并发送之后引发的一切；调用方通过 `declined()`、`is_request()`、`is_response()`、`is_missing_credential()`、`dispatched()`、`upstream_response()` 和 `rejected_request()` 来查询，而不是匹配嵌套变体
- 作用域跟随概念，而非第一个调用方
  - `litellm-llms` 的 `<provider>/` 下的错误类型对该提供商私有：其他提供商以及 `base_llm` 中的任何内容都不得导入它
  - 两个提供商或两个路由都可能遇到的失败（wire framing、流事件解码、格式错误的提供商响应）属于拥有该概念的 crate：framing 属于 `litellm-framer`，转换层属于 `litellm_llms::Error`
- `litellm_llms::Error`（`crates/llms/src/error.rs`）是所有提供商和 API 唯一的转换错误。`base_llm/ocr/error.rs` 是已记录在案的例外，直到 OCR 并入其中为止

## 响应缓存与计量

- 通过 `route.with_cache(cache)` 附加一个 `litellm_cache_response::ScopedCache`。带缓存和不带缓存的路由使用相同的 `execute` 和 `machine` 方法
- `CallOptions` 携带无作用域的 `CachePolicy` 和观察设置。每次调用的策略绝不替换已附加的作用域或服务
- 提供商传输不拥有缓存编排。流捕获保留在 `src/caching.rs` 中
- 本 crate 和格式 crate 拥有请求身份、带类型的响应重建，以及流捕获与重放
- `cache-response` 拥有缓存策略、命名空间、作用域编码、带版本的信封（envelope）和新鲜度
- SDK 显式选择共享作用域。网关在附加其服务之前，从经过认证的身份派生出隔离的作用域
- 对于提供商结果和缓存结果，`ExecutionFacts` 都通过等待的 `ResultReady` 主机操作交付，且发生在公共响应处理或流开启之前
  - facts 携带解析出的模型/提供商和结果来源，包括命中的 key
  - 用量（usage）仍保留在带类型的响应或交付的流中，由完成和取消决定实际报告了什么
  - 被动观察不是一种计量交付机制
- 推理层不计算价格、不扣减预算，也不更新限流计数器
  - 遗留的 Python 回调适配器将执行事实转换为现有的 Python 日志契约。在该路径上，Python 仍是计量的拥有者
  - 原生网关计量属于网关依赖，与 `host-python` 无关
  - 响应缓存服务不暴露任何协调计数器或预留 API。共享一个 Redis 部署并不意味着响应存储与计量协调是同一个依赖
- 缓存查找发生在提供商准备、凭证解析和请求拦截器之后
  - key 描述有效的提供商 URL、经过认证的头部和重写后的请求体
  - 已签名的请求会绕过缓存，直到签名身份拥有稳定的缓存表示
