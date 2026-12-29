# AI安全网关开发知识库

本文档是把当前仓库的代码、规范文档和 ADR 通读后整理出的开发参考，覆盖技术架构、编码规范、功能清单、设计原理和开发注意事项，目标是让后续开发不用从零开始翻代码。

这是一份快照，基准是分支 `ai-gw-1-test`，提交 `0b853b144b`，整理日期 2026-12-13。仓库里的具体行号、目录数量和 provider 数量会随提交变化，遇到不一致时以源码为准。

## 0. 文档的权威顺序

本知识库是二手整理，不是权威规范。冲突时按下面的顺序取值，并顺手修正本文档。

1. 源码和运行的代理行为是最终事实。
2. `docs/tooling/AGENTS.md` 是编码与流程的最高规范，根目录的 `AGENTS.md` 是指向它的软链。
3. `docs/product/ARCHITECTURE.zh.md` 是分层与请求流的权威说明。
4. `docs/product/CONTRIBUTING.md` 和 `.github/CONTRIBUTING.md` 是贡献流程规范。两者对成本模块路径的描述有冲突，新增计费代码以 `.github/CONTRIBUTING.md` 和 `litellm/cost/` 的实际布局为准。
5. `docs/architecture/` 和 `docs/adrs/` 记录"为什么这样设计"，`docs/adrs/` 里放的是软链，实体在 `docs/architecture/`。
6. `docs/product/LOCAL_DEV.md` 是本机联调规范。

仓库根目录大量文件是软链，真实文件集中在 `docs/tooling/` 和 `docs/product/`。改动前先读目标目录的 `AGENTS.md`，全仓有 200 多份，绝大多数在 `litellm/rust/crates/` 下。

## 1. 项目定位与分支现状

本项目是把不同厂商的 LLM API 统一成 OpenAI 格式的 Python SDK，外加一个建立在该 SDK 之上的 AI 网关。两种使用形态是 Python SDK（`import litellm`）和 AI 网关（`litellm[proxy]`）。版本见 `pyproject.toml`，为 `1.114.0`。

当前分支 `ai-gw-1-test` 相对默认分支 `main` 的 merge-base 是 `c5491f52acd`，有约 2247 个文件变更。绝大多数变更集中在 UI、i18n、Dashboard、身份平台和定制护栏，后端核心 `main.py`、`utils.py`、`router.py` 相对主线几乎没有逻辑差异。所以这是一个以产品化和本地化为方向的派生分支，不是后端分叉，阅读后端架构时基本等同于当前主线。

本分支相对上游的主要增强如下。

| 增强 | 说明 | 关键位置 |
|---|---|---|
| 产品品牌 | 包装为"AI安全网关"，新增中文产品和软著材料 | `docs/product/docs__PRODUCT_MANUAL.md` |
| Keycloak 身份平台 | realm、OIDC 联邦、企业微信登录、agentctl 工作负载注册、DPoP | `identity-platform/`、`docs/identity/` |
| 4 个自定义护栏 | 财务数据防外泄、敏感话题、外联工具封禁、文件上传管控 | `custom/litellm_custom/*_guardrail.py`、`deploy/proxy_config.yaml` |
| 中英双语 | 约 341 个 `.zh.md`，Keycloak 中英切换，护栏提示语按 locale 切换 | `litellm/proxy/guardrails/violation_messages.py` |
| 企业能力内置 | `litellm/proxy/auth/litellm_license.py` 的 `is_premium()` 无条件返回 True | 同上文件 `:120-128` |
| 离线与隔离部署 | 拆分镜像、本地挂载成本表和策略模板 | `deploy/offline-release/`、`deploy/dev-isolated/`、`deploy/docker-compose.prod.yml` |
| 第三方 Agent 接管 | A2A 多版本兼容、任务接管、人工接手、紧急停用 | `docs/product/docs__THIRD_PARTY_AGENT_TAKEOVER.md` |
| 端点懒加载 | 40 个 lazy feature 按需 import，空闲时省约 700 MB 内存 | `litellm/proxy/_lazy_features.py` |
| 独立控制面 | 独立 FastAPI 应用，含 audit、dataplanes、fleet、roles | `litellm/proxy/control_plane/main.py` |

## 2. 技术架构

### 2.1 四层结构

```
客户端 -> AI Gateway(proxy/) -> SDK(litellm/) -> LLM Provider
         鉴权/限流/预算/路由     变换/调用/归一化     厂商真实 API
```

| 层 | 位置 | 职责 |
|---|---|---|
| 接入层 | `litellm/proxy/` | FastAPI 路由、鉴权、限流、预算、管理端点 |
| 编排层 | `litellm/router.py`、`litellm/main.py`、`litellm/llms/custom_httpx/` | 路由选择、重试回退、HTTP 编排 |
| 转换层 | `litellm/llms/{provider}/{api}/transformation.py` | 每个 provider 的请求变形与响应归一化 |
| 数据层 | `litellm/models/`、`litellm/repositories/`、`schema.prisma` | 实体定义与数据访问，SDK 与网关共用 |

网关自己不实现 LLM 调用，内部用的就是 SDK，所以同一个请求先经过 `proxy/` 再进入 `litellm/`。这条链是理解一切讨论的骨架。

### 2.2 一次请求的完整链路

以 `POST /v1/chat/completions` 为例。

