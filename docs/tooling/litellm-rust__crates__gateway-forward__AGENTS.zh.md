# 转发网关

`Forward` 是位于 loopback 上 Python 代理之前的一个反向代理。Python 必须把每个请求看作客户端直接连接到它一样，因为每条 Python 路由（推断、MCP、透传、UI、WebSocket）都在其后提供服务，而 Rust 不知道它是哪一条

- 仅提供 HTTP/1.1 服务，与 uvicorn 一样。supervisor 绝不会把 Rust 放在使用 HTTP/2 的 Python 服务器之前
- 绝不对路由或路径做分支。某个端点需要的行为就是每个端点都会得到的协议行为
- 按[URL 契约](../../litellm-rust/crates/gateway-forward/FORWARDING.md#url-fragments-and-literal-hashes)逐字节转发方法、请求目标、请求头和 body。未转义的 `#` 会开启 fragment，并与之后的所有内容一起被省略，而 `%23` 会被保留。只丢弃逐跳请求头（RFC 9110 第 7.6.1 节），并设置 `x-litellm-rust-peer`，它替换客户端提供的任何副本
- 对两个 body 都做流式处理。绝不对 body 做缓冲、限制或超时，因为上传和提供商流没有上限
- 客户端断开会在每个阶段关闭上游连接，因为 Python 正是通过它得知要停止提供商流
- 在响应中途死亡的上游会使客户端 body 失败。绝不要干净地结束它，否则 SSE 客户端会把截断的流视为完整
- 绝不凭空编造 Host。Python 会用它构造绝对 URL，因此缺失的 Host 绝不能变成私有的上游地址
- 对于 Python 不可能原样收到的请求（不带 Host 的 HTTP/1.1、非 chunked 的传输编码、不带路径的目标），由 Rust 给出 uvicorn 会给出的状态
- 池化的上游连接会在 Python 的 keep-alive 超时之前很久就退役，因此请求绝不会落到 Python 正在关闭的连接上
- 空闲的客户端连接在 Python 的 keep-alive 超时后关闭，就像 uvicorn 关闭它们一样，这样消失的客户端无法永远占用 socket。只有等待下一个请求的过程被计时，进行中的交换永不被计时
- WebSocket 是 Python 提供的唯一协议切换。101 之后升级以原始字节中继，并在关闭时排空

## 布局

每个转发决策都有一个归属。`rewrite.rs` 以对请求和响应的纯函数形式拥有 Python 和客户端收到的内容。`error.rs` 中的 `Rejection` 是唯一为 Rust 自行回答的请求选择状态的地方。`settings.rs` 将环境解析为类型化值，因此 `Upstream` 从构造上就是 loopback origin。`server.rs` 接受客户端连接并拥有其超时，因为 `axum::serve` 不暴露超时，而 `connections.rs` 跟踪每条连接和中继以便关闭。`forward.rs` 和 `websocket.rs` 只移动请求、body 和升级后的连接，绝不自行触碰请求头。`connector.rs` 让 hyper 在 Python 停止读取请求后继续读取 Python 的答复

## 环境

`Settings` 只读取这些变量，且仅在设置了 `LITELLM_FORWARD_UPSTREAM` 时读取。`litellm/proxy/rust_forward/` 中的 Python supervisor 会根据 Python 实际运行的值设置每一个变量，因此它们都是必需的，缺失或无效的一个会让启动失败并指出其名称。该 crate 绝不读取 Python 自身的设置（`HOST`、`PORT`、`KEEPALIVE_TIMEOUT`、`GRACEFUL_SHUTDOWN_TIMEOUT`），也不保留 Python 默认值的副本，因为 Python 可以从环境中看不到的 CLI 标志获取这些值

| Variable | Meaning |
|---|---|
| `LITELLM_FORWARD_UPSTREAM` | Python 的 loopback origin，例如 `http://127.0.0.1:53211` |
| `LITELLM_FORWARD_HOST` | 公开绑定主机 |
| `LITELLM_FORWARD_PORT` | 公开绑定端口 |
| `LITELLM_FORWARD_UPSTREAM_KEEPALIVE` | uvicorn 保持空闲连接打开的秒数。池化连接在其一半时退役，空闲客户端连接在其之后关闭 |
| `LITELLM_FORWARD_SHUTDOWN_DRAIN` | 关闭时排空的秒数，已包含 Python 的优雅超时和拆卸余量 |

## 测试

通过真实 socket 使用 `tests/support` 测试，绝不用 `oneshot`。`Gateway` 像生产环境一样在监听器上运行转发器，`recording` 是一个行为良好的上游，捕获 Python 会收到的内容，而 `raw_upstream` 和 `Raw` 手动驱动字节，用于真实服务器不会产生的分帧、时序和断开场景。以分钟计的等待使用暂停的 tokio 时间，而不是真实的 sleep

转发器看到的是 HTTP/1.1 消息而非路由，因此测试按 uvicorn 可能发出的每种流量形态拆分为一个文件：`exchange`（普通请求和响应）、`framing`（分帧可被解析器以两种方式读取的请求）、`slow_head`（响应头前等待数分钟）、`stream`（增量响应 body）、`idle_stream`（长时间运行后变安静的流）、`upload`、`download`、`websocket`、`client_identity`、`lifecycle`（断开、池化、空闲超时、关闭）和 `roundtrip`（对生成消息的转发不变量）。新路由永远不会有自己的测试。将其行为添加到它已有的形态中，当它需要某个文件都未覆盖的线路行为时，再为其添加新的形态文件
