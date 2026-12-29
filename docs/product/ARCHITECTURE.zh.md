# AI-SecurityGw 架构 - AI-SecurityGw SDK + AI 网关

本文档帮助贡献者了解在 AI-SecurityGw 中应在何处进行修改。

关于某一层为何采用当前形态，请阅读 [`docs/adrs/`](../adrs/AGENTS.md)（Python SDK 与代理）以及 [`litellm-rust/docs/adrs/`](../../litellm-rust/docs/adrs/AGENTS.md)（Rust 核心）中的架构决策记录。

---

## 工作原理

AI-SecurityGw AI 网关（代理）在所有 LLM 调用内部使用 AI-SecurityGw SDK：

```
OpenAI SDK (client)    ──▶  AI-SecurityGw AI Gateway (proxy/)  ──▶  AI-SecurityGw SDK (litellm/)  ──▶  LLM API
Anthropic SDK (client) ──▶  AI-SecurityGwAI Gateway (proxy/)  ──▶  AI-SecurityGw SDK (litellm/)  ──▶  LLM API
Any HTTP client        ──▶  AI-SecurityGwAI Gateway (proxy/)  ──▶  AI-SecurityGw SDK (litellm/)  ──▶  LLM API
```

**AI 网关**在 SDK 之上提供认证、限流、预算和路由能力。
**SDK** 负责实际的 LLM 提供商调用、请求/响应转换以及流式传输。

---

## 1. AI 网关（代理）请求流程

AI 网关（`litellm/proxy/`）在 SDK 外层封装了认证、限流和管理功能。

```mermaid
sequenceDiagram
    participant Client
    participant ProxyServer as proxy/proxy_server.py
    participant Auth as proxy/auth/user_api_key_auth.py
    participant Redis as Redis Cache
    participant Hooks as proxy/hooks/
    participant Router as router.py
    participant Main as main.py + utils.py
    participant Handler as llms/custom_httpx/llm_http_handler.py
    participant Transform as llms/{provider}/chat/transformation.py
    participant Provider as LLM Provider API
    participant CostCalc as cost_calculator.py
    participant LoggingObj as litellm_logging.py
    participant DBWriter as db/db_spend_update_writer.py
    participant Postgres as PostgreSQL

    %% Request Flow
    Client->>ProxyServer: POST /v1/chat/completions
    ProxyServer->>Auth: user_api_key_auth()
    Auth->>Redis: Check API key cache
    Redis-->>Auth: Key info + spend limits
    ProxyServer->>Hooks: parallel_request_limiter, cache_control_check
    Hooks->>Redis: Check/increment rate limit counters
    ProxyServer->>Router: route_request()
    Router->>Main: litellm.acompletion()
    Main->>Handler: BaseLLMHTTPHandler.completion()
    Handler->>Transform: ProviderConfig.transform_request()
    Handler->>Provider: HTTP Request
    Provider-->>Handler: Response
    Handler->>Transform: ProviderConfig.transform_response()
    Transform-->>Handler: ModelResponse
    Handler-->>Main: ModelResponse

    %% Cost Attribution (in utils.py wrapper)
    Main->>LoggingObj: update_response_metadata()
    LoggingObj->>CostCalc: _response_cost_calculator()
    CostCalc->>CostCalc: completion_cost(tokens × price)
    CostCalc-->>LoggingObj: response_cost
    LoggingObj-->>Main: Set response._hidden_params["response_cost"]
    Main-->>ProxyServer: ModelResponse (with cost in _hidden_params)

    %% Response Headers + Async Logging
    ProxyServer->>ProxyServer: Extract cost from hidden_params
    ProxyServer->>LoggingObj: async_success_handler()
    LoggingObj->>Hooks: async_log_success_event()
    Hooks->>DBWriter: update_database(response_cost)
    DBWriter->>Redis: Queue spend increment
    DBWriter->>Postgres: Batch write spend logs (async)
    ProxyServer-->>Client: ModelResponse + x-litellm-response-cost header
```

### 代理组件