1. 中间件链先跑，处理 CORS、指标、预算预留和限流计数，注册点在 `litellm/proxy/proxy_server.py:2961`。
2. `chat_completion` 端点接收请求，定义在 `litellm/proxy/proxy_server.py:13485`，用 `Depends(user_api_key_auth)` 注入鉴权。
3. `user_api_key_auth` 校验 Virtual Key 或 JWT，查缓存和数据库，写入 key、team、org 上下文，定义在 `litellm/proxy/auth/user_api_key_auth.py:4407`。
4. `ProxyBaseLLMRequestProcessing` 做 pre-call 处理，如别名、预算、guardrail，再调用 `route_request`，见 `litellm/proxy/common_request_processing.py`。
5. `route_request` 交给 Router 选一个可用部署，见 `litellm/proxy/route_llm_request.py` 和 `litellm/router.py`。
6. Router 调用 `litellm.acompletion`，进入 SDK。
7. SDK 解析 provider，经 HTTP 编排器调用 `BaseConfig.transform_request` 发出请求，再用 `transform_response` 转回 `ModelResponse`。
8. `@client` 装饰器计算成本并写入 `response._hidden_params["response_cost"]`。
9. 网关取出成本放进响应头 `x-litellm-response-cost`，同时触发异步成功回调，把花费排队写进 Redis，再由后台任务每 60 秒批量刷进 Postgres。

这条链上有两个关键收口点。SDK 侧是 `@client` 装饰器，网关侧是 `ProxyLogging` 加回调。日志、成本、预算、缓存这些横切逻辑大多聚在这两处，而不是散落在 provider 代码里。

### 2.3 SDK 核心链路

公开入口有个容易踩坑的细节。`litellm/__init__.py` 先导入 `main`，之后才导入 `chat_completions.dispatch`，所以 `litellm.completion` 实际指向 dispatch 包装器，`main.completion` 是它底下的 Python 实现。

以 `completion()` 为例的实际链路。

1. `litellm/chat_completions/dispatch.py` 的 `completion()` 判断是否需要转异步，然后交给 `PublicDispatch.run()`。
2. `litellm/rust_bridge/dispatch.py` 用 `_guarded_context()` 提取路由上下文，探测器异常一律回退 Python，再由 `runtime.run()` 按 `catalog.RULES` 决定走 Python 还是 Rust。
3. 当前 `litellm/rust_bridge/catalog.py` 的规则表显示，chat completions 和 embeddings 仍是 `PYTHON_ONLY`，OCR、部分 Messages 和 Bedrock transcription 是 `RUST_REQUIRED`。开关是环境变量 `AI_SECURITYGW_RUST` 和 `litellm.rust(enabled)`。
4. `litellm/main.py` 做请求校验和 provider 解析，最终大多收敛到全局单例 `base_llm_http_handler`，流式则构造 `CustomStreamWrapper`。
5. `litellm/llms/custom_httpx/llm_http_handler.py` 的 `BaseLLMHTTPHandler` 统一错误处理、422 变形重试、发出 HTTP 和调用 transform。
6. 每个 provider 实现 `Config(BaseConfig)`，基类在 `litellm/llms/base_llm/chat/transformation.py`，核心是 `transform_request` 和 `transform_response`。`litellm/llms/` 下有 160 多个 provider 目录，这套"每 provider 一个文件、可脱离网络单测"的约定是可扩展性的基石。

在入口用 dispatch 包装而不是把 Rust 判断塞进 `main.py`，是为了让"选 Python 还是 Rust"成为横切决策，provider 逻辑完全不感知。代价是签名链变复杂，所以代码里大量设置 `__wrapped__` 保持签名透传。

### 2.4 Router 与 Rust 边界

这是本仓库相对旧认知变化最大的部分。

`litellm/router.py` 只有约 510 行，是门面。文件头写得很直白，Router 自身不放路由逻辑，它构造配置、构造 RouterCore，然后把所有成员委托过去。

| 组件 | 位置 | 职责 |
|---|---|---|
| Router | `litellm/router.py` | 门面，禁止子类化，__init_subclass__ 直接抛错 |
| RouterCore | `litellm/router_core.py` | Protocol，入口是 `async call(op, request)` |
| RustCore | `litellm/router_rust/core.py` | 对 Rust `router-core` crate 的封装，约 6300 行，拥有 registry、selection、retries、fallbacks、cooldowns |
| PythonHost | `litellm/router_python_host.py` | 依赖注入点，宿主接口刻意保持小 |
| RouterConfig | `litellm/router_config.py` | 静态配置 frozen 加 MappingProxyType，动态快照是唯一允许读 `litellm.*` 设置的地方 |

每次 attempt 都通过宿主 `PythonHost.invoke(op)` 回调 `litellm.<op>`，所以控制面在 Rust，数据面仍回到 Python。扩展点是 `register_plugin()`、`apply()`、`observe()`、`retire()`，不是继承。

Rust 侧还有 `litellm/rust/` 这个 workspace，`Cargo.toml` 用 `members = ["crates/*"]`，约 90 个 crate，覆盖 router-core、inference-*、llms、cost、cache-*、callbacks-*、db、python-bridge、host-python 等。边界原则写在 `litellm/rust/AGENTS.md` 和 `litellm/rust_bridge/AGENTS.md`。

### 2.5 成本与提示词适配

