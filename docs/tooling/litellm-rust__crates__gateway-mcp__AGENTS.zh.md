# MCP 网关

使用官方 [Rust SDK](https://github.com/modelcontextprotocol/rust-sdk) 的原生 MCP 路由，固定为 `rmcp 3.4.1`。该 crate 暴露一个可挂载的 Axum 路由器和一个 SDK `ServerHandler`

HTTP 路由器提供 `/mcp`、`/{server}/mcp`、`/mcp/{server}`、`/mcp/{server}/mcp`、旧版 `/mcp/sse` 和 `/mcp/sse/messages`、`/mcp/enabled`，以及 `/mcp-rest/tools/list` 和 `/mcp-rest/tools/call`。Streamable HTTP 支持无状态请求和旧版 initialize/session 流程。调用方通过 `HttpConfig` 提供关闭令牌、允许的主机、允许的来源和服务器身份

`NativeGateway` 聚合上游工具、提示词、资源和资源模板。工具与提示词调用会解析已注册的服务器前缀，包括包含连字符的前缀。资源名称会加上前缀，而其 URI 保持不变；读取要求恰好选择一个服务器。工具允许列表同时作用于发现和执行。上游分页会被完整拉取并做循环检测。聚合工具列表会保留健康的服务器，并在 `_meta["litellm.ai/server_outcomes"]` 下暴露经过净化的结果，而限定作用域的 REST 列表会保留上游失败

每一个 HTTP 失败，包括提取器拒绝以及旧版 SSE 和会话传输检查，都是一个 `Error`，其状态来自 `status()` 和 `{"detail"}` 信封。detail 是该错误的 `litellm_error::Report`，但上游失败和授权失败除外，它们的原因可能携带上游 URL 和后端细节。启动失败是 `ConnectError`，其 `Debug` 出于相同原因会对 SDK 的初始化原因做脱敏

## 集成

从已连接的 SDK 对等端构造 `Server` 条目，并将一个 `Registry` 传给 `NativeGateway::new`。在宿主机中保持它们的 `RunningService` 句柄存活，并在关闭时取消它们。SDK 对等端可以使用 stdio、Streamable HTTP 或其他 SDK 传输。连接建立、出站凭证、HTTP 客户端池和重连都由宿主机负责

在将网关的认证中间件与其他端点路由器合并之前，把 `router(operations, config)` 挂载在该中间件之后。`Registry` 是已授权静态目录，不是认证器。生产宿主机必须认证所有请求，包括 initialize、SSE GET、会话 POST 和 DELETE。认证中间件可以向请求扩展中插入 `SessionOwner`，以便在凭证轮换期间将会话绑定到稳定的主体。否则会话会绑定到所提供凭证和请求服务器作用域的摘要

实现 `ServerResolver`，为每个请求选择已授权的对等端和工具权限。它通过 `Context.parts` 接收 HTTP 请求头和可信扩展，并在可用时接收下游 MCP 请求上下文。路径和 `x-mcp-servers` 作用域只能缩小该选择，绝不能扩大。出站请求头不会自动复制

包装 `Operations` 以集成防护栏、支出日志、虚拟工具和其他策略。MCP 和 REST 执行都使用该接口。数据库管理、OAuth/BYOK 服务、工具集、OpenAPI 转换和语义搜索在此阶段属于集成职责，而不是该 crate 中的新实现

`RelayClient::for_request` 会将 sampling、elicitation、roots 和 progress 转发给发起请求的下游客户端。为该请求的上游连接创建它，并保持连接直到执行完成。不要在调用方之间共享该中继。Sampling 也可以改由注入的、由推理支撑的 SDK `ClientHandler` 处理

## 本地互操作性检查

从仓库根目录运行，这个仅回环的示例通过 SDK 的 stdio 传输运行现有的 Python MCP 夹具。它没有准入认证，仅用于本地测试

```sh
cargo run --manifest-path litellm-rust/Cargo.toml -p litellm-gateway-mcp --example stdio_proxy -- \
  .venv/bin/python -c 'import runpy; runpy.run_path("tests/integration/_support/mcp_e2e_upstream_server.py")["mcp"].run(transport="stdio")'
```

```sh
curl -sS http://127.0.0.1:4000/mcp-rest/tools/call \
  -H 'Content-Type: application/json' \
  -d '{"server_id":"local","name":"add","arguments":{"a":2,"b":3}}'
```

```json
{"content":[{"type":"text","text":"5"}],"structuredContent":{"result":5},"isError":false}
```

```sh
curl -sS http://127.0.0.1:4000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'MCP-Protocol-Version: 2025-11-25' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"local-multiply","arguments":{"a":6,"b":7}}}'
```

```text
data: {"jsonrpc":"2.0","id":1,"result":{"content":[{"type":"text","text":"42"}],"structuredContent":{"result":42},"isError":false}}
```
