# 预期结构

```text
tests/rust-python-harness/
├── __main__.py
├── cli/
│   ├── __init__.py
│   ├── catalog.py
│   └── commands.py
│
├── strategies/
│   ├── e2e_parity/
│   │   ├── __init__.py
│   │   ├── reporting.py
│   │   ├── sdk/
│   │   │   └── responses/
│   │
│   ├── trace_parity/
│   │   ├── __init__.py
│   │   ├── models.py
│   │   ├── reporting.py
│   │   └── sdk/
│   │       ├── chat_completions/
│   │       ├── messages/
│   │       ├── ocr/
│   │       └── transcription/
│   │
│   ├── unit_tests_parity/
│   │   ├── __init__.py
│   │   ├── reporting.py
│   │   └── runner.py
│   │
│   └── unit_tests_rust/
│       ├── __init__.py
│       ├── reporting.py
│       └── runner.py
│
└── shared/
    ├── parity/
    ├── tracing/
    ├── reporting/
    │   └── strategy.py
    └── unit_runners/
        ├── contracts.py
        └── suite_runner.py
```

- 策略是 `strategies/` 下的一个文件夹，带有一行式的 `AGENTS.md` 和一个恰好导出一个 `STRATEGY: StrategyDefinition` 的 `__init__.py`。其 id 必须等于文件夹名称
- `shared/reporting/strategy.py` 是契约：可运行的模块/套件规格、未实现/跳过的规格、运行器协议以及 `StrategyDefinition`
- 每个 `STRATEGY` 都显式分类每个 SDK 函数。感知表面的策略声明其表面，并对完整的「表面 × 函数」矩阵进行分类
- 仅在本地运行。不集成 CI
- `python -m tests.rust-python-harness run <strategy>|all` 运行选定的策略。`--function` 是通用的，而每个策略只暴露其支持的选项
- 示例：`run e2e_parity --surface sdk --function ocr`、`run unit_tests_parity --function ocr --pytest-arg=-x`，或 `run all --function ocr`
- `cli/catalog.py` 发现策略、校验其 Python 定义并对其进行排序。`cli/__init__.py` 构建 Click 命令树。`cli/commands.py` 运行选定的用例
- `e2e_parity/` 比较 SDK 对象、异常、回调和流，或网关 HTTP 响应
- `e2e_parity/sdk/<route>/` 存放 pytest 等价性文件，它们针对同一份录制好的提供商响应，分别通过 Python 实现和原生路由发送一次公共 SDK 调用，然后比较分派、提供商请求、响应和成功日志。每个已知缺口都是一个指明该缺口的严格 xfail。使用 `uv run pytest -o consider_namespace_packages=true tests/rust-python-harness/strategies/e2e_parity/sdk/responses -q` 运行它们。它们复用 `tests/test_litellm_rust/support` 中的录制服务器和隔离辅助函数，绝不属于 `tests/test_litellm_rust`，后者仅用于原生实现
- `trace_parity/` 分析 Python 调用栈，并打印 `litellm/` 下收集到的每个 Python 调用。它绝不收集 Rust span，也绝不重建原生扩展
- E2E 和 trace 策略从其文件夹中加载已注册的模块用例并运行特定于表面的执行
- `shared/unit_runners/contracts.py` 拥有由 `unit_tests_parity` 和 `unit_tests_rust` 消费的、类型化的逐函数单元测试契约
- `unit_tests_parity/runner.py` 在单独的进程中分别以 `LITELLM_RUST=0` 和 `LITELLM_RUST=1` 运行每个契约的 `unit_parity_scope`，并要求结果一致，包括失败也要一致。排除项需要在契约中给出理由
- `unit_tests_rust/runner.py` 运行每个契约的聚焦 Cargo 测试套件。原生 Rust 单元测试与其实现放在一起
- `shared/unit_runners/suite_runner.py` 运行在代码中注册的类型化套件，其 nodeid 形式为 `suite:<strategy_id>:<function>:<suite>`
- 每个策略在其自己的 `reporting.py` 中声明其报告章节和呈现方式。共享的报告代码仅提供可复用的模型和单元格格式化原语
- `shared/` 包含可复用的等价性、追踪、报告原语以及单元测试运行器机制
- 将 fixture 与其所属的 API 和现有的 Python 测试一起保留在当前位置
- 每个策略文件夹都带有一行式的 `AGENTS.md`，说明它应当做什么
- 使用 `uv run pytest -o consider_namespace_packages=true tests/rust-python-harness/shared tests/rust-python-harness/cli tests/rust-python-harness/strategies/trace_parity tests/rust-python-harness/strategies/unit_tests_parity tests/rust-python-harness/strategies/unit_tests_rust -q` 运行测试框架自身的检查