`litellm/cost_calculator.py` 现在只是约 84 行的 re-export shim，实体在 `litellm/cost/` 包里。`entry.py` 有 `completion_cost` 和 `response_cost_calculator`，`dispatch.py` 有 `cost_per_token`，其余按 API 分成 chat、image、audio、video、ocr 等目录，`shared/model_resolution.py` 集中处理 Bedrock ARN、base_model 回退、显式零费率优先等易错逻辑。

成本回写链路是 `acompletion` 返回后，`LitellmLoggingObj` 计算成本写入 `_hidden_params["response_cost"]`，公共处理函数提取到响应头，`async_success_handler` 交给 `_ProxyDBLogger`，`DBSpendUpdateWriter` 入 Redis 队列，后台任务批量刷 Postgres。

提示词的共享格式检测点在 `litellm/litellm_core_utils/prompt_templates/factory.py` 的 `prompt_factory()`。新增 guardrail 或集成时，先在这里找现成 helper，不要每个模块各写一套。

### 2.6 横切关注点

| 关注点 | 关键文件 | 组织方式 |
|---|---|---|
| 缓存 | `litellm/caching/` 下的 `dual_cache.py`、`caching_handler.py`、`redis_cache.py` | SDK 响应缓存由 LLMCachingHandler 编排，路由状态走 DualCache，后端可插拔 |
| 日志 | `litellm/litellm_core_utils/litellm_logging.py`、`integrations/custom_logger.py` | 一次请求一个 logging object，集成异步执行不阻塞主链路 |
| 预算限流 | `litellm/budget_manager.py`、`proxy/hooks/parallel_request_limiter_v3.py`、`dynamic_rate_limiter_v3.py` | 按 key、user、team 在 Redis 计数，预算由定时任务重置 |
| Accounting | `litellm/accounting/{application,projection,worker}.py` | 用贡献、窗口投影、投递的模型聚合支出 |
| 数据访问 | `litellm/models/`、`litellm/repositories/` | 放在 litellm 根部，SDK 与网关共享，避免从 SDK 反向导入 proxy |

`proxy/hooks/` 和 `proxy/db/` 里出现大量 `*_native.py` 和 `rust_*` 文件，说明横切能力也在逐步向 Rust 迁移，但 Python 实现仍保留为回退路径。

## 3. 设计原理

1. 两层产品形态，单一内核。网关是 SDK 的消费者而不是重写者，认证限流计费在网关，provider 变换与 HTTP 在 SDK，避免能力重复实现。
2. 适配器隔离。每个 provider 一个 `Config` 实现 `transform_request` 和 `transform_response`，彼此隔离，可无网络单测，新增能力只改对应转换文件。
3. 门面加窄接口加依赖注入。Router 是门面，RouterCore 是协议，PythonHost 是唯一外部触点，用 entry point 替代继承。
4. 渐进式 Rust 迁移有显式策略。`catalog.RULES` 是 rollout policy，配 `AI_SECURITYGW_RUST` 开关和三态决策，探测器异常一律回退 Python，可用性优先于新引擎。
5. 类型只在 Rust 内部推断。Python 边界传原始对象，不做浅层类型伪装，这是 Rust ADR 001 的直接落地。
6. 不可变配置与无突变。`RouterConfig` frozen 加 MappingProxyType，`detached()` 深拷贝普通容器，符合 LIT010 和 LIT011 约定。
7. 计费单一真相源。provider usage 专有字段作为 pydantic extras 保留，成本直接读它，禁止 `_hidden_params` 旁路，避免同一个数字两个真相源。
8. 延迟敏感状态分层。内存即时计数，Redis 跨 worker 共享，Postgres 异步批量持久化，这是 8ms P95 目标的结构性保障。
9. 数据访问层下沉。`models/` 加 `repositories/` 放在 litellm 根部，SDK 与网关共享，避免循环依赖。

三条已接受的 ADR 值得单独记住。Python ADR 001 规定 provider usage extras 是计费载体。Rust ADR 000 确立 Context、Decision、Alternatives、Consequences 四段式写法，接受后不改，改写新 ADR。Rust ADR 001 规定只在 Rust 内部做类型推断。新增横切机制或有意不同于 provider API 形态时，按 `docs/adrs/AGENTS.md` 在同 PR 里加 ADR。

## 4. 功能清单

### 4.1 API 与端点

`provider_endpoints_support.json` 定义 39 种端点类型，对 219 个 provider 标注支持情况。按支持 provider 数量排序，text_completion 约 107，chat_completions、responses、messages、interactions、a2a、generateContent 各约 103，embeddings 约 29，image_generations 约 25，audio_transcription 约 23，search 约 20，rerank 和 realtime 约 10，ocr 约 7，batches 约 6。

核心推理端点由 `proxy_server.py` 挂载，包括 `/v1/chat/completions`、`/v1/completions`、`/v1/embeddings`、`/v1/models` 及各自的 engines 和 deployments 变体，还有 `/queue/chat/completions`。路由优先级由 `litellm/proxy/route_priority.py` 处理，`/chat/completions` 必须先于 `/completions` 匹配。

专用端点按能力分目录放在 `litellm/proxy/` 下。

