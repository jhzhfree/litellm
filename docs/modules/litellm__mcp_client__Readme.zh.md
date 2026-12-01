# LiteLLM MCP 客户端

LiteLLM MCP 客户端允许你在 LiteLLM 中使用 MCP 工具

使用 `pip install 'litellm[mcp]'` 安装可选依赖，然后使用现有的公开导入：

```python
from litellm.mcp_client import call_openai_tool, load_mcp_tools
from litellm.mcp_client.client import MCPClient

client = MCPClient(server_url="https://mcp.example.com/mcp")
```

`litellm.experimental_mcp_client` 是 `litellm.mcp_client` 的已弃用别名，导入时会发出警告。核心的 `import litellm` 在没有 MCP extra 的情况下也能工作。在缺少 MCP 或 HTTPX2 依赖的情况下导入 MCP 客户端会抛出一个包含此安装命令的错误

## MCP Python SDK 兼容性

`mcp` 和 `proxy` extras 要求使用 2.x 版本线中 2.2 或更高版本的 MCP Python SDK。在不带这些 extras 的情况下安装核心 LiteLLM 不需要 MCP

现有的 MCP SDK1 客户端可以继续通过受支持的遗留 MCP 协议连接到网关。客户端和网关可以在各自独立的 Python 环境中使用不同的 SDK 版本。在 Phase 0 升级期间，现代协议通告（protocol advertisement）仍然禁用。请求 `2026-07-28` 的初始化请求体会回退到受支持的遗留版本 `2025-11-25`；显式的 `MCP-Protocol-Version: 2026-07-28` HTTP 头会被以 HTTP 400 拒绝

与网关共享 Python 环境的代码必须支持 SDK2。其 Python API 有破坏性变更，包括重命名的导入和蛇形命名法（snake_case）的模型属性，例如 `input_schema`、`is_error` 和 `structured_content`。这也适用于使用 LiteLLM 实验性 MCP 客户端返回的 SDK 对象的调用方。MCP JSON 字段保留其协议拼写，例如 `inputSchema` 和 `isError`

在将依赖 SDK1 的库与 `litellm[mcp]` 或 `litellm[proxy]` 一起安装之前，请先升级这些库；或者将这些客户端保留在单独的环境中并通过网络连接。例如，`langchain-mcp-adapters==0.2.1` 使用 SDK1 的 Python API，因此它被作为独立的遗留客户端测试，而不是作为共享的 SDK2 依赖

共享的单元测试工作流只运行一次 MCP 集成套件，在网关环境中使用 SDK2，并使用一个隔离的 SDK1 对端。在支持 SDK1 客户端期间，保留 SDK1 的 list/call 兼容性测试；当该支持被明确废弃且客户端迁移已有文档说明时，再将其移除

有关 Python API 变更，请参阅官方 [SDK 迁移指南](https://py.sdk.modelcontextprotocol.io/migration/)

## 自定义 HTTP 客户端与认证

MCP HTTP 和 SSE 传输现在使用 `httpx2`。通过 `aws_auth` 或 `resolved_auth` 传入的自定义认证必须实现 `httpx2.Auth`。覆盖客户端 HTTP 客户端工厂或自定义其事件钩子的集成必须使用 `httpx2.AsyncClient`、request、response、timeout 和 transport 类型

HTTPX1 的客户端、认证对象和钩子不会通过兼容性垫片进行适配。请在升级前将这些集成迁移到 HTTPX2。普通的 `MCPClient` 构造和 LiteLLM 现有的辅助函数导入仍然受支持；这不会恢复 SDK1 的 Python 导入，也不会恢复共享 Python 环境中驼峰命名法（camelCase）的 SDK 模型属性

## HTTP 重定向

对于可流式传输的 HTTP POST 请求，MCP SDK 会在所配置端点的来源（origin）内遵循保留方法的重定向，例如 HTTP 307/308。重定向到同一 scheme、主机和端口上的另一路径是可行的。SDK 还允许在同一主机上使用默认端口进行 HTTP 到 HTTPS 的升级

重定向到其他来源会在目标收到请求或凭证之前被拒绝。如果服务器重定向到不同的主机或端口，请直接配置最终的 MCP 端点 URL。设置 HTTP 客户端的 `follow_redirects` 选项不会覆盖 SDK 的策略