```mermaid
graph TD
    subgraph "Incoming Request"
        Client["POST /v1/chat/completions"]
    end

    subgraph "proxy/proxy_server.py"
        Endpoint["chat_completion()"]
    end

    subgraph "proxy/auth/"
        Auth["user_api_key_auth()"]
    end

    subgraph "proxy/"
        PreCall["litellm_pre_call_utils.py"]
        RouteRequest["route_llm_request.py"]
    end

    subgraph "litellm/"
        Router["router.py"]
        Main["main.py"]
    end

    subgraph "Infrastructure"
        DualCache["DualCache<br/>(in-memory + Redis)"]
        Postgres["PostgreSQL<br/>(keys, teams, spend logs)"]
    end

    Client --> Endpoint
    Endpoint --> Auth
    Auth --> DualCache
    DualCache -.->|cache miss| Postgres
    Auth --> PreCall
    PreCall --> RouteRequest
    RouteRequest --> Router
    Router --> DualCache
    Router --> Main
    Main --> Client
```

**关键代理文件：**
- `proxy/proxy_server.py` - 主 API 端点
- `proxy/auth/` - 认证（API 密钥、JWT、OAuth2）
- `proxy/hooks/` - 代理级回调
- `router.py` - 负载均衡、回退
- `router_strategy/` - 路由算法（`lowest_latency.py`、`simple_shuffle.py` 等）

**特定于 LLM 的代理端点：**

| 端点 | 目录 | 用途 |
|------|------|------|
| `/v1/messages` | `proxy/anthropic_endpoints/` | Anthropic Messages API |
| `/vertex-ai/*` | `proxy/vertex_ai_endpoints/` | Vertex AI 透传 |
| `/gemini/*` | `proxy/google_endpoints/` | Google AI Studio 透传 |
| `/v1/images/*` | `proxy/image_endpoints/` | 图像生成 |
| `/v1/batches` | `proxy/batches_endpoints/` | 批处理 |
| `/v1/files` | `proxy/openai_files_endpoints/` | 文件上传 |
| `/v1/fine_tuning` | `proxy/fine_tuning_endpoints/` | 微调任务 |
| `/v1/rerank` | `proxy/rerank_endpoints/` | 重排序 |
| `/v1/responses` | `proxy/response_api_endpoints/` | OpenAI Responses API |
| `/v1/vector_stores` | `proxy/vector_store_endpoints/` | 向量存储 |
| `/*`（透传） | `proxy/pass_through_endpoints/` | 直接透传至提供商 |

**代理钩子**（`proxy/hooks/__init__.py`）：

| 钩子 | 文件 | 用途 |
|------|------|------|
| `parallel_request_limiter` | `proxy/hooks/parallel_request_limiter_v3.py` | 按密钥/用户限流 |
| `cache_control_check` | `proxy/hooks/cache_control_check.py` | 缓存校验 |
| `responses_id_security` | `proxy/hooks/responses_id_security.py` | 响应 ID 校验 |
| `litellm_skills` | `proxy/hooks/litellm_skills/main.py` | 技能注入 |

要添加新的代理钩子，请实现 `CustomLogger` 并在 `PROXY_HOOKS` 中注册。

### 基础设施组件

AI 网关使用外部基础设施进行持久化和缓存：

```mermaid
graph LR
    subgraph "AI Gateway (proxy/)"
        Proxy["proxy_server.py"]
        Auth["auth/user_api_key_auth.py"]
        DBWriter["db/db_spend_update_writer.py<br/>DBSpendUpdateWriter"]
        InternalCache["utils.py<br/>InternalUsageCache"]
        CostCallback["hooks/proxy_track_cost_callback.py<br/>_ProxyDBLogger"]
        Scheduler["APScheduler<br/>ProxyStartupEvent"]
    end

    subgraph "SDK (litellm/)"
        Router["router.py<br/>Router.cache (DualCache)"]
        LLMCache["caching/caching_handler.py<br/>LLMCachingHandler"]
        CacheClass["caching/caching.py<br/>Cache"]
    end

    subgraph "Redis (caching/redis_cache.py)"
        RateLimit["Rate Limit Counters"]
        SpendQueue["Spend Increment Queue"]
        KeyCache["API Key Cache"]
        TPM_RPM["TPM/RPM Tracking"]
        Cooldowns["Deployment Cooldowns"]
        LLMResponseCache["LLM Response Cache"]
    end

    subgraph "PostgreSQL (proxy/schema.prisma)"
        Keys["AI-SecurityGw_VerificationToken"]
        Teams["AI-SecurityGw_TeamTable"]
        SpendLogs["AI-SecurityGw_SpendLogs"]
        Users["AI-SecurityGw_UserTable"]
    end

    Auth --> InternalCache
    InternalCache --> KeyCache
    InternalCache -.->|cache miss| Keys
    InternalCache --> RateLimit
    Router --> TPM_RPM
    Router --> Cooldowns
    LLMCache --> CacheClass
    CacheClass --> LLMResponseCache
    CostCallback --> DBWriter
    DBWriter --> SpendQueue
    DBWriter --> SpendLogs
    Scheduler --> SpendLogs
    Scheduler --> Keys
```