| 能力 | 路径前缀 | 目录 |
|---|---|---|
| Anthropic Messages | `/v1/messages`、`/anthropic` | `anthropic_endpoints/` |
| OpenAI Responses | `/v1/responses` | `response_api_endpoints/` |
| Images | `/v1/images/*` | `image_endpoints/` |
| Batches、Files、Fine tuning | `/v1/batches`、`/v1/files`、`/v1/fine_tuning` | `*_endpoints/` |
| Rerank、OCR、Videos | `/v1/rerank`、`/v1/ocr`、`/v1/videos` | `*_endpoints/` |
| Realtime、Vector Stores、Search | `/v1/realtime`、`/v1/vector_stores`、`/v1/search` | `*_endpoints/` |
| Evals、Agents、A2A | `/v1/evals`、`/v1/agents`、`/a2a` | `openai_evals_endpoints/`、`agent_endpoints/`、`a2a/` |
| MCP | `/mcp`、`/v1/mcp/*` | `mcp_server/`，约 51 个 py 文件 |
| Guardrails | `/guardrails`、`/v2/guardrails` | `guardrails/guardrail_endpoints.py` |
| Policy | `/policy/*`、`/policies/*` | `management_endpoints/policy_endpoints/`、`policy_engine/` |
| Pass-through | 大量 provider 前缀 | `pass_through_endpoints/` |

`litellm/proxy/_lazy_features.py` 定义 40 个 lazy feature，首次匹配请求时才 import 并挂载 router，用 `AI_SECURITYGW_DISABLE_LAZY_ROUTES=1` 可关闭。`proxy_server.py` 最终挂载 74 个 eager router，再加上 `attach_lazy_features(app)`。注意 `litellm/endpoints/` 下只有 `speech/`，端点主体都在 `litellm/proxy/`。

### 4.2 Provider 组织规律

数量口径差别较大，取几个可复查的口径。`litellm/llms/` 一级目录约 171 个，包含 `base_llm`、`custom_httpx` 等非 provider 目录。`transformation.py` 文件约 425 个。价格表里 167 种 `litellm_provider`，7345 个模型条目。README 矩阵列出约 117 个。

主要 provider 有 openai、anthropic、azure、azure_ai、bedrock、vertex_ai、gemini、ollama、openrouter、huggingface、cohere、groq、mistral、xai、deepseek、vllm、sagemaker、databricks、watsonx、together_ai、fireworks_ai、voyage、jina_ai 等，也有 dashscope、moonshot、volcengine、minimax 等国内厂商。

代码库里没有名为 `provider_config` 的目录，provider 配置的实际组织规律是三条。

第一，Python 类路径是 `litellm/llms/{provider}/{api}/transformation.py` 里的 `Config` 类，继承 `BaseConfig`，实现 `transform_request`、`transform_response`、`get_error_class`、`validate_environment`、`get_complete_url` 等方法。注册中心是 `litellm/utils.py` 里的 `ProviderConfigManager`，`get_provider_chat_config` 优先 Python 类，找不到再回退 JSON 定义。

第二，声明式 provider 定义在 `litellm/llms/openai_like/providers.json`，约 47 个 OpenAI 兼容 provider，字段有 `base_url`、`api_key_env`、`param_mappings`、`supported_endpoints` 等，由 `json_loader.py` 和 `dynamic_config.py` 加载。多数 OpenAI 兼容 provider 可以只加 JSON 不写代码。

第三，Rust 侧 OCR 推理有 `litellm/rust/crates/inference-ocr/src/provider_config.rs`。

主 provider 内部按 API 分目录，比如 `litellm/llms/openai/` 下有 chat、responses、embeddings、image_generation、transcriptions、speech、realtime、videos、batches、files、fine_tuning、vector_stores 等，多数子目录再含 `guardrail_translation/`。

### 4.3 网关能力

| 能力 | 说明 | 关键位置 |
|---|---|---|
| 认证鉴权 | Virtual Key、JWT、OAuth2、SSO、DPoP、RBAC | `proxy/auth/user_api_key_auth.py`、`jwt.py`、`oauth2_check.py`、`dpop.py` |
| 密钥与团队管理 | 密钥、team、user、organization、customer、access group、session | `proxy/management_endpoints/`，约 49 个 py 文件 |
| 预算与限流 | 按 key、team、user 的预算，并发和速率 hooks，重置任务 | `proxy/hooks/parallel_request_limiter_v3.py` 等 |
| 路由策略 | simple_shuffle、least_busy、lowest_cost、lowest_latency、lowest_tpm_rpm、tag_based、adaptive、auto、complexity、quality 等 | `litellm/router_strategy/` |
| 缓存 | Redis、内存、S3、GCS、Azure Blob、语义缓存 | `litellm/caching/` |
| 重试回退 | 422 变形重试、num_retries、Router fallback 加冷却 | `litellm/llms/custom_httpx/llm_http_handler.py`、`router_utils/` |
| 日志集成 | Langfuse、Datadog、Prometheus、OTEL、Langsmith、MLflow、Slack 等 | `litellm/integrations/` |
| 成本追踪 | 响应头成本和 spend 批量落库 | `litellm/cost/`、`proxy/db/db_spend_update_writer.py` |
| UI Dashboard | Next.js 管理界面，静态快照托管在 `proxy/_experimental/out` | `litellm/ui/litellm-dashboard/` |
| Policy Engine | 策略匹配、解析、条件求值、管线执行 | `proxy/policy_engine/` |
| Control Plane | 独立 FastAPI，含 audit、dataplanes、fleet、roles | `proxy/control_plane/` |
| 身份平台 | Keycloak realm、OIDC、企业微信登录、agentctl | `identity-platform/`、`docs/identity/` |
| AI 安全护栏 | 60 多个第三方和内置 hook，加本分支 4 个自定义护栏 | `proxy/guardrails/guardrail_hooks/`、`custom/litellm_custom/` |

