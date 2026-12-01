---
name: rust-gateway
description: Add or change an HTTP route, extractor, response envelope, stream or router mount in the litellm-rust gateway crates (crates/gateway and crates/gateway-*). Use when adding an endpoint, parsing a request body, choosing an error envelope for an API surface, relaying SSE, or writing a router-level test
metadata:
  internal: true
---

# Rust 网关

`crates/gateway` 挂载端点路由并提供监听器。`crates/gateway-inference`、`gateway-mcp` 和 `gateway-ui` 拥有各自的端点，`gateway-auth` 是入站认证中间件，`gateway-management` 保存尚无路由的管理逻辑。`gateway-forward` 是反向代理，它将每个请求转发给 Python 代理，自身没有任何路由。某个 crate 若有自己的 `AGENTS.md`，其中会说明哪些内容属于它。请阅读你所涉及部分的参考文档

- [界面](../../litellm-rust/.agents/skills/rust-gateway/references/surfaces.md)
  - 每个 API 界面都会镜像 Python 代理在该处返回的信封，因此形状上的差异是刻意设计的
  - 错误类型字符串由状态码派生，提供商 body 会有界地透传
- [请求](../../litellm-rust/.agents/skills/rust-gateway/references/requests.md)
  - 提取器以该 crate 的 `Error` 拒绝请求，当错误需要请求 ID 时，处理器将 body 作为 `Result` 接收
  - 一条路径的每个别名都要一起注册，已知但未服务的路径由一个处理器处理
  - 流通过 `litellm_host_http::Sse` 转发，错误帧由该 crate 的 `Error` 渲染
- [测试](../../litellm-rust/.agents/skills/rust-gateway/references/testing.md)
  - 通过 `tests/support` 构建路由器，用 `oneshot` 驱动它，断言该界面所承诺的字段

错误在变成响应之前如何分类，属于 [`rust-error`](../../litellm-rust/.agents/skills/rust-error/SKILL.md) 技能，尤其是其中的 [网关](../../litellm-rust/.agents/skills/rust-error/references/gateway.md) 页面。Axum 自己的约定见其[文档](https://docs.rs/axum/latest/axum/)
