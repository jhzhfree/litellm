---
name: rust-tracing
description: Add or change Rust diagnostic tracing in litellm-rust, including route spans, subscriber layers, and Python logger delivery
metadata:
  internal: true
---

# Rust 追踪

在整个 Rust 代码中使用上游的 `tracing`，包括 `#[tracing::instrument]`、事件和 span 传播。将收集与投递基础设施集中在 `crates/tracing` 中。直接导入上游内容仍会到达我们配置的 subscriber；重新导出宏并不能控制投递。不要为此路径引入 Rust 的 `log` 或 `pyo3-log`

`litellm-tracing` 负责共享的 subscriber 层、span 字段收集和诊断处理。保持适配器可组合为 `tracing_subscriber::Layer`，由 `Logger` 提供宿主设置。运行时特定的投递属于宿主桥接。Python 桥接直接投递到现有的 Python SDK logger，保留其处理器、过滤、脱敏和请求关联。不要让 Python 依赖进入 `crates/tracing`

宿主配置 subscriber。让 Python 执行局限于其捕获的调度，而不要安装进程级 subscriber。在派生的工作和返回的流中同时传播 span 上下文和调度

在 core 中，对原生调用和托管机器共享的执行进行埋点。使用一致的路由、模型、提供商、流式和输出字段。将状态记录放在共享的提供商边界处，而不是把基础日志散落在各个处理器中。保持上游 HTTP 状态与路由成功相互独立

使用 `skip_all` 并显式选择字段。基础追踪不包含请求体、凭据、请求头和原始错误字符串。避免自动捕获 `ret` 或 `err` 中的敏感值。让载荷诊断保持独立，并受现有脱敏规则约束

返回的流会保留其路由 span，直到耗尽、出错或被丢弃，并且恰好有一个终止结果。Builder 构造不会启动追踪。绝不要跨 await 持有 span entry guard。诊断追踪仍与生命周期回调和 `CustomLogger` 调度相互独立

使用 `litellm_tracing::sink_layer` 将 sink 与其他 subscriber 层组合。它会将 span 字段继承到事件中，并发出带耗时的 span 关闭摘要。修改此行为时，要测试可观察记录、并发隔离、动态过滤、敏感字段排除和流取消

实现细节请参阅 [tracing API](https://docs.rs/tracing/latest/tracing/) 和 [subscriber layers](https://docs.rs/tracing-subscriber/latest/tracing_subscriber/layer/index.html)
