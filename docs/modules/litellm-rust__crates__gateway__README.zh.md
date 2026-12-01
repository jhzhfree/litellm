# Rust 网关

该二进制程序从 `LITELLM_CONFIG` 读取 YAML，并将配置的 MCP 服务器与推理路由一起挂载。MCP 启动需要可解析的 `general_settings.master_key`。每个 MCP 和 REST 请求都使用网关共享的认证中间件

## 在本地运行 MCP

从仓库根目录开始，在一个终端中启动 Python fixture：

```sh
MCP_HOST=127.0.0.1 MCP_PORT=8090 .venv/bin/python tests/integration/_support/mcp_e2e_upstream_server.py
```

在另一个终端中使用示例配置启动网关：

```sh
LITELLM_MASTER_KEY=local-mcp-key \
LITELLM_CONFIG=litellm-rust/crates/gateway/mcp_config.yaml \
HOST=127.0.0.1 PORT=4000 \
cargo run --manifest-path litellm-rust/Cargo.toml -p litellm-gateway
```

通过 REST 调用工具：

```sh
curl -sS http://127.0.0.1:4000/mcp-rest/tools/call \
  -H 'Authorization: Bearer local-mcp-key' \
  -H 'Content-Type: application/json' \
  -d '{"server_id":"math","name":"add","arguments":{"a":2,"b":3}}'
```

MCP 客户端可以使用相同的准入凭据连接到 `/mcp` 或带作用域的 `/math/mcp` 端点。MCP 端点上的工具名称带有配置的别名或服务器名称前缀

## 配置行为

`Config::load` 以广度优先顺序一次性解析嵌套的 `include` 文件。被包含的列表会追加，其他顶层值会替换之前的值。路径相对于声明文件解析，并以根配置目录作为回退

`environment_variables` 为注入的密钥源和 HTTP 设置提供标量覆盖，而不更改进程全局变量。凭据、静态头、URL 和 stdio 环境变量值可以引用 `os.environ/NAME`。模型提供商和 MCP 共享宿主的 HTTP 设置，包括 TLS 证书和环境代理。显式的环境 HTTP 设置优先于 `litellm_settings`

每个 MCP 条目支持 HTTP 或 stdio 传输、可选的固定 `server_id`、别名、工具允许列表、以秒为单位的超时，以及正的 `max_concurrent_requests`。省略或为空的工具允许列表允许所有上游工具。HTTP 条目接受 `static_headers` 和静态的 API 密钥、bearer、basic、authorization 或 token 凭据。stdio 条目接受 `command`、`args` 和 `env`。在 `env` 中使用显式的密钥引用，将配置的凭据传递给子进程

网关在打开监听器之前会初始化上游。当凭据无法解析或某个上游无法初始化时，启动失败。关闭时会取消上游连接并终止其拥有的 stdio 子进程

配置 schema 保留了 Python 的配置段，但解析某个配置段并不代表实现了对应的服务。MCP OAuth、基于数据库的服务器管理、护栏、支出核算、本地 Python 工具和旧版 SSE 上游连接仍未实现。不受支持的 MCP 设置和配置的护栏策略会在启动时失败。传入的旧版 SSE 客户端仍然受支持