### 4.4 SDK 能力

| 能力 | 入口或实现 |
|---|---|
| 推理入口 | `completion`、`acompletion`、`embedding`、`moderation`、`transcription`、`speech` 及其异步变体 |
| 其他 API | `responses/`、`messages/`、`rerank_api/`、`ocr/`、`videos/`、`search/`、`batches/`、`evals/`、`images/`、`realtime_api/`、`a2a_protocol/`、`mcp_client/` |
| 统一响应模型 | `ModelResponse`、`Choices`、`Usage`、`CustomStreamWrapper` |
| 流式 | SSE 归一化，`stream_chunk_builder` 聚合完整响应并回填成本 |
| Tool calling | `supports_function_calling` |
| JSON 与结构化输出 | `supports_json_mode`、`supports_response_schema` |
| Prompt caching | `supports_prompt_caching`、Anthropic cache control hook、Vertex context caching |
| Token counting | `token_counter`、`create_pretrained_tokenizer` |
| 能力探测 | `supports_vision`、`supports_reasoning`、`supports_web_search`、`get_max_tokens`、`get_model_info` |
| Agent Harness | `Harness.CLAUDE_CODE`、`CODEX`、`OPENCODE`、`PI`、`DEEPAGENTS`，见 `litellm/harness/` |
| 懒加载 | `__getattr__` 委托 `_lazy_imports.resolve_lazy_attribute`，可用 `AI_SECURITYGW_DISABLE_LAZY_LOADING` 关闭 |

### 4.5 三个 JSON 数据文件

| 文件 | 用途 |
|---|---|
| `model_prices_and_context_window.json` | 定价与上下文窗口权威数据，供成本计算、能力探测、模型别名和最新模型改写使用。本分支用 `AI_SECURITYGW_MODEL_COST_MAP_PATH` 本地挂载，支持 `POST /reload/model_cost_map` 热重载 |
| `policy_templates.json` | 策略模板库，本分支用 `AI_SECURITYGW_POLICY_TEMPLATES_PATH` 本地挂载替代外网拉取 |
| `provider_endpoints_support.json` | provider 乘端点的支持矩阵，供 README 支持表格生成 |

## 5. 编码规范与开发流程

### 5.1 硬性规则

这些规则违反即被门禁或审查拦截，完整原文在 `docs/tooling/AGENTS.md`。

| 类别 | 规则 |
|---|---|
| 注释 | 不写注释，除非解释极复杂业务逻辑、作为 lint 或类型检查器的输入、或是带强理由的 TODO 和 FIXME |
| 行宽 | Python 最大行宽 120，不是 88 |
| 抑制 | 每次抑制指明确切规则并带理由，如 `# pyright: ignore[reportArgumentType]  # stubs lack async overload`，禁用 `# type: ignore` |
| 测试 | 每个后端 PR 至少一个有意义的测试，bug 修复必须有回归测试，运行变异测试期望 90% 以上杀死率 |
| 测试内容 | 只测功能不测结构，只在 litellm 代码变了才失败，不把外部事实固化为字面量 |
| 测试路径 | `tests/unit/` 镜像 `litellm/`，bug 修复扩展已有映射文件，只有全新功能才新建 |
| 分支与提交 | 从当前默认分支建 `litellm_` 前缀分支， Conventional Commits，标题小写开头 |
| PR 目标 | 以 `python3 litellm/scripts/default_branch.py --branch` 返回的默认分支为准，不要假设 |
| PR 正文 | 把模板里的 HTML 注释当规则，写前从磁盘读原文，无内容的章节连标题删除 |
| 人类文本 | 无 emoji，不用 em dash，尽量不用分号和冒号，不用"不是 X 而是 Y"，非必要不列表，不用箭头，用朴素工程语言 |
| 客户信息 | 代码、PR、issue 里不写客户或公司名称，用 the customer 替代，公开 provider 仅在普遍支持该 provider 时例外 |
| 归属 | 不加 Claude 归属，分支名不含斜杠，GitHub 评论 15 到 25 词 |
| 数据库 | Prisma 迁移只改 schema，禁 UPDATE、DELETE、MERGE、INSERT SELECT，确有界重写加 `-- data-migration-ok: <原因>` |
| 供应链 | 禁 `curl ... | bash`，下载到文件校验 SHA-256，工具固定版本和完整 URL |
| 模型引用 | 用该系列最新模型，以 `model_prices_and_context_window.json` 或网络确认，训练知识和配置视为过时 |

### 5.2 不可变式编码

新代码和更新代码遵循下面的风格，优先级是正确、安全、性能、可读、易维护、现代。

