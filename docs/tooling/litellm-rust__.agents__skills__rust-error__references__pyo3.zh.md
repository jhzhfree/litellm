# Python 桥接

`crates/python-bridge` 通过每种错误类型一个映射函数，将 Rust 错误转换为 Python 异常。`#[pyfunction]` 返回 `Err(PyErr)`，pyo3 将其抛出，因此这些函数就是全部边界

| 错误 | 映射 |
|---|---|
| 来自某条路由的 `litellm_inference::Error` | `errors::route_failure`，对于未设置 marker 的路由，`route_error_to_pyerr` 是其简写 |
| OCR 错误 | `routes/ocr/errors.rs` 中的 `route_failure` 和 `to_pyerr` |
| 词元计数器、缓存、支出、密钥、参数检查 | 在注册函数的代码旁边放置一个 `From<Error> for PyErr` 或映射函数 |

路由宿主绝不从路由错误自身构造 `PyErr`。它调用映射，而映射是唯一知道异常类及其属性的地方

## 异常类

| 类 | 含义 | 载荷 |
|---|---|---|
| `RustUpstreamError` | 已发起提供商调用，且提供商以失败应答 | `args == (status, body)` 且始终设置 `headers` 属性，其为 `(name, value)` 对 |
| `RustBridgeDeclined` | 路由在调用提供商之前停止，因此宿主可以运行自己的路径 | `args == (message,)` |
| 来自 `pyo3::exceptions` 的标准类 | 任何在 Python 中含义相同的类，例如针对调用方输入的 `ValueError` 或 `TypeError`，针对文件的 `FileNotFoundError` 或 `OSError`，在 Python 会抛出它们的地方使用 `KeyError` 或 `OverflowError`，其他情况使用 `RuntimeError` | 渲染出的链，或在 Python 固定了文本的场合使用一致性文本 |