| 组件 | 用途 | 关键文件/类 |
|------|------|-------------|
| **Redis** | 限流、API 密钥缓存、TPM/RPM 跟踪、冷却、LLM 响应缓存、支出排队 | `caching/redis_cache.py` (`RedisCache`)、`caching/dual_cache.py` (`DualCache`) |
| **PostgreSQL** | API 密钥、团队、用户、支出日志 | `proxy/utils.py` (`PrismaClient`)、`proxy/schema.prisma` |
| **InternalUsageCache** | 代理级缓存，用于限流 + API 密钥（内存 + Redis） | `proxy/utils.py` (`InternalUsageCache`) |
| **Router.cache** | TPM/RPM 跟踪、部署冷却、客户端缓存（内存 + Redis） | `router.py` (`Router.cache: DualCache`) |
| **LLMCachingHandler** | SDK 级 LLM 响应/嵌入缓存 | `caching/caching_handler.py` (`LLMCachingHandler`)、`caching/caching.py` (`Cache`) |
| **DBSpendUpdateWriter** | 批量更新支出以减少数据库写入 | `proxy/db/db_spend_update_writer.py` (`DBSpendUpdateWriter`) |
| **成本跟踪** | 计算并记录响应成本 | `proxy/hooks/proxy_track_cost_callback.py` (`_ProxyDBLogger`) |

**后台任务**（APScheduler，在 `proxy/proxy_server.py` → `ProxyStartupEvent.initialize_scheduled_background_jobs()` 中初始化）：

| 任务 | 间隔 | 用途 | 关键文件 |
|------|------|------|----------|
| `update_spend` | 60秒 | 批量将支出日志写入 PostgreSQL | `proxy/db/db_spend_update_writer.py` |
| `reset_budget` | 10-12分钟 | 重置密钥/用户/团队的预算 | `proxy/common_utils/reset_budget_job.py` |
| `add_deployment` | 10秒 | 从数据库同步新的模型部署 | `proxy/proxy_server.py` (`ProxyConfig`) |
| `cleanup_old_spend_logs` | cron/interval | 删除旧的支出日志 | `proxy/db/db_transaction_queue/spend_log_cleanup.py` |
| `check_batch_cost` | 30分钟 | 计算批处理任务的成本 | `custom/litellm_custom/proxy/common_utils/check_batch_cost.py` |
| `check_responses_cost` | 30分钟 | 计算 responses API 的成本 | `custom/litellm_custom/proxy/common_utils/check_responses_cost.py` |
| `process_rotations` | 1小时 | 自动轮换 API 密钥 | `proxy/common_utils/key_rotation_manager.py` |
| `_run_background_health_check` | 持续 | 健康检查模型部署 | `proxy/proxy_server.py` |
| `send_weekly_spend_report` | 每周 | Slack 支出告警 | `proxy/utils.py` (`SlackAlerting`) |
| `send_monthly_spend_report` | 每月 | Slack 支出告警 | `proxy/utils.py` (`SlackAlerting`) |

**成本归属流程：**
1. `litellm.acompletion()` 完成后，LLM 响应返回到 `utils.py` 包装器
2. 调用 `update_response_metadata()`（`litellm_core_utils/llm_response_utils/response_metadata.py`）
3. `logging_obj._response_cost_calculator()`（`litellm_core_utils/litellm_logging.py`）通过 `litellm.completion_cost()`（`cost_calculator.py`）计算成本
4. 成本存储在 `response._hidden_params["response_cost"]` 中
5. `proxy/common_request_processing.py` 从 `hidden_params` 中提取成本并添加到响应头（`x-litellm-response-cost`）
6. `logging_obj.async_success_handler()` 触发回调，包括 `_ProxyDBLogger.async_log_success_event()`
7. `DBSpendUpdateWriter.update_database()` 将支出增量排入 Redis 队列
8. 后台任务 `update_spend` 每 60 秒将排队的支出刷新到 PostgreSQL

