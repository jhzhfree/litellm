# 范围

- 本目录仅通过 Python 公共 API 端到端测试 Rust 路径，以及下面的分发（dispatch）测试，不包括其他内容
- 只有当测试无法用 Rust 编写时才属于这里，也就是说它需要
  - Python 公共 API
  - Python 拥有的状态，例如 `litellm.cache` 和回调
  - 进程边界（fork、线程、事件循环）
- 任何可以从 Rust 侧检查的内容都放在 crate 自己的测试中
- 线路（wire）就是本地录制服务器。此处没有任何测试会访问真实的提供商

# 仅 Rust

- 在分发测试之外，将每条路由的 Python 实现视为已删除
  - 绝不要故意调用它
  - 绝不要让一个请求同时经过两个引擎
  - 绝不要比较 Python 和 Rust 的输出、响应头、缓存键或日志
- 如果某个测试在 Python 服务该调用时仍然会通过，那么它不属于这里
- 除分发测试外，每个测试都使用 `support.routing.assert_served_natively` 断言原生服务

# 分发测试

- 它们检查在给定规则下公共调用走哪条路径
  - 每个路由文件夹的 `test_dispatch.py`
  - 顶层的 `test_dispatch.py`，用桩路由测试 `PublicDispatch`
  - 顶层的 `test_public_entries.py`，用一个表运行每条路由的公共调用形式
- 它们将 `rules=` 直接传递给分发，或将整个测试包装在一个 `support.routing.routed(...)` 块中，并且它们桩掉原生绑定
- 它们可以调用 Python，因为两条路径之间的选择正是它们要测试的内容
- 在它们能够在没有已编译扩展的情况下运行于 `tests/unit/` 之前，它们留在这里

# 选择路径

- 使用 `support.routing.native_route(...)`，它会在 `catalog.RULES` 前面加上 `RUST_REQUIRED` 规则，并在退出时恢复
  - 路由文件夹通过其 `conftest.py` 中的 autouse fixture 将其应用于每个测试
  - 路由文件夹之外的测试将其整个函数体包装在一个 `native_route(...)` 块中
  - 子解释器脚本在其顶部一次性赋值 `catalog.RULES`
- 分发测试改用 `support.routing.routed(...)`，它将 `catalog.RULES` 设置为恰好给定的规则
- 每个测试只打开其中一种一次，绝不要按调用打开。它们会交换模块全局变量，因此重叠的块（`asyncio.gather` 中每个任务一个）会乱序恢复，并把规则泄漏到后续测试中
- 绝不要通过 `LITELLM_RUST`、`litellm.rust(...)` 或任何其他重新绑定 `catalog.RULES` 的方式选择后端
- 此处没有任何测试依赖发布开关（rollout switch）
  - 只有无规则、`PYTHON_ONLY` 和 `RUST_REQUIRED` 能在没有该开关的情况下选择路径，因此这里只使用这些发布配置
  - Rust 加 Python 回退需要该开关，因此在本目录无法触达
  - `LITELLM_RUST` 和 `litellm.rust(...)` 的含义在 `tests/unit/rust_bridge/test_configuration.py` 中测试，主要通过 `decide` 测试，它将两者都作为普通值接收
- 无论 `litellm/rust_bridge/catalog.py` 中随附的发布配置如何，测试都会通过，包括 `PYTHON_ONLY` 路由

# 布局

- 每条路由一个文件夹（`ocr/`、`messages/`、`responses/`、`chat_completions/`），全部使用相同的文件名
  - `test_dispatch.py`：规则为每次公共调用选择哪条路径，以及该调用是否到达原生路由
  - `test_requests.py`：到达线路的 Python 输入
  - `test_failures.py`：抛给调用方的错误，以及提供商 IO 之前的拒绝
  - `test_settings.py`：全局变量、环境变量、命名凭据及其优先级
  - `test_streaming.py`：流转发、提前关闭和流期间日志
  - `test_callbacks.py`：日志钩子契约
  - `test_body_hooks.py`：处理器请求体钩子，例如拦截器和智能体循环（agentic loops）
  - `test_lifecycle.py`：取消、并发、上下文和嵌套调用
  - `test_cache.py`：从该路由看到的已配置缓存
- `embeddings/` 目前只包含 `test_dispatch.py`
- `<route>/data.py` 保存该路由的请求数据及其 `call`
- `<route>/conftest.py` 拥有 `server` fixture 和 autouse 的 `native` fixture
- `support/` 只保存与路由无关的辅助工具
- 绝不要跨路由参数化同一个测试，`test_public_entries.py` 除外，其主题正是每条路由都以相同方式服务其公共调用形式
- 只有当公共 API 无法触达某个案例时，才直接调用 `_native`