- 组合优于继承，提前返回代替深嵌套，失败建模为值而不是抛异常。
- 不重新赋值变量，全部标 `: Final`（LIT010），不重绑参数（LIT011）。
- TypedDict 字段用 `ReadOnly[...]`（LIT012），推导式最多一个 `for` 和一个 `if`（LIT014），pydantic 模型必须 frozen（LIT015）。
- 依赖注入，完全类型化，禁 `Any` 和 `dict[str, Any]`，用 tagged union 加 match，无上帝对象，无文件泛滥。
- 标准库和官方 SDK 优先，API 形态感知逻辑复用 `prompt_templates/factory.py`。
- 遇到 LIT001，用推导式、tuple、MappingProxyType、frozenset 一次性构造，把 `# mutable-ok` 当最后手段。
- 缺类型的输入用 Pydantic 模型或 TypeAdapter 收口，而不是加更多 Any 推高 `ANY_CAPS`。
- 不要 monkeypatch 类属性做测试，改为依赖注入 mock。

### 5.3 五个 delta 门禁

五个门禁对比当前分支与 merge-base 的每规则全树计数，只有超过基准才失败。没有预算文件可调，天花板随默认分支移动。违规处理是删掉新增违规，或在别处删掉等量同类违规。

| 门禁 | Make 目标 | 脚本 | 覆盖范围 |
|---|---|---|---|
| 严格 Ruff | `make lint-gate` | `scripts/ruff_strict_gate.py` | ANN、ASYNC、B、C、D、DTZ、FURB、I、LOG、N、PERF、PIE、PL、PYI、RET、RUF、S、SIM、TC、TID、TRY、UP 等 |
| 类型纪律 | `make lint-type-discipline` | `scripts/type_discipline_gate.py` | LIT001 到 LIT015 |
| 测试质量 | `make lint-test-quality` | `scripts/test_quality_gate.py` | TQ001 到 TQ012，作用于 tests |
| OpenAPI 文档 | `make lint-openapi-docs` | `scripts/openapi_docs_gate.py` | 每个 proxy POST 路由的 body schema、description、200 schema |
| basedpyright | `make lint-basedpyright` | `scripts/type_check_gate.py` | strict，`reportAny` 和 `reportExplicitAny` 为 error |

注意脚本的真实路径是 `litellm/scripts/`，`AGENTS.md` 正文里写的 `scripts/` 是错的，Makefile 用的是 `litellm/scripts/`。`pyrightconfig.json` 不在根，配置在 `pyproject.toml` 的 `[tool.pyright]`，`enableTypeIgnoreComments` 为 false，所以 `# type: ignore` 静默无效。`ANY_CAPS` 有固定上限，只能在单独 PR 里降，功能分支禁升。

`make lint` 跑全部 lint 检查，`make check` 等价于老的 `make pre-commit`，按暂存文件范围检查，完整输出写到 `.git/pre_commit_lint.log`，排查时读日志而不是重跑。两者和三个独立 gate 各占 2 个机器全局槽，遇到 "all N machine-wide slots are busy" 要等，不要 kill 或重试。

### 5.4 测试规范细节

`tests/unit/` 无网络无子进程，不能依赖当前时间或执行速度，用固定时间戳和受控时钟。macOS 上 unix socket 路径用 `socket_dir` fixture，不要用 `tmp_path`，AF_UNIX 有 104 字节限制。新增 `tests/unit/` 子目录必须在 `.github/workflows/test-unit.yml` 的 shard 登记，推前跑 `pytest tests/unit/test_assert_ci_coverage.py`。

`tests/e2e/` 有额外硬规则。不得写产品功能的单元测试，不得 mock 或 monkeypatch，harness 自身测试放 `tests/e2e_harness/`。所有 HTTP 走 `tests/e2e/e2e_http.py` 的共享 transport。实时测试标 `@pytest.mark.e2e`，harness 硬失败不 skip。禁 xfail，唯一例外是 `codex/` 套件里单个 setup 的 `pytest.mark.xfail(strict=True, reason=...)`。每个测试用 `@pytest.mark.covers("cell.id")` 声明覆盖，`@meta(Subject(...))` 声明驱动对象，`@meta` 永远在 `@covers` 下方。

测试质量门禁查 TQ001 无断言、TQ002 mock echo、TQ003 `sys.path.insert`、TQ004 直接写 `os.environ`、TQ005 改 `litellm.<attr>` 模块全局、TQ006 凭凭证变量 skip、TQ007 conftest 快照、TQ009 裸 subprocess、TQ010 集成测试自行发信号、TQ011 断言耗时数值、TQ012 端口 0 回读。可用 `# test-quality-ok: <原因>` 抑制。

改了 API 端点要补 OpenAPI 文档，新 POST 路由要有 request schema、docstring 和 200 schema。OpenAPI 漂移时用 `uv run python -m litellm.proxy._lazy_openapi_snapshot` 加 `npm run gen:api` 重新生成并提交两个文件。

### 5.5 完整开发流程

开始前先 pull，并用 `python3 litellm/scripts/default_branch.py --branch` 确认默认分支。从默认分支建 `litellm_<feature>` 分支。

首次配置跑 `make install-dev`，涉及数据库测试再跑 `make install-test-deps`，一次性启用钩子跑 `make install-hooks`。改代码前读目标目录的 `AGENTS.md`，涉及跨层数据流先读 ADR。

改代码并写或扩展测试，然后 `make format`，再 `make lint` 或提交前 `make check`。只跑覆盖变更的测试，用 `uv run pytest tests/unit/<your_test_file>.py -v`，全量交给 CI 矩阵。影响代理或 SDK 行为时，按下面 5.6 的命令准备真实前后证明。

