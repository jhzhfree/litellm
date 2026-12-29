- 目标不变量。实现和运行时校验可能滞后于这些规则

## 与 Python 使用方的边界

本 crate 拥有通用 `litellm-host` 机器和钩子的 CPython 执行机制。使用方提供领域绑定、宿主操作、公共结果构造和回调策略。Rust 依赖和 Python 导入都不得依赖 AI-SecurityGw 路由模块或旧版 `Logging`

`src/native.rs` 属于此处：它通过 Python 运行时运行通用机器，并拥有其待执行任务和中止句柄。不要将提供商选择、请求投影和公共异常策略放在其中。重命名为 `machine_runner.rs` 是可选的，且不得改变行为

`run_call` 返回未启动的 `Execution`，绝不点名 Python 流类或驱动器。使用方从 Python 驱动它，并通过 `StepTypes` 提供步骤类，而不是让本 crate 导入固定的 `litellm.rust_bridge` 模块。通用的挂起和执行状态校验属于此处。公共流包装器和 `_hidden_params` 约定属于使用方

从已构造的 Python 值创建已解析的 asyncio Future，以及运行时等待、解释器分离和 panic 隔离，都属于此处。选择哪些可调用异常变为公共 `RuntimeError` 属于使用方。`python-bridge::callable::wrap_failure` 拥有该策略

驱动器负责顺序：启动、参数准备、已准备参数钩子、绑定解码和机器启动。使用方提供的每次调用可能失败的资源设置，在所有参数钩子之后、使用已准备的参数视图、且在提供商工作之前运行。设置失败遵循现有的终止失败路径。创建或丢弃一个未启动的协程不得初始化客户端、获取凭据或捕获执行上下文

边界测试使用所提供的生命周期绑定来验证行为，而不导入 AI-SecurityGw Python 包。应固定内联等待、可等待的最终值、异常身份、取消、重入以及保留对象的释放，而不是固定模块名或源码布局

`HookChain` 按顺序组合 Python 运行时钩子。每个参数、线上请求和响应转换都将其结果传给下一个钩子。在所有参数转换之后，驱动器依次对每个钩子调用 `arguments_prepared`。保留的回调视图必须在后续策略钩子可以修改或拒绝该字典之前接纳它。SDK 策略由桥接组合作为一个钩子提供，绝不是单独的驱动器阶段或参数。钩子只实现它们需要的阶段。默认阶段保留所提供的值

终止通知共享所选的响应或异常。普通的通知错误被报告为 unraisable，不会跳过下一个钩子，也不会替换所选结果。准备、拦截和转换错误会中止链条。取消会停止所有后续的钩子分派。挂起保持内联在现有驱动器中，链条会遍历保留的事件值以供 GC

## 现有的运行时不变量

- 让本 crate 仅作为 CPython 运行时适配器：Serde 编组、解释器分离、tokio/asyncio 胶水、`Execution` 句柄、调用驱动器，以及 `PythonBinding`、`PythonHostCalls` 和 `PythonOwned` trait，还有 `host::hooks::CallHooks` 的 `PythonRuntime` 特化
  - 除 `litellm-host` 外不依赖 AI-SecurityGw 领域内容：无路由类型、无 `Logging` 策略、无公共 API 注册、无 cdylib 构建特性
  - `PythonCallHooks` 仅将共享的调用阶段接口约束到 `PythonRuntime` 和 Python 所有权。它不得重新声明这些阶段
  - `PythonCallEvent` 是共享 `CallEvent` 的特化，绝不是单独定义的生命周期。驱动器只发出一次 `Succeeded` 或 `Failed`，并且在取消后绝不分派回调。哪些 Python 对象消费这些事件是旧版适配器的事
  - `CallOptions` 可以独立于回调递送来发布快照。终止快照遵循已完成的钩子分派，取消绝不调用 Python 回调。对于 Python 驱动的调用，不要设置机器的观察发布器，使驱动器成为拦截到的提供商响应快照的唯一发布者
  - `PythonBinding::decode_request` 接收的是由 `prepare_arguments` 返回并经 `arguments_prepared` 更新的关键字视图，而不是调用方的 dict。从该视图解码的绑定会继承所有组合后的参数重写
  - 原生失败，包括宿主操作以 `InvokeError::Native` 返回的失败，都通过绑定的 `map_error` 恰好分类一次。在调用内部引发的 Python 异常，以及 `prepare_arguments` 或 `transform_response` 中的失败，则按原样抛出
  - 失败的 `map_error` 抛出时以原生错误的文本作为其 `__context__`，绝不被吞掉
- 使用方以 `use litellm_host_python::Error as HostError` 导入本 crate 的错误，这样它绝不会遮蔽使用方自己的 `Error`
- 使用标准的 PyO3 所有权和转换 API
  - 对于附加的操作/结果优先使用 `Bound<'py, T>`，对于保留使用 `Py<T>`。绑定/解绑不复制载荷
  - 对选定的 Serde 数据使用 `pythonize`，绝不使用 JSON 文本往返。通过 `Pythonized<T>` 共享转换
  - 保留 `PythonizeError` 到 `PyErr` 的标准转换。不要把原始 Python 异常字符串化为新的 `ValueError`
  - 将序列化器 panic 隔离保留在 `Pythonized<T>` 中：异步输出转换可能运行在未 join 的阻塞任务中，否则会使递送搁浅
- 对仅 Rust 的工作使用 `Python::detach`。Python 操作需要附着
  - 将诊断计数器保留在使用方中。包装器调用并不会衡量每一次解释器释放
  - 在可能调用终结器的 Python 调用或减引用之前，释放独占的类借用/锁。在不于遍历期间调用 Python 的情况下，将保留的 Python 边暴露给 GC
- 将协程驱动保留在共享的 Python 驱动器和原生句柄中
  - 共享驱动器实现：`litellm/rust_bridge/execution.py`，句柄：`src/handle.rs`，调用驱动器：`src/driver.rs`，由原生支撑的行为测试：`tests/lifecycle.py`。使用方提供生命周期绑定
  - 每个生命周期挂起点都在调用方的任务中内联等待。`into_future` 会创建单独的任务，无法满足此契约
- 参考：[所有权](https://pyo3.rs/v0.29.2/types.html)、[转换](https://pyo3.rs/v0.29.2/conversions/traits.html)、[pythonize 错误](https://docs.rs/pythonize/0.29.0/src/pythonize/error.rs.html)
  - [GC](https://pyo3.rs/v0.29.2/class/protocols.html#garbage-collector-integration)、[重入](https://pyo3.rs/v0.29.2/class/call.html)、[并行性](https://pyo3.rs/v0.29.2/parallelism.html)、[异步递送源码](https://docs.rs/pyo3-async-runtimes/0.29.0/src/pyo3_async_runtimes/generic.rs.html)
