- 以目标不变量为准，而不是以"已完成"的声明为准。当它们与下方的 crate 指南冲突时，以目标不变量为准

## 边界迁移

将领域组合保留在此处，将执行机制保留在 `litellm-host-python` 中。一个辅助函数不能仅仅因为使用了 PyO3 就属于运行时适配器。AI-SecurityGw 的参数规则、提供商默认值、公共响应、公共异常策略以及缓存或密钥管理器兼容性仍然是产品的职责

桥接层向运行时适配器提供 Python 生命周期绑定和公共流构造。保留单一的内联协程驱动器。移除宿主中硬编码的导入时，不得引入另一个驱动器或为调用方钩子另起 asyncio 任务

`src/callable.rs::wrap_failure` 在此处负责可调用对象的异常策略。Resolved-Future 的构造使用 `litellm-host-python::ready_future`，并传入一个已经构造好的 Python 值。将特定于缓存的序列化和禁用缓存的结果保留在此处

分步骤实施迁移，每一步都保持公共 API 契约：首先推迟路由资源设置，直到准备好的参数和预检可用；然后提供生命周期绑定和独立的公共流构造；最后迁移那两个辅助函数。每一步都要同时修改宿主接口及其调用方。`native.rs` 的重命名是可选的，放在最后

每一步都需要在所属 crate 中有针对性的回归测试，并在公共契约跨越 crate 时提供 Python 集成覆盖。验证延迟设置和设置失败的顺序、调用方任务与上下文身份、同步和异步流、异常来源、取消以及 GC。使用全新安装的扩展来验证 Python 行为，并在公共签名发生变化时更新 `_native.pyi`。不要把这些指令当作迁移已完成的证据

## 现有桥接层不变量

- 保持本 crate 作为 `litellm-host-python` 面向产品的 PyO3 消费者
  - 负责注册、输入投影、路由宿主以及用它响应操作（文件读取器、令牌提供者）的调用方可调用对象、公共响应/错误构造，以及每次调用时对机器、路由宿主和回调契约的组合
  - 遗留回调共享（调用方的 args、kwargs 和 request 对象、body/header 根节点、对未更改 body 键的重新别名）位于 `litellm-callbacks-legacy-python` 中，由 `PublicCall` 和 `LegacyLogging` 负责。桥接层将公共调用移交出去，不保留副本
  - 面向值的执行、同步等待、嵌套运行时检查、信号轮询和 panic  containment 位于 `litellm-host-python`。原生异步工作使用 `pyo3-async-runtimes`，Serde 输出使用 `Pythonized<T>`
  - 核心拥有类型化的原生状态、路由机器、提供商准备/IO 和归一化。宿主驱动器拥有终止事件。`litellm-callbacks-legacy-python` 中的遗留适配器拥有 `Logging` 分派策略
  - Python、Rust SDK 和网关使用同一个带生命周期的核心路由入口点。提供商辅助函数保持私有，绝不成为桥接可访问的传输驱动器
  - 内置的提供商/配置/密钥/认证/文档准备保留在 Rust 中。调用方编写的回调和针对性的 Python 文件读取只在核心选定的点位运行
