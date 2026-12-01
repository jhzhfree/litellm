# Requirements

Core 必须在调用中途暂停，向宿主请求其自身无法完成的事情（Python 回调、机密和词元读取、`before_send` 重写、流需求），然后从停止处继续。对此 crate 的任何更改都必须满足以下所有要求。“其他实现”部分说明每个被拒绝的设计违反了哪一项。

- R1 Core 永不调用宿主：它只命名操作并等待答案，因此不依赖 PyO3 或任何其他宿主运行时
- R2 异步宿主工作由宿主自身的驱动程序在调用方的 asyncio 任务中等待（`litellm/rust_bridge/execution.py`），因此 `contextvars` 写入能到达调用方。Rust 侧的 `into_future` 会在复制的上下文中运行它
- R3 协程体在 yield 之间等待真实 I/O（HTTP、`spawn_blocking`、定时器），因此 `resume` 本身就是由调用方运行时驱动的 future
- R4 路由代码保持直线式异步（`host.route(OcrOp::ReadDocument).await?`），而不是手写状态
- R5 每个操作在编译时固定其答案类型：宿主不能用词元回答 `ReadDocument`，Core 也绝不会匹配它未请求的结果变体
- R6 协程体在恢复过程中产生的 yield 由同一次 poll 返回，因此宿主驱动程序的首次内联 poll 无需为每个操作额外转动事件循环
- R7 不会生成任务：`cancel` 或丢弃协程会丢弃协程体，不会有任何对象永远等待一个不可能到来的答案
- R8 多个 yield 可以同时处于挂起状态，因为路由代码会将 `Co` 的克隆交给词元提供器和 hook
- R9 稳定版 Rust

# Other implementations and why they do not fit

- Nightly `std::ops::Coroutine`：违反 R9，且其协程体无法在 yield 之间等待 future（R3）
- `genawaiter`：仅使用 noop waker 恢复异步协程体，因此协程体无法等待真实 I/O（R3）
- `simple_coro`：类型状态 `Coro` 将“先回答再恢复”作为编译期规则，但其协程体无法等待任意 future（R3），且其回复类型 `R` 按协程固定（R5）
- `corosensei` 及其他有栈协程：同步协程体运行在自身栈上，内部没有异步 I/O（R3）
- 带 `advance` 匹配的手写阶段枚举（旧的 `HostPhase`）：每个 await 点都会变成一个状态（R4）
- 注入带有 `async fn` 的宿主 trait：Core 会自行调用宿主（R1、R2）
- Sans-IO，即 Core 不执行 I/O，HTTP 成为又一个宿主操作：满足所有要求并使 `resume` 成为纯步进函数，但 HTTP、流式、重试和超时将从 Core 移出到每个桥接层中。这是唯一真正可行但未被采用的替代方案
- Temporal 的 Rust 工作流 SDK（`WorkflowFuture`、`WfContext`）是最接近的先例：就地 poll 的 `async fn`，通过通道发送命令并用 oneshot 解除阻塞。但其中角色是颠倒的（语言 SDK 拥有程序，Core 负责回答），且其工作流体不能执行真实 I/O

# Tradeoffs accepted

- 使用 tokio `mpsc` 通道加上每次 yield 一个 `oneshot`，而不是编译器生成的状态
- 协议错误（先恢复后回答、结束后恢复）是运行时 `ResumeError`，而不是编译错误
- 挂起的 yield 每次 `resume` 返回一个，按产生顺序排列，每个回复都回到产生它的 yield（R8）
- 在对应 yield 停止等待后发送的答案（例如协程体已对该 yield 超时）会被丢弃，因为协程体已继续前进
