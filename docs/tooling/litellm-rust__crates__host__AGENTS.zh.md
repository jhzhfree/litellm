`litellm-host` 定义类型化调用、执行钩子、宿主服务、流式交付和可恢复机器。HTTP 和 Python 驱动程序在各自的运行时中解释同一套暂停协议

| Responsibility | Shared contract | HTTP | Python |
| --- | --- | --- | --- |
| 输入和输出转换 | `Protocol::{Request, Response, StreamHead, Chunk, Error}` | 类型化输入。`ResponseEncoder` 和 `StreamEncoder` 生成 HTTP 值 | `PythonBinding` 解码准备好的参数、编码公开值并映射原生错误 |
| 宿主服务 | `Protocol::HostCall`、`HostServices::call` | `host-native::services::HostCallHandler` 回答类型化调用。`()` 处理没有宿主调用的协议 | `PythonHostCalls` 调用保留的 Python 对象。它可以与绑定共享一个所有者 |
| 主动钩子 | `Interceptors::{before_provider_request, after_provider_response}` 和 `hooks::CallHooks<Runtime>` | 请求拦截和可能失败的执行回调 | `PythonCallHooks` 还准备参数、转换公开响应并接收流式回调 |
| 被动观察 | `observation::ObservationSender` | 排队的执行和生命周期快照，由响应体保留 | 公开的 Python 回调仍然是具有既有失败策略的主动钩子 |
| 运行时驱动 | `Machine`、`HostRequest::{HostCall, Intercept, Stream}` | 响应体轮询控制需求 | 原生轮询和内联调用方任务的 Python await 控制进展 |

`hosted_call(request, observers, execute)` 从一个类型化请求开始。其路由闭包接收独立的 `HostServices`、`ChannelInterceptors` 和可选的观察发布者。它返回 `CallOutput`。仅靠托管调用管道就能通过需求回复转发返回的流。更低层的 `CallMachine` 使用者会收到一个 `CallContext`，其中包含分别命名的服务、拦截器、观察者和流式交付

核心路由构造函数准备其依赖项，并返回一个接受类型化请求的闭包。Python 只有在参数准备、预检和解码成功后才启动该闭包。这些步骤仍位于驱动程序的终止和错误处理之内。解码可能会保留对象以供后续宿主服务调用使用

每个驱动程序拥有终止分发。钩子可以改变或使执行失败。被动观察者不返回结果。HTTP 在响应转换或流耗尽后观察成功，出错时观察失败，响应体丢弃时观察取消。Python 保留异常身份，并且只映射一次原生失败。显式关闭 Python 流会为已交付的数据块报告成功。取消会停止进一步的回调分发

`interceptors.rs` 拥有 `Interceptors` 及其请求/响应负载类型。`lifecycle.rs` 拥有 `CallObserver`、`CallEvent`、`ExecutionEvent`、计时、失败来源和观察包装器。事件负载是泛型的，因此运行时可以保留自己的响应、异常和原始响应引用，而不引入语言依赖。`snapshot()` 将它们投影到拥有的观察契约中，不保留运行时对象。在直接路由和 HTTP 入口处分别传入拦截器和观察者。路由发布执行事件时独立于拦截

`hooks.rs` 拥有调用阶段接口及其运行时关联类型。它不包含任何 Python 类型或旧版回调策略。运行时通过 `HookRuntime` 提供其上下文和延续表示

`protocol.rs` 拥有 `Protocol` 和暂停消息，包括 `InterceptRequest` 和 `StreamDelivery`。`call.rs` 拥有路由输出及其到托管机器的适配。Rust 服务处理属于 `host-native::services`。协程通道句柄保留在 `machine/context.rs` 中

Rust 处理器通过 `litellm-host-native::Driver` 回答暂停，该驱动由 `litellm-host-http` 和 `litellm_host_native::in_process` 共享。`in_process::Host` 是服务、拦截器、流消费者和可选观察发布者的组合。它不是镜像每一种暂停的 trait。使用 `run_hosted` 来保留流完成与分离之间的区别

将 API 策略保留在 gateway-inference 和 python-bridge 中，将旧版回调策略保留在 callbacks-legacy-python 中。Python 绑定和钩子通过 `PythonOwned` 暴露保留的引用，具有幂等关闭和 GC 遍历。运行时机制保留在 driver、native、handle 和 runtime 模块中

拦截器内联运行，可以重写值或使执行失败。观察者消费来自 `observation_channel` 的拥有的 `CallEvent` 快照。其有界的 `ObservationSender` 绝不等待交付，并统计队列已满或关闭时丢弃的事件。宿主拥有接收者处理和耗尽。当一个接收者应同时收集执行和生命周期事件时，将同一个发布者传给机器构造和驱动程序。旧版 Python 回调通过 Python 适配器保留其既有的被 await、可能失败的行为

`ExecutionFacts` 和 `ResultSource` 描述执行，不涉及定价或预算策略。`Interceptors::result_ready` 通过被 await 的 `InterceptRequest::ResultReady` 交付这些事实。宿主在响应转换或流式交付之前收到它们。`ExecutionEvent::ResultReady` 是对应的生命周期事件，也可以作为被动快照发布。计费必须消费被 await 的路径，而不是有损的观察队列