提交用 Conventional Commits，然后 push 到分支，对当前默认分支开 PR。PR 正文从磁盘读模板原文，删空章节，有 ticket 写 `Resolves LIT-1234`，没 ticket 就删章节。PR checklist 要求 CLA 已签、范围单一、测试已加、CI 全过、Veria 和 Bugbot 在最新 commit 上完成并处理。

提交前验证当前 PR tip 通过必需 CI 和覆盖率，待定或缺失的 bot 结果不算通过，不降覆盖率阈值也不抬 `ANY_CAPS`。

### 5.6 代理行为的真实验证

改了代理或 SDK 行为的 PR，必须在 "Screenshots / Proof of Fix" 贴真实运行命令和输出，真实 provider，非 mock，`pytest` 输出不算证明。bug 修复要在 merge base 和 branch tip 各跑一次并写两个 hash。

QA 代理命令如下。

```bash
python litellm/proxy/proxy_cli.py --config litellm/proxy/dev_config.yaml --num_workers 2 --detailed_debug --reload --use_v2_migration_resolver 2>&1 | tee litellm.log
```

config 要复制一份，让 `router_settings` 的 `redis_host`、`redis_port` 和 `general_settings.coordination_redis` 的 host、port 指向同一个专用 Redis，需要凭据时带上。检查两个 worker PID，前后对比用相同 worker 数和 Redis 配置。改 `--run_gunicorn`、`--run_hypercorn`、`--run_granian` 时去掉 `--reload`，无 Redis 行为时去掉 Redis。代理打印 `"workers" flag is ignored when reloading is enabled` 时去掉双 worker 检查，并在证明里说明去掉了什么和原因。

机械式改动且聚焦检查能完全证明时，可引用 2026-10-28 的 #49030 跳过前后 e2e，但要记录 `E2E exception at <tip SHA>`、范围、理由、命令和结果。CI 和 bot 门保留，明确的 e2e 要求优先。

## 6. 部署形态

### 6.1 deploy 目录与本机副本

`deploy/` 是本分支定制的部署编排，主要文件如下。

| 文件 | 用途 |
|---|---|
| `docker-compose.prod.yml` | 生产编排，core、db、monitor、ui 四个服务，拆分镜像 `${REGISTRY_HOST}/ai-gw/{python,ui,postgres,prometheus}` |
| `proxy_config.yaml` | 核心配置，自定义护栏类、企业开关、本地成本表和策略模板路径 |
| `prometheus.yml` | Bearer 鉴权抓取 `core:4000/metrics`，15 秒间隔 |
| `nginx.split.conf` | UI 容器反代 API |
| `env.example` | 管理员口令、DB 密码、模型密钥、镜像地址和端口 |
| `prepare.sh`、`apply-ip.sh`、`force-pull.sh` | 部署脚本 |
| `INSTALL_UBUNTU24.md` | Ubuntu 24 安装说明 |
| `offline-release/`、`dev-isolated/`、`identity-platform/` | 离线发布、隔离开发、身份平台配置 |

成本表和策略模板通过 `AI_SECURITYGW_MODEL_COST_MAP_PATH` 和 `AI_SECURITYGW_POLICY_TEMPLATES_PATH` 从本地挂载，不访问外网，支持 `POST /reload/model_cost_map` 热重载。坏 JSON 重载失败会保留旧数据，这是 fail-safe。定价默认只读本地文件，远程拉取需要显式设置 `AI_SECURITYGW_LOCAL_MODEL_COST_MAP=False` 才会启用；`litellm/model_prices_and_context_window_backup.json` 是默认定价源，`deploy/model_prices_and_context_window.json` 与根目录副本保持同步。

任务 1 已把该目录完整拷到 `/opt/deploy`，并把 `docker-compose.prod.yml` 改名为 `docker-compose.yml`。原目录里 4 个软链（SPLIT_IMAGES.md、dev-isolated/README.md、offline-release/README.md、offline-release/SPLIT_IMAGES.md）在副本中已解引用成真实文件，因此 `/opt/deploy` 是自包含的。副本文件清单与源目录唯一差异就是这次重命名。

### 6.2 上游部署资源

Dockerfile 在 `litellm/deploy/docker/`，有 Dockerfile、Dockerfile.native、docker-entrypoint.sh 和多份 compose。仓库根没有 Dockerfile。Helm chart 在 `litellm/deploy/helm/litellm/`。Terraform 在 `terraform/litellm/aws/`（ECS Fargate 加 Aurora 加 ElastiCache）和 `terraform/litellm/gcp/`（Cloud Run 加 Cloud SQL 加 Memorystore），另有自建的 `terraform/provider/`。

`pyproject.toml` 有 15 个 extras，常用的有 `proxy`（FastAPI、uvicorn/gunicorn/granian、OTEL、casbin、PyJWT、APScheduler 等）、`extra_proxy`（prisma、云 KMS、a2a-sdk 等）、`cli`、`mcp`、`saml`。运行时支持 uvicorn、gunicorn、hypercorn 和 granian。轻量发行版 `litellm-core` 通过构建脚本生成。

## 7. 开发注意事项与常见坑

