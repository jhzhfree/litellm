---
name: rust-python-boundary
description: Decide where Python-shaped input becomes typed Rust in litellm-rust. Use when reading config.yaml values, os.environ/ references, REDIS_* or other environment layering, get_secret fallbacks, or kwargs and objects handed over from Python, when coercing text to a bool, int or float the way Python does, or when adding a dependency on litellm-python-compat
metadata:
  internal: true
---

# Python 边界

Python 形态的输入只在两个 crate 中转换为带类型的 Rust。越过它们之后，每个 crate 处理的都是带类型的值，因此没有任何 crate 会重新猜测 Python 会如何读取某个值。

## 两个边界

- `crates/config` 读取 config.yaml，它是 Python 形态的：`os.environ/` 引用、被 Helm 或环境转成文本的标量、原始 kwargs 映射。它还负责 Python 加载该配置时所用的环境分层和 `get_secret` 回退。它没有 Python 运行时，因此用 `litellm-python-compat` 复现 Python 的值语义。
- `crates/python-bridge` 接收真实的 Python 对象，例如 `RedisCache.redis_kwargs`。它通过 PyO3 以真实协议读取它们（`is_truthy()`、`str()`、`extract`），因此绝不模仿 Python。
- 两者产出相同的带类型输入，定义在消费方已经依赖的数据 crate 中（Redis 对应 `redis-types`），因此下游 crate 无法分辨自己运行在哪个宿主之下。

## Python 值语义

按 Python 自身的方式读取值。这只存在于两个边界处：

- 真值判断以及 `x or fallback`、`str(x)`、`int(text)` 和 `float(text)`
- 每个接口自己的真假文本：`_str_to_bool`、pydantic 的宽松 bool、`get_secret` 的 `true` 和 `false`
- `os.environ/` 引用以及 `REDIS_<KWARG>` 风格的环境分层

边界知道某个值来自哪个接口。`general_settings.coordination_redis` 是 pydantic 模型，而 `cache_params` 经过 `_str_to_bool`，因此边界会精确应用该接口的规则，而不是拒绝两个接口规定不同的文本。

每个带类型的字段都保留其值的来源（键、`REDIS_<KWARG>` 或回退名称），因此下游的错误或警告仍能指出它。

## 留在下游的内容

代替 Python 库的 crate 要保留该库的语义，因为那是它的兼容性契约，而不是值强制转换。`redis-resolve` 代替 redis-py，因此它保留：

- 哪个目标胜出，以及 redis-py 施加的默认值
- `parse_url` 如何读取 url，包括 `?db=` 上的 `int()` 和 redis-py 对 TLS 查询参数的 `to_bool`
- redis-py 接受哪些 kwargs，以及 Rust 客户端对每个 kwargs 是读取、警告还是拒绝

它的输入是带类型的。它应用的规则读取的是带类型的字段，绝不是需要先强制转换的 `serde_json::Value`。它只是原样传回 Python 的值（如 `passthrough`）可以保持无类型。

## litellm-python-compat

规则是关于配置和 kwargs 在哪里被强制转换，而不是关于谁可以依赖这个 crate：

- 它的数据格式（`pickle`、`json.dumps`、`repr`）在任何 Rust 读写 Python 也读写的状态的地方都可以使用，例如共享 Redis 中的缓存值
- 它的强制转换（`truthy`、`number`）属于两个边界，以及当某个代替 Python 库的库自身调用它们时属于该 crate

## 现有代码

仍有一些代码在边界之后强制转换 Python 形态的值，例如 `gateway/src/redis/layers.rs` 中的 `REDIS_*` 合并，以及 `redis-resolve/src/options.rs` 中的标志和数值读取器。不要增加更多此类代码。修改其中一处时，应把强制转换移到其边界，而不是就地扩展它。

## 测试

在与其所镜像的 Python 函数相邻的位置，用命名用例固定边界的强制转换行为，既写 Rust 测试，也写对应的 Python 测试，例如 `redis-resolve/tests/interpret.rs` 和 `tests/unit/test_redis.py` 中的 Redis 契约用例。下游 crate 的测试直接构建其带类型输入，绝不喂给它原始文本去强制转换。
