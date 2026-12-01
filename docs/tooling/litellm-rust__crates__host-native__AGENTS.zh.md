`litellm-host-native` 是托管调用的 Rust 驱动程序。`Driver` 拥有状态机、`HostCallHandler` 和 `Interceptors`。`advance()` 会内联回答服务和 hook，并在完成或到达下一个流边界时返回，持有 `Reply<ControlFlow<()>>` 直到消费者再次调用 `advance()` 或 `detach()`。丢弃驱动程序会丢弃状态机，从而取消调用。

需求由消费者决定，因此驱动程序绝不会生成生产者任务，也不会提前缓冲超出需求的分块。`litellm-host-http` 从响应体中 poll 它。`in_process::run_hosted` 代表 `StreamConsumer` poll 它。两者都会自行观察生命周期终止信号，驱动程序不会报告这些信号。

仅依赖 `litellm-host`。HTTP 编码保留在 `litellm-host-http` 中。`litellm-host-python` 直接驱动状态机，使 Python 回调保留在调用方的 asyncio 任务中。

`services.rs` 负责 `HostCallHandler` 及其借用实现和无服务实现。这是 Rust 驱动程序的处理器契约。共享 host crate 负责服务请求协议。
