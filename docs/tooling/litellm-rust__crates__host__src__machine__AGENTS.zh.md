# 可恢复执行

`Machine` 是面向驱动的可恢复执行契约。`CallMachine` 通过 `litellm_coroutine::Coroutine` 实现该契约，持有某次路由调用的异步执行。恢复会继续同一执行，它可能请求主机服务、调用钩子并交付多个流块

## 文件职责

| 文件 | 职责 |
| --- | --- |
| `mod.rs` | 模块声明和公共导出 |
| `contract.rs` | `Machine`、其 step 和 interruption future，以及主机失败值 |
| `coroutine.rs` | `CallMachine`、协程状态转换、执行 future 和机器故障 |
| `context.rs` | 路由的服务、钩子和流句柄，共享一个协程通道 |

保持契约独立于协程实现。驱动和包装器可以在不构造协程的情况下实现 `Machine`。在重组私有模块时，保持通过 `litellm_host::machine` 的现有公共导入稳定

凭证获取契约和可复用适配器属于 `litellm-auth-types`。路由可以使用 `TokenProviderHandle::from_callback` 通过 `HostServices::call` 请求凭证。将认证策略和特定于词元的 trait 排除在机器层之外

## 执行与回复

协程轮询路由 future 直到其完成或产出 `HostRequest`。每个请求携带一个带类型的 `Reply`，驱动必须在其恢复之前答复它，或者在中断或丢弃执行时放弃它。待处理的网络 future 是普通的异步等待，而不是主机挂起

`CallContext` 为路由提供彼此分离的能力：`HostServices` 请求主机操作，`ChannelInterceptors` 请求拦截，`ObservationSender` 发布事件，`StreamSender` 交付流值。将它们的产出—回复机制保留在 `context.rs` 中。真正的服务和钩子实现属于主机。这遵循 effect-handler 模式：路由请求一个操作，驱动处理它，路由带着回复继续。被挂起的计算保留在协程中。`Reply` 只提供其结果

流回复使用 `std::ops::ControlFlow<()>`。`ControlFlow::Continue(())` 允许流执行继续。`ControlFlow::Break(())` 告知它消费者已停止读取。持有回复会施加背压，直到消费者推进。将流转发以及流耗尽与分离之间的区别保留在 `crate::call::hosted_call` 中

`CallMachine::interrupt` 取消协程并返回所提供的失败。丢弃 `CallMachine` 会丢弃其执行 future。保留这两种行为，不要生成生产者任务，也不要在消费者需求之前轮询流块

## 主机职责

Rust 驱动位于 `litellm-host-native` 和 `litellm-host-http` 中。Python 驱动位于 `litellm-host-python` 中，并在调用方任务中等待 Python 钩子。将运行时调度、编码、终止观察和回调策略保留在这些层及其适配器中

公共行为测试属于 `crates/host/tests`。私有行为测试与其所属实现保持内联。通过行为而非断言文件布局来测试挂起答复、中断、资源释放和流需求