当提供商上报的名称无法定价时，成本查找会回退到响应中的模型。显式注册的零费率保持为零，自定义部署定价或显式的 `base_model` 保持优先

### 数据访问层（模型与仓储）

数据库实体及其操作位于 `litellm/` 根目录下的两个包中，这样网关（`proxy/`）和 SDK 都可以使用它们，而无需导入代理内部实现：

- `litellm/models/` 保存每个持久化实体的规范 Pydantic 定义（`AI-SecurityGw_VerificationToken`、`AI-SecurityGw_TeamTable`、`AI-SecurityGw_UserTable` 等）。`proxy/_types.py` 为向后兼容重新导出这些定义，因此现有导入仍然有效。
- `litellm/repositories/` 保存数据访问层。`BaseRepository[T]` 提供通用 CRUD（`find_by_id`、`find_many`、`create`、`update`、`delete`、`count`、`exists`）；`VerificationTokenRepository`、`TeamRepository` 和 `UserRepository` 等实体仓储在此基础上增加特定于领域的查询和写入操作。

修改这一层时应遵循的约定：

| 关注点 | 处理方式 |
|--------|----------|
| JSON 列 | Prisma 的 `Json` 列以 JSON 字符串存储。仓储在写入时执行 `json.dumps()`，读取时执行 `json.loads()`（参见 `_to_model` 和 `_build_*_data` 辅助函数）。 |
| 先归档后删除 | `delete_team` / `delete_token` 将行复制到 `AI-SecurityGw_Deleted*` 表，并在单个 `prisma_client.db.tx()` 事务中删除原始行。归档负载显式构建，只写入归档表中存在的列。 |
| 列名与字段名 | 当模型字段与数据库列不同时（例如 `org_id` 映射到 `organization_id` 列），仓储在两个方向上进行转换，而不是依赖 Pydantic 猜测。 |
| 数组变更 | 添加使用 Prisma 的原子 `push`（`add_member`、`add_admin`、`add_models`）以避免读-改-写竞争。删除则回退到读-改-写，因为 Prisma 没有原子数组移除操作。 |

要添加新实体，请在 `litellm/models/` 下定义模型，如果现有代码从 `proxy/_types.py` 导入它，则在该处重新导出，并在 `litellm/repositories/` 下添加仓储（普通 CRUD 继承 `BaseRepository`，如果实体需要加密、归档或原子数组更新，则添加定制方法）。参照 `tests/unit/repositories/` 中的测试。

---

## 2. SDK 请求流程

SDK（`litellm/`）提供核心 LLM 调用功能，直接 SDK 用户和 AI 网关都会使用。

```mermaid
graph TD
    subgraph "SDK Entry Points"
        Completion["litellm.completion()"]
        Messages["litellm.messages()"]
    end

    subgraph "main.py"
        Main["completion()<br/>acompletion()"]
    end

    subgraph "utils.py"
        GetProvider["get_llm_provider()"]
    end

    subgraph "llms/custom_httpx/"
        Handler["llm_http_handler.py<br/>BaseLLMHTTPHandler"]
        HTTP["http_handler.py<br/>HTTPHandler / AsyncHTTPHandler"]
    end

    subgraph "llms/{provider}/chat/"
        TransformReq["transform_request()"]
        TransformResp["transform_response()"]
    end

    subgraph "litellm_core_utils/"
        Streaming["streaming_handler.py"]
    end

    subgraph "integrations/ (async, off main thread)"
        Callbacks["custom_logger.py<br/>Langfuse, Datadog, etc."]
    end

    Completion --> Main
    Messages --> Main
    Main --> GetProvider
    GetProvider --> Handler
    Handler --> TransformReq
    TransformReq --> HTTP
    HTTP --> Provider["LLM Provider API"]
    Provider --> HTTP
    HTTP --> TransformResp
    TransformResp --> Streaming
    Streaming --> Response["ModelResponse"]
    Response -.->|async| Callbacks
```

**关键 SDK 文件：**
- `main.py` - 入口点：`completion()`、`acompletion()`、`embedding()`
- `utils.py` - `get_llm_provider()` 负责解析 模型 → 提供商
- `llms/custom_httpx/llm_http_handler.py` - 中央 HTTP 编排器
- `llms/custom_httpx/http_handler.py` - 底层 HTTP 客户端
- `llms/{provider}/chat/transformation.py` - 特定于提供商的转换
- `litellm_core_utils/streaming_handler.py` - 流式响应处理
- `integrations/` - 异步回调（Langfuse、Datadog 等）

