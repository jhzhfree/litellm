# 原生诊断追踪（tracing）

`litellm-tracing` 将标准的 `tracing` span 和事件连接到宿主提供的 `Sink`。它不依赖 Python。宿主可以选择作用域内分发（scoped dispatch），或显式安装全局订阅者

在原生代码中使用上游的 `tracing` 宏以及 `#[tracing::instrument(skip_all, fields(...))]`。宿主用其 sink 创建一个 `Logger`，对同步操作使用 `scope`，并用 `instrument` 包装 future。将 span 和分发（dispatch）都传播到生成的工作和返回的流中。`Logger::current()` 捕获当前的分发。现有的事件宏再导出仍然可用

绑定（bindings）通过实现 `litellm_tracing::Sink` 将事件连接到其宿主运行时：

```rust
pub trait Sink: Send + Sync + 'static {
    fn enabled(&self, metadata: &Metadata<'_>) -> bool;
    fn emit(&self, record: &Record);
}
```

将该实现传递给 `litellm_tracing::Logger::new(sink)`，然后调用 `logger.scope(|| litellm_tracing::info!(attempt = 1, "request started"))`。sink 负责宿主访问、级别映射、关联捕获和投递失败处理。`enabled` 在事件字段被求值或格式化之前运行。`emit` 借用一条记录；需要将投递排队的适配器必须把它需要的数据复制到拥有所有权的值中

记录保留事件元数据、消息和带类型的事件字段。每个事件都会运行 sink 过滤，因此运行时的级别更改会生效。sink 内部的日志记录会被抑制以防止递归

`sink_layer(sink)` 将同一适配器暴露为可组合的 `tracing_subscriber::Layer`，带有独立的动态过滤器。它记录 span 字段的更新，并将字段从外层 span 继承到内层 span，事件字段优先。关闭 span 时会在该 span 的级别上发出 `span closed`，携带 `span_name` 和单调递增的 `duration_ms`。投递时会重新检查 sink 过滤器。核心记录会路由结果，并保留路由 span 直到流结束、失败或被丢弃

Python 桥接将原生执行限定到一个 sink，该 sink 使用 LiteLLM 现有的 Python 日志记录器。它保留请求关联，在投递给处理器之前进行脱敏，将 Rust trace 事件映射为 Python debug，并通过 `sys.unraisablehook` 报告处理器失败。它只接受 LiteLLM 目标，从而将依赖项的线路诊断排除在应用程序日志之外

Python 使用者继续使用 `litellm._logging` 及其现有的日志记录器、过滤器、格式化器和上下文设置器。目录分发（catalog dispatch）为 Python 和原生诊断选择处理后端。纯粹的 `Processor` 接受显式设置，从不发出事件

未来的 Node 桥接可以用特定于运行时的投递实现相同的 sink，并通过 N-API 暴露相同的处理器。Node 回调调度、队列限制和关闭属于该桥接；此 crate 没有解释器句柄或输出队列

这是诊断日志。请求生命周期钩子和 `CustomLogger` 分发仍然是独立的
