# Python 转发兼容性

该选择性启用的转发网关在 Python 之前提供 HTTP/1.1 和 WebSocket 服务。Python 仍然拥有所有路由和策略。其协议契约和环境设置见 [AGENTS.md](../../litellm-rust/crates/gateway-forward/AGENTS.md)

## URL 片段与字面量井号

网关遵循 Hyper 的 `http::Uri` 解析。如果原始客户端在请求目标中发送未转义的 `#`，则只有第一个 `#` 之前的路径和查询会到达 Python。例如，`/v1/files?purpose=batch#retry&limit=1` 变为 `/v1/files?purpose=batch`，而 `/gemini/v1beta/files/a#b?key=k` 变为 `/gemini/v1beta/files/a`

这是可接受的行为，因为 `#` 表示 URL 片段，在解引用之前会被分离（[RFC 3986 第 3.5 节](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5)）。HTTP origin-form 只包含路径和可选查询，不包含片段（[RFC 9112 第 3.2.1 节](https://www.rfc-editor.org/rfc/rfc9112.html#section-3.2.1)）。浏览器和基于 URL 的客户端会在发送请求前省略片段，因此 UI 的哈希路由不受影响

路径或查询数据中的字面量井号必须编码为 `%23`，网关会原样转发。直接使用 h11 的 Python 也接受未转义的井号作为数据，但这种宽松的原始目标行为不在本 URL 契约范围内。活动套接字测试同时覆盖了[片段省略](../../litellm-rust/crates/gateway-forward/tests/exchange.rs)和[编码井号保留](../../litellm-rust/crates/gateway-forward/tests/exchange.rs)

## 与 uvicorn + h11 的已知差异

这些用例仍可作为被忽略的套接字测试执行。它们不是通过的等价性检查

| 输入 | 直接 Python | 经由 Rust | 回归测试 |
|---|---|---|---|
| 移除逐跳字段之后的一个请求头 | 保留其余请求头的顺序 | `HeaderMap::remove` 可能移动后面的请求头 | [dropping_a_hop_by_hop_header_keeps_the_others_in_order](../../litellm-rust/crates/gateway-forward/tests/exchange.rs) |
| 与其他名称交错出现的重复请求头名称 | 保留交错顺序 | 按名称对值分组，保留同一名称内的顺序 | [interleaved_repeated_headers_reach_python_interleaved](../../litellm-rust/crates/gateway-forward/tests/exchange.rs) |
| 过时的折叠请求头，例如 `x-a: b\r\n c` | 展开为 `b c` | 以 400 拒绝 | [a_folded_header_reaches_python_unfolded](../../litellm-rust/crates/gateway-forward/tests/exchange.rs) |
| 相同的 Content-Length 列表，例如 `7, 7` | 接受长度 7 | 以 400 拒绝 | [a_content_length_list_of_one_value_reaches_python](../../litellm-rust/crates/gateway-forward/tests/framing.rs) |
| 带分块传输编码的 HTTP/1.0 请求 | 解码请求体 | 以 400 拒绝 | [an_http10_chunked_upload_reaches_python](../../litellm-rust/crates/gateway-forward/tests/framing.rs) |

客户端可以通过发送未折叠的请求头、单个 Content-Length 值，以及分块上传时使用 HTTP/1.1 来避免解析器拒绝。集成方不得依赖不同字段名之间的请求头顺序

从此目录运行 `cargo test -p litellm-gateway-forward --test exchange --test framing -- --ignored` 可复现这些差异

## Connection 请求头处理

网关会剥离标准的逐跳字段以及由 Connection 指定的字段，但路由、表示、凭据、转发和 WebSocket 握手请求头除外。客户端不能指定这些端到端字段进行移除。私有的 `x-litellm-rust-peer` 始终替换任何客户端提供的值