两个原生类来自 `crates/python-bridge/src/errors.rs` 中的 `create_exception!`，并通过 `#[pymodule_export]` 导出，这正是 [pyo3 指南](https://github.com/PyO3/pyo3/blob/main/guide/src/exception.md) 使异常可被导入的方式。它们的 docstring 是 Python 读取的契约。`errors::upstream_error(py, status, body, headers)` 是 `RustUpstreamError` 的唯一构造函数，因此载荷在路由之间不会不同

Python 在 `litellm/rust_bridge/failures.py` 中解码 `RustUpstreamError`，它用 `TypeAdapter` 校验 `args` 和 `headers`，并重建提供商的 `httpx.Response`。`litellm/rust_bridge/runtime.py` 捕获 `RustBridgeDeclined` 并读取其原因。`runtime.py` 中的 `_raise_upstream` 仍会为 `attempt` 路径手工再读一次 `args`，这是唯一需要合并到 `failures.py` 的解码。新增的事实应放入 `args` 或 `headers`，并且解码器要在同一次改动中学会读取它

两条路由还用布尔属性标记请求错误，由各自的 Python 路由模块读取：`host/routes/ocr.py` 中的 `ocr_request_format_error` 和 `host/routes/messages.py` 中的 `messages_request_error`。OCR 还会为 Python 一致性设置 `status_code` 和 `message`，以及 `native_settings_error`，只有 OCR 宿主会读回它，以区分设置失败与调用方异常。不要添加其他属性，Python 侧没有任何东西为它们定义类型

## 为什么用 args，而不是类型化子类

桥接使用 pyo3 的 `abi3-py310` 特性构建。在 abi3 下，`#[pyclass(extends = PyException)]` 只允许在 Python 3.12 及更高版本上使用，因此带类型字段的类不可用。即使在允许的情况下，pyo3 也会向原生基类的 `tp_new` 传入空元组，所以 `.args` 和 `str()` 都需要手工覆盖。因此载荷通过 `args` 传递，`create_exception!` 类会用 `new_err` 填充它

## 映射顺序

首先返回 core decline，即 `RustBridgeDeclined`，以 decline 的原因作为唯一参数，且不调用路由的公共映射。然后，调用内部抛出的 Python 异常（例如密钥管理器回调的异常）会原样返回。接着，提供商的应答作为 `RustUpstreamError` 传递。在 `/v1/messages` 上，被路由拒绝的请求会变成带有 `messages_request_error` 标记的 `ValueError`。其余一切通过 `is_request()` 拆分为 `ValueError` 或 `RuntimeError`，消息由 `litellm_error::Report` 渲染。缺少 API 密钥是 `RuntimeError`，因为 `is_request()` 对它返回 false，而 `missing_api_key_stays_a_runtime_error_while_other_auth_failures_are_value_errors` 固定了这一点

OCR 将 Python 一致性分支放在该顺序之前，每个分支匹配其自身公共枚举的一个顶层变体

| 分支 | 异常 |
|---|---|
| 提供商已应答 | 带有提供商请求头的 `RustUpstreamError` |
| `RequestFormat` | 带有 `ocr_request_format_error` 标记的 `ValueError` |
| 原因为 `NotFound` 的 `FileRead` | 命名路径的 `FileNotFoundError` |
| 其他 `FileRead` | 带有 io 消息的 `OSError` |

两条路由都通过各自的 `is_request()` 询问 `litellm_auth::Error::is_request()`，因此缺少密钥或 API base 在两条路由上都是 `RuntimeError`，而缺少调用方可以传入的设置（例如 region）则是 `ValueError`

使用 Python 含义匹配的标准类。缺失文件用 `PyFileNotFoundError` 是正确的，而文本说文件缺失的 `RuntimeError` 则不对。对于 Python 中定义的异常存在 `import_exception!`，但如今没有使用，因为 `failures.py` 通过 `litellm.exception_type` 映射到 AI-SecurityGw 的公共异常

## 拒绝（Declining）

`RustBridgeDeclined` 表示没有发起提供商调用，宿主可以针对同一调用运行自己的路径。tokenizer、embeddings 和词元计数器路由会从各自的预检查中抛出它，`route_failure` 会对 `declined()` 有答案的路由错误抛出它，因此来自转换深处的 decline 会以相同方式到达 Python。绝不要在请求发出之后因失败而抛出它，否则宿主会重复一次已计费的调用。`errors.rs` 中的 `a_core_decline_hands_the_call_back_to_python_before_the_public_mapping` 和 `route_failures_are_terminal` 固定了这两个方面

路由宿主通过 Python 路由模块的 `map_failure` 传递终止性失败，该函数运行 `litellm.exception_type` 并返回 Python 调用方期望的公共异常。decline 必须跳过该步骤。一旦被包装，它在调度器看来就像一次提供商失败，宿主便不再回退，因此 `route_failure` 在调用 `public` 之前就返回它

## 规则

- 绝不要将错误的 `Debug` 格式化进 `PyErr`
- 绝不要在调用点从字符串构造 `PyErr`。失败的参数检查应是类型化错误的一个变体，就像 `coercion.rs` 中的 `ProjectionError` 那样，只映射一次
- 调用内部抛出的 Python 异常保持为该异常。原样返回它，绝不要将其包装进 Rust 消息或字符串化为新的 `ValueError`。唯一的策略例外是调用方提供的 callable，其失败由 `callable::wrap_failure` 报告为 `RuntimeError`，并将原始异常作为 `__cause__`
- `#[pyfunction]` 或 `#[getter]` 内部的 `panic!`、`unwrap` 或 `expect` 会以 `pyo3_runtime.PanicException` 到达 Python，而它不是 `Exception` 的子类。应将失败建模为一个值
- 当映射自身调用 Python 时（如 `setattr` 所做的那样），用 `?` 传播其失败，而不要用 `.ok()` 丢弃它

## 测试

按照生产环境构造错误的方式构造 Rust 错误，映射它，并断言 Python 看到的契约。`Python::initialize()` 只需一次，然后 `Python::attach`

```rust
Python::initialize();
Python::attach(|py| {
    let failure = route_error_to_pyerr(litellm_http::Error::upstream(429, "slow down".into()).into());
    assert!(failure.is_instance_of::<RustUpstreamError>(py));
    let args: (u16, String) = failure.value(py).getattr("args").unwrap().extract().unwrap();
    assert_eq!(args, (429, "slow down".into()));
});
```

每类错误一个 `#[case]`，对类断言 `is_instance_of`，对载荷断言 `extract`。契约的 Python 侧在 `tests/unit/rust_bridge` 中通过 `failures.py` 测试