---

## 3. 转换层

当请求进入时，会经过一个**转换层**在不同的 API 格式之间进行转换。
每次转换都隔离在各自的文件中，便于独立测试和修改。

### 在哪里查找转换

| 传入 API | 提供商 | 转换文件 |
|----------|--------|----------|
| `/v1/chat/completions` | Anthropic | `llms/anthropic/chat/transformation.py` |
| `/v1/chat/completions` | Bedrock Converse | `llms/bedrock/chat/converse_transformation.py` |
| `/v1/chat/completions` | Bedrock Invoke | `llms/bedrock/chat/invoke_transformations/anthropic_claude_transformation.py` |
| `/v1/chat/completions` | Gemini | `llms/gemini/chat/transformation.py` |
| `/v1/chat/completions` | Vertex AI | `llms/vertex_ai/gemini/transformation.py` |
| `/v1/chat/completions` | OpenAI | `llms/openai/chat/gpt_transformation.py` |
| `/v1/messages`（透传） | Anthropic | `llms/anthropic/messages/native/transformation.py` |
| `/v1/messages`（透传） | Bedrock | `llms/bedrock/messages/invoke_transformations/anthropic_claude_transformation.py` |
| `/v1/messages`（透传） | Vertex AI | `llms/vertex_ai/vertex_ai_partner_models/anthropic/messages/transformation.py` |
| 透传端点 | 全部 | `proxy/pass_through_endpoints/llm_provider_handlers/` |

### 示例：调试提示词缓存

如果 `/v1/messages` → Bedrock Converse 的提示词缓存不工作，但 Bedrock Invoke 可以工作：

1. **Bedrock Converse 转换**：`llms/bedrock/chat/converse_transformation.py`
2. **Bedrock Invoke 转换**：`llms/bedrock/chat/invoke_transformations/anthropic_claude_transformation.py`
3. 比较两者在 `transform_request()` 中如何处理 `cache_control`

### 转换如何工作

每个提供商都有一个继承自 `BaseConfig` 的 `Config` 类（`llms/base_llm/chat/transformation.py`）：

```python
class ProviderConfig(BaseConfig):
    def transform_request(self, model, messages, optional_params, litellm_params, headers):
        # Convert OpenAI format → Provider format
        return {"messages": transformed_messages, ...}

    def transform_response(self, model, raw_response, model_response, logging_obj, ...):
        # Convert Provider format → OpenAI format
        return ModelResponse(choices=[...], usage=Usage(...))
```

`BaseLLMHTTPHandler`（`llms/custom_httpx/llm_http_handler.py`）会调用这些方法——你永远不需要修改处理器本身。

---

## 4. 添加/修改提供商

### 添加新提供商：

1. 创建 `llms/{provider}/chat/transformation.py`
2. 实现带有 `transform_request()` 和 `transform_response()` 的 `Config` 类
3. 在 `tests/llm_translation/test_{provider}.py` 中添加测试

### 添加功能（例如提示词缓存）：

1. 从上表中找到对应的转换文件
2. 修改 `transform_request()` 以处理新参数
3. 添加验证该转换的单元测试

### 测试清单

添加功能时，请验证其在所有路径上都能正常工作：

| 测试 | 文件模式 |
|------|----------|
| OpenAI 透传 | `tests/llm_translation/test_openai*.py` |
| Anthropic 直连 | `tests/llm_translation/test_anthropic*.py` |
| Bedrock Invoke | `tests/llm_translation/test_bedrock*.py` |
| Bedrock Converse | `tests/llm_translation/test_bedrock*converse*.py` |
| Vertex AI | `tests/llm_translation/test_vertex*.py` |
| Gemini | `tests/llm_translation/test_gemini*.py` |

### 转换的单元测试

转换被设计为无需发起 API 调用即可进行单元测试：

```python
from litellm.llms.bedrock.chat.converse_transformation import BedrockConverseConfig

def test_prompt_caching_transform():
    config = BedrockConverseConfig()
    result = config.transform_request(
        model="anthropic.claude-3-opus",
        messages=[{"role": "user", "content": "test", "cache_control": {"type": "ephemeral"}}],
        optional_params={},
        litellm_params={},
        headers={}
    )
    assert "cachePoint" in str(result)  # Verify cache_control was translated
```
