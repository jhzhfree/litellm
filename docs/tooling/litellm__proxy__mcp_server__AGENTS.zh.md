# 实验性 MCP Server 变更指南

在修改此包之前，请阅读 @../../../../AGENTS.md。

本目录负责网关托管的 MCP server 实现。请将改动保持在拥有该行为的模块内部，只有当公共类型契约、数据库 schema、仪表盘或跨网关路由接线必须随之改变时，才触及本包之外的代码。

## 文件结构

请遵守当前的包边界：

```text
litellm/proxy/mcp_server/
  AGENTS.md
  server.py                  # ASGI/MCP route handling, sessions, tool calls   [PR7: 7-arm only — move BYOK/OAuth pre-fetch into resolver]
  mcp_server_manager.py      # upstream server registry, clients, tool routing  [PR7: _create_mcp_client swaps resolve_mcp_auth -> resolve_credentials]
  auth/
    user_api_key_auth_mcp.py # AI-SecurityGw admission auth and MCP request headers
    token_exchange.py        # OAuth token exchange handling                    [unchanged, V1TokenExchangeAdapter delegates here]
    litellm_auth_handler.py  # authenticated-user adapter for MCP sessions
  client_allowlist.py        # gateway-level client application allowlist (mcp_allowed_clients), a leaf module with no litellm.proxy imports
  outbound_credentials/      # NEW — typed upstream-credential resolution (resolve_credentials + arms)
    __init__.py              # public surface: resolve_credentials, the configs, CredError
    result.py                # Ok | Error union (pure stdlib)
    types.py                 # AuthConfig union, CredError, Subject, ServerSpec
    httpx_auth.py            # NoOpAuth, StaticHeaderAuth (every mode -> one httpx.Auth)
    resolver.py              # resolve_credentials(): exhaustive per-mode match + assert_never
    seams.py                 # injected Protocols (one per cache-touching mode)
    v1_adapters.py           # v1-backed seam bodies that delegate to auth/oauth2/db owners
    adapter.py               # to_subject / to_server_spec / raise_public (v1 <-> v2 boundary)
  discoverable_endpoints.py  # MCP OAuth metadata, authorize, token, callback
  byok_oauth_endpoints.py    # BYOK OAuth UI/API flow
  oauth_utils.py             # redirect URI and proxy base URL validation
  oauth2_token_cache.py      # OAuth2 and per-user token resolution/cache        [PR7: resolve_mcp_auth removed, cache class stays, V1OAuth2CacheAdapter delegates to async_get_token]
  db.py                      # MCP server, credential, env var, submission DB access  [unchanged, V1ByokStore delegates to _get_byok_credential / get_user_credential]
  toolset_db.py              # MCP toolset DB access
  rest_endpoints.py          # proxy REST facade for listing/calling MCP tools   [PR7: 7-arm only — pass identity + inbound token down instead of mcp_auth_header]
  openapi_to_mcp_generator.py# OpenAPI spec to MCP tool generation
  sampling_handler.py        # MCP sampling to AI-SecurityGw completion flow
  elicitation_handler.py     # MCP elicitation relay flow
  semantic_tool_filter.py    # semantic filtering of available MCP tools
  tool_search.py             # opt-in virtual tools (mcp_tool_search + mcp_tool_call) for large catalogs
  guardrail_translation/
    handler.py               # MCP guardrail result translation
  sse_transport.py           # SSE transport implementation
  mcp_context.py             # contextvars for MCP request/session metadata
  mcp_debug.py               # debug helpers
  tool_registry.py           # in-memory MCP tool registry helpers
  cost_calculator.py         # MCP tool cost calculation
  ui_session_utils.py        # dashboard session auth context helpers
  utils.py                   # shared primitives used by several modules
```

不要添加宽泛的万能模块。优先使用上面列出的现有归属模块，只有在新增一项独立能力、且放入现有模块会使其明显更难理解时，才新增文件。

## 实现规则

- 保持 AI-SecurityGw 准入认证与上游 MCP 认证之间的边界。准入认证属于 `auth/user_api_key_auth_mcp.py`。上游词元交换、委托认证、每用户 OAuth、BYOK 以及原始请求头转发属于专门的 OAuth/请求头模块。
- 将 `none`、bearer/API 密钥、OAuth、OAuth 词元交换、委托上游认证、SSE、streamable HTTP 和 stdio 视为彼此独立的流程。除非测试证明每种模式的行为仍然正确，否则不要将它们合并到单一通用分支下。
- 对遗留的 `delegate_auth_to_upstream: true` 要格外小心。`auth_type: oauth2` 配合 `delegate_auth_to_upstream: true` 已弃用，但仍受支持。一个本身就是 AI-SecurityGw 凭据的裸 `Authorization` 会被校验且绝不转发。任何其他 bearer 都是上游词元：它会被转发，并且当该用户被授予该 server 时，调用方会以它同时证明的 JWT 或自定义认证用户身份准入，否则以匿名身份准入。新 server 应使用 `auth_type: true_passthrough` 或 `auth_type: oauth_delegate`。OAuth 发现端点保持公开，以便客户端启动 RFC 9728 流程。
- 当字段对用户可见时，要在迁移、位于 `litellm/types/mcp.py` 或 `litellm/types/mcp_server/` 下的类型化模型、配置加载、本包以及仪表盘状态之间保持数据库字段同步。
- 在已有官方 MCP SDK 类型和成熟的 AI-SecurityGw Pydantic 模型处使用它们。避免在包边界处使用无类型的协议字典。
- 让安全敏感逻辑易于审计。请求头转发、IP 过滤、公网检查、词元存储、环境变量插值以及凭据加密，都需要针对允许路径和拒绝路径的聚焦测试。
- 避免给新代码添加注释，除非它们解释了不直观的安全或协议行为。优先使用清晰命名和小函数。
- 虚拟工具路径（`tool_search.py`，由 `mcp_tool_search_enabled` 控制）必须镜像正常工具流程：IP 过滤、server 白名单、逐密钥工具权限、无可访问 server 时拒绝、逐请求认证头、server scope、错误到 `isError` 的转换以及支出日志。应复用 `_list_mcp_tools` 和 `execute_mcp_tool`，而不是重新实现任何这些检查。

## 测试

在 `tests/unit/proxy/mcp_server/` 下镜像本包结构。
对于回归问题，请扩展已有的映射测试文件，而不要新建文件。使用与实现路径对应的子目录，例如 `auth/test_token_endpoint_auth.py` 对应 `auth/token_endpoint_auth.py`，`guardrail_translation/test_mcp_guardrail_handler.py` 对应 `guardrail_translation/handler.py`。

只有在扩展已存在于 `tests/mcp_tests/` 中的更广泛 MCP 集成场景时才使用该目录。路由、认证、工具列表、工具执行、OAuth、sampling、elicitation、数据库以及仪表盘会话相关的改动，都应首先在镜像的 `tests/unit/proxy/...` 路径下获得聚焦覆盖。

`utils.py` 中基于环境变量的常量（`LITELLM_MCP_SERVER_NAME`、`LITELLM_MCP_SERVER_DESCRIPTION`、`MCP_TOOL_PREFIX_SEPARATOR`）在导入时只读取一次。覆盖这些变量的测试必须重新加载模块，就像 `test_mcp_server_identity_env.py` 所做的那样，否则它们断言的是陈旧的值。
