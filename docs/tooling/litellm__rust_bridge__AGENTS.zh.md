# 职责归属

- 本包负责
  - 为每次调用选择 Rust 或 Python，并在 Rust 不可用时回退到 Python
  - 原生边界处的 Python 公共 API 兼容性
  - 将 Python 设置投影为 Rust 读取的值
  - 交给 Rust 桥接的 Python 绑定
- 它不负责
  - 提供商执行，这属于 Rust core
  - CPython 运行时机制，这属于 `litellm-host-python`
  - 遗留回调共享和调度策略，这属于 `callbacks-legacy-python`
- `host/` 存放 Rust 按名称导入以读取 Python 所有状态模块。`host/AGENTS.md` 说明了该契约

# 路由

- `catalog.py` 做决策，检测器描述请求，`dispatch.py` 应用决策
- 共享检测器位于 `detectors.py`；仅用于某条路由的检测器位于 `<route>/detectors.py`
- 第一条匹配的规则获胜。没有规则匹配的上下文保留在 Python 上
- 某条路由的所有仅 Python 排除项（一条 `targets` 或 `features` 规则）都位于该路由任何 Rust 规则之上
- Python 侧为 `NO_PYTHON` 的路由，对其能产生的每个上下文都解析为 `RUST_REQUIRED`
  - `tests/test_litellm_rust/test_public_entries.py` 将这样的路由标记为 `python=None`，因此移除某条路由的 Python 会同时改变其 entries、规则以及该字段
- 检测器读取与遗留 Python 路径相同的输入，因此 catalog 和回退机制对哪些请求需要 Python 达成一致
  - 路由的上下文、其 target 以及其 features 都读取 `NativeCall.resolved`，因此一个参数无论是按位置、按关键字还是作为签名默认值传入，计算方式都相同
  - 当遗留处理器不同时，路由的同步和异步调度读取不同的检测器映射：Messages 只在异步调用上运行 pre-request hooks、web search 拦截和 interceptors，而同步 Responses 处理器自身运行 deployment hook
- 抛出的检测器会让调用保留在 Python 上。`PublicDispatch` 会记录它，绝不会因路由问题让调用失败
- `catalog.RULES` 是上线策略，自身没有测试。测试会传入它们所需的规则，因此每当 `RULES` 改变时，都要通过审查检查这些不变量

# 公共入口

- 每条路由都以相同方式提供 `a<entry>(...)`、`<entry>(..., a<entry>=True)` 和 `a<entry>(..., a<entry>=True)`，向原生层交付一个相同的 `NativeCall`，且异步绑定上不带 async 标志
- `tests/test_litellm_rust/test_public_entries.py` 为其表中的每条路由维持这一点，因此新增公共路由要在那里添加一行

# 执行

- `execution.py` 负责通用内联执行、流迭代以及 Rust 构造的 step 类
- 原生入口点返回一个未启动的 `Execution`。`execution.synchronous` 或 `execution.asynchronous` 通过 `run` 或 `drive` 将其交给调用方，因此 Rust 绝不命名 Python driver 或 stream 类
- 只保留一个 driver，实现生成器风格的 `send`（`send(None)` 启动）、`throw` 和幂等的 `close`
- 通用步骤和挂起处理绝不依赖 AI-SecurityGw 响应元数据。公共流构造、`_hidden_params` 和请求头兼容性保留在产品包装器中，通用流头保持不透明
- 在调用方的任务中 await 每个选定的挂起点，使 hooks 保持其线程、事件循环和上下文
- 将最终的 awaitable 作为值返回，而不是隐式地 await 它
- 关闭、取消和 `GeneratorExit` 会释放执行，而不会重放提供商工作或启动更多回调

# 回退

- 原生准入可以在执行开始之前选择 Python
- 执行开始之后的失败是终止性的，绝不会触发回退
- 创建未启动的原生协程不会获取客户端或凭据，也不会捕获执行上下文

# 原生扩展

- `_native` 随每个 wheel 一起发布，sdist 会构建它，因此它始终可导入
- 使用 `from litellm.rust_bridge import _native` 导入它，并使用 `_native.pyi` 声明的属性
- 绝不要为缺失的扩展添加 `None` 分支、`getattr` 默认值或替身类

# 验证

- 针对新安装的扩展检查跨语言行为，覆盖未启动调用的释放、设置顺序、异常身份、同步和异步流、取消和 GC
- 保持 `_native.pyi` 准确描述哪些 API 返回 Future、哪些返回协程
- 本包的单元测试位于 `tests/unit/rust_bridge/`，端到端 Rust 路径测试位于 `tests/test_litellm_rust/`