1. 脚本路径错位。AGENTS.md 正文写 `scripts/`，真实脚本在 `litellm/scripts/`。`litellm-rust/docs/adrs/` 的实际路径是 `litellm/rust/docs/adrs/`。
2. `# type: ignore` 无效。`enableTypeIgnoreComments` 为 false，静默不生效，必须写 `# pyright: ignore[规则]  # 原因`。
3. 两份 CONTRIBUTING 的成本路径冲突。新增计费代码按 `.github/CONTRIBUTING.md` 和 `litellm/cost/` 实际布局，不要照抄根 CONTRIBUTING 的 `cost_calculator.py` 旧路径。
4. 别误判 gate 卡死。它占全局槽会排队，给长超时等待。`make check` 的输出在 `.git/pre_commit_lint.log`。
5. 未暂存改动会让 `make check` 的结论和 CI 不同，提交前把要提交的文件都 `git add`。离线时 gate 用 `make check BASE_REF=<ref>`，需要已 fetch。
6. unit 新目录不登记 shard 等于没跑，`test_assert_ci_coverage.py` 会抓。
7. record/replay 回放会用记录的 response id 作为 `AI-SecurityGw_SpendLogs.request_id`，对旧库重放会因去重导致支出断言失败，需要 `E2E_RESET_SPEND_LOGS=1` 或新库。bundle 七天过期且被 gitignore。
8. 迁移即停机风险。请求日志表禁 `ADD COLUMN DEFAULT` 和建索引，PG10 会重写堆，索引由迁移后任务并发创建。`GRANDFATHERED` 是封闭集合不可新增。
9. 费率 0 的坑。`row.get(...) or fallback` 会吞掉合法的 0，必须先判断 `rate is None`。
10. 本地开发环境。前端 `NEXT_PUBLIC_BASE_URL` 要指向本地后端 4001。后端托管的登录页来自静态快照不随 HMR，改 UI 后要跑 `scripts/sync-ui.sh`。Node 至少 24.14.1。Keycloak realm 只在首次导入，改配置用 `apply-realm-settings.py --strict`。`docker compose down` 绝不能加 `-v`，会删身份数据库卷。Maven 必须走 `keycloak-wecom/maven-settings.xml` 代理。
11. identity-platform 尚未完工。`start-dev` 只是非生产模板，`deploy/proxy_config.yaml` 还没有 JWT issuer、JWKS 和 audience，`external_identity` 没有生产调用方，`smoke.py` 只是组件集成验证，不是完整 SSO。
12. 不为内部便利改变调用方所见。每个端点保持其模拟 API 的 schema，`/v1/responses` 给 `input_tokens`，`/v1/chat/completions` 给 `prompt_tokens`。只加 extra key 可以，改名删除改造端点定义的 key 不行。
13. API 形态感知逻辑先找共享 helper。写新的 guardrail 或集成前先看 `prompt_templates/factory.py`，避免重复实现格式检测。
14. monkeypatch 是反模式。依赖注入 mock，不要改类属性做测试。

## 8. 关键文件速查索引

架构与设计

```
docs/product/ARCHITECTURE.zh.md
docs/product/docs__DETAILED_DESIGN.md
docs/product/docs__DEVELOPER_TRAINING.md
docs/product/docs__RELEASE_FEATURES.md
docs/product/docs__TECHNICAL_SPECIFICATION.md
docs/architecture/docs__adrs__adr_001_provider_usage_fields_ride_as_usage_extras.md
docs/architecture/litellm-rust__docs__adrs__adr_001_only_type_inference_inside_rust.md
```

SDK 核心

```
litellm/__init__.py
litellm/main.py
litellm/chat_completions/dispatch.py
litellm/rust_bridge/{catalog,dispatch,runtime,public_call,configuration}.py
litellm/llms/custom_httpx/llm_http_handler.py
litellm/llms/base_llm/chat/transformation.py
litellm/litellm_core_utils/prompt_templates/factory.py
litellm/litellm_core_utils/streaming_handler.py
litellm/types/utils.py
```

路由与成本

```
litellm/router.py
litellm/router_core.py
litellm/router_config.py
litellm/router_python_host.py
litellm/router_rust/core.py
litellm/router_strategy/
litellm/cost_calculator.py
litellm/cost/{entry,dispatch}.py
litellm/cost/shared/model_resolution.py
```

网关

```
litellm/proxy/proxy_cli.py
litellm/proxy/proxy_server.py
litellm/proxy/_lazy_features.py
litellm/proxy/auth/user_api_key_auth.py
litellm/proxy/common_request_processing.py
litellm/proxy/hooks/proxy_track_cost_callback.py
litellm/proxy/db/db_spend_update_writer.py
litellm/proxy/control_plane/main.py
litellm/caching/{dual_cache,caching_handler}.py
litellm/litellm_core_utils/litellm_logging.py
```

规范与门禁

```
docs/tooling/AGENTS.md
docs/product/CONTRIBUTING.md
.github/CONTRIBUTING.md
docs/product/LOCAL_DEV.md
pyproject.toml
Makefile
litellm/scripts/{ruff_strict_gate,type_discipline_gate,test_quality_gate,openapi_docs_gate,type_check_gate,default_branch}.py
tests/AGENTS.md
tests/unit/AGENTS.md
tests/e2e/AGENTS.md
```

数据与部署

```
model_prices_and_context_window.json
policy_templates.json
provider_endpoints_support.json
deploy/docker-compose.prod.yml
deploy/proxy_config.yaml
identity-platform/
litellm/deploy/docker/Dockerfile
litellm/deploy/helm/litellm/Chart.yaml
terraform/litellm/{aws,gcp}/
```