- 明确以启用 GIL 的 CPython 为目标，使用 `#[pymodule(gil_used = true)]`。将纯 Rust 工作分离出去
  - GIL 和 tokio 不变量，分别由 `host-python` 中的测试固定（`runtime.rs`、`gil.rs`），以便回归在代理死锁之前就在那里失败：
    - 等待运行时时绝不要持有 GIL。同步入口点用 `release_gil` 包裹 `block_on` 来释放 GIL，因为否则每个附加的任务都会等待那个正在等待它们的线程（[pyo3 parallelism](https://pyo3.rs/v0.29.2/parallelism.html)）
    - 绝不要从 tokio worker 中调用 `block_on`。同步入口点会拒绝并报错 "cannot run from a Tokio context"，而不是在运行时内部 panic（[tokio `Runtime::block_on`](https://docs.rs/tokio/latest/tokio/runtime/struct.Runtime.html#method.block_on)）
    - 在 future 内部，只在 GIL 开销很低的工作中使用 `Python::attach`：克隆 `Py<T>`、构造一个小值、读取配置快照。任何可能阻塞的操作（密钥管理器读取、执行 I/O 的回调、导入、网络调用）都要通过 `litellm_host_python::attach_blocking`，它会在阻塞池上运行，使异步 worker 继续轮询其他调用（[tokio `spawn_blocking`](https://docs.rs/tokio/latest/tokio/task/fn.spawn_blocking.html)）。`block_in_place` 不是替代方案：它需要多线程 worker，并且仍然会抢占该 worker
    - `attach_blocking` 的工作运行在解释器未创建的线程上（由 `threading.get_ident()` 测试固定）。因此与任何外部线程 attach 一样，它没有正在运行的 asyncio 循环，也没有全新的 `contextvars` 上下文：不要交给它协程或任何绑定到调用方循环的东西
    - 丢弃 await（asyncio 取消）不会中断 Python 调用。调用会一直运行到完成，其结果被丢弃。其中的 panic 会作为 panic 到达等待中的任务
    - 当新的接缝改变了上述任何一条时，在 `gil.rs` 中添加用例。测试就是规范
  - 自由线程需要单独的运行时/并发验证。在 PyO3 0.28+ 上，省略该属性并不会退出该行为
- 保持公共参数绑定和 Python 对象来源
  - 只在引用读取点投影被消费的字段。不要急切地序列化整个对象图，也不要基于相等性重建别名
  - 保留特定于提供商的上传/提交/轮询观察以及编码边界。已签名/构建时捕获的字节不得被静默重新序列化
- 转换错误以及调用开始后的每一个失败都是终止性的
  - 禁用/不可用的原生执行只能选择一次遗留路径。回调异常绝不授权回退或重放
- 在 `litellm/rust_bridge/execution.py` 中使用一个普通的内联 `async def` 驱动器，原生句柄和调用驱动器位于 `litellm-host-python` 中
  - 契约：生成器风格的 `send`（`send(None)` 启动）、`throw`、幂等的 `close`。显式标记的 `Await`/`Complete` 保留可等待对象的最终值
  - 校验 Created/Running/Suspended/Closed 协议状态。机器产生操作，驱动器发出一个终止事件，适配器决定分派策略
  - 将产生副作用的设置/上下文读取/时间戳推迟到启动时。未启动句柄的销毁独立于 Python `finally` 释放输入
  - 只捕获所选 await 的错误。启动/恢复错误向上传播，`GeneratorExit` 关闭时不再进行后续 await
  - 内联钩子保留调用方任务/线程/循环以及上下文写入。`into_future` 会创建单独的任务，无法满足此契约
- 在终止分派之前完成可能失败的公共响应/错误构造、替换和元数据
- 确保所有权在挂起、重入、取消和 GC 过程中安全
  - 在核心中保持原生提供商状态的类型化。不要通过不透明的 Python 传输/响应类来回传递
  - 优先保留一个 `Py<PyBaseException>`，通过 `PyErr::into_value(py)` 获得。重建短暂的 `PyErr` 时，保留身份、回溯、原因和上下文
  - 遍历每一个拥有的 Python 边，包括重复引用。遍历过程中不能调用 Python
  - 在短暂的借用下取出状态并标记为 Running，在调用 Python 之前释放借用/锁，在可能触发 finalizer 的 drop 之前发布终止状态
  - Close/GC/延迟释放是幂等的且可重入，包括在 Rust 展开期间。只释放拥有的引用，绝不清空调用方容器或掩盖所选错误
  - 机器拥有其进行中的提供商 future。`interrupt` 同步丢弃它，以便在驱动器返回前释放提供商捕获物，且没有任务比调用存活得更久
- 在替换自定义协程之前，通过全新安装且经过来源校验的扩展以及原生执行的正面证据来验证行为
  - 覆盖可接纳的提供商工作流、绑定/读取点/身份行为、失败续跑、终结、不重放、延迟门控、重入、GC 和取消终止
  - 优化前先测量真实的转换/复制成本。用 `PyBackedBytes` 保留输入契约和捕获生命周期，并在缓存名称时保留查找时机
  - 提供准确的 `_native.pyi` 声明和类型标记。区分返回 Future 的绑定与返回协程的绑定
- 参考：[所有权](https://pyo3.rs/v0.29.2/types.html)、[GC](https://pyo3.rs/v0.29.2/class/protocols.html#garbage-collector-integration)、[异常传递](https://docs.rs/pyo3/0.29.2/pyo3/struct.PyErr.html#method.into_value)、[重入](https://pyo3.rs/v0.29.2/class/call.html)
  - [GIL 策略](https://pyo3.rs/v0.29.2/free-threading.html)、[实验性 async 限制](https://pyo3.rs/v0.29.2/async-await.html)、[任务转换](https://docs.rs/pyo3-async-runtimes/0.29.0/pyo3_async_runtimes/fn.into_future_with_locals.html)、[原生取消/传递](https://docs.rs/pyo3-async-runtimes/0.29.0/pyo3_async_runtimes/tokio/fn.future_into_py.html)
  - [性能](https://pyo3.rs/v0.29.2/performance.html)、[PyBackedBytes](https://docs.rs/pyo3/0.29.2/pyo3/pybacked/struct.PyBackedBytes.html)、[类型标注](https://pyo3.rs/v0.29.2/python-typing-hints.html)

`litellm-rust/crates/python-bridge` 的规则。

## 职责

`python-bridge` 是 Python AI-SecurityGw 与 Rust 转换之间的 PyO3 边界。
保持本 crate 精简。它暴露 AI-SecurityGw Rust API、组装领域请求、
将领域错误映射为 Python 异常，并将通用转换和
GIL 处理委托给 `litellm-host-python`。

## 桥接形态

- 每个顶层 AI-SecurityGw 路由优先只提供一个稳定方法，例如
  `messages(...)`，调用对应的 `litellm-inference-<fmt>` 入口点。
- 除非有实测理由，不要为每个提供商辅助函数添加一个导出的 PyO3 函数。
- 提供商分派属于 `litellm-inference-*` 路由 crate（例如
  `litellm_inference_messages`），而不属于这个 PyO3 crate。
- Python 拥有灰度发布状态和回退。Rust 应返回错误。Python
  决定是抛出还是回退。对于仅限 Rust 的提供商/路由（没有
  Python 参考实现），Python 侧只是一个调用 Rust 的薄分派，
  当桥接不可用时抛出错误，不进行回退。
  - 通过向 `PublicDispatch.run`/`arun` 或 `runtime.run`/`arun` 传入 `python=NO_PYTHON`（`litellm.rust_bridge.runtime`）来声明，绝不要用一个会抛出的替身可调用对象，并为其每一种上下文提供 `RUST_REQUIRED` 目录规则
  - 任何其他决策、无法投影的调用或绕过都会在原生运行之前抛出
    `NoPythonImplementationError`，这样错误声明的路由会在测试中失败，而不是到达已删除的代码。删除某条路由的
    Python 实现时，应在同一变更中将其分派切换为 `NO_PYTHON`
- 保持 Python 接口最小化（每条路由远少于 100 行）：它只
  整理输入并调用 Rust。不要添加按路由的特性开关，也不要
  把提供商分派放进 `litellm/main.py`。它位于
  `litellm/llms/<provider>/<route>/` 下的薄分派类中。

## 数据处理

- 跨调用（包括替换 API）复用大型不可变的打包数据和解析后的目录。共享 Rust 存储并缓存重复的 Python 投影，而不是每次访问都重新解析、序列化或复制完整负载
- 用 `PyOnceLock<Py<T>>` 缓存拥有的 Python 对象，然后在 attach 状态下绑定并克隆引用。不要在 attach 状态下使用阻塞的 `OnceLock::get_or_init`
  （[PyO3 initialization](https://pyo3.rs/v0.29.2/faq.html)、
  [reference ownership](https://pyo3.rs/v0.29.2/types.html)）
- 绝不在解释器之间或解释器重新初始化时复用 Python 对象。一次性缓存只用于不可变数据。可重载/自定义的数据需要带版本的
  条目或失效机制，调用方可变的 Python 容器绝不能被共享
- 测试内容未改变以及分配复用，而不只是值相等。将打包数据访问器替换为目录 API 时保留此覆盖
- OCR 负载可能包含个人数据和大型 base64 图像。不要记录负载或提供商响应。
- 避免不必要地多次复制大型负载。当前的 JSON 往返对初始脚手架来说可以接受，但未来的性能工作应在将 Rust 覆盖范围扩展到图像密集路径之前评估直接的 PyO3 转换。
- 仅在映射函数中为 Python 渲染 Rust 错误，使用
  `litellm_error::Report`，绝不使用 `Debug` 或文档内容。上游
  body 会原样作为 `RustUpstreamError` 的参数到达 Python，用于提供商错误
  映射。256 字符上限只适用于 HTTP 错误诊断，不适用于
  响应 body。不要记录这些参数。

## 测试

- `cargo test --workspace` 必须能编译本 crate。
- Python 测试必须覆盖每条暴露路由的桥接禁用、桥接启用以及模块缺失回退行为。
