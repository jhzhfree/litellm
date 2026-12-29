# 规则

## 范围

- 本 crate 只负责共享的 API 数据契约及其序列化，除此之外别无其他
- 当消费方必须就某个请求、响应、事件或值达成一致，而不依赖调用如何执行时，该类型属于这里
- 仅仅是公开、可序列化或被多个 crate 使用，本身并不足以放进这里

## 布局

- `formats/<format>/` 存放与提供商无关的 API 格式，`providers/<provider>/` 存放某个提供商的共享部分
- 每个格式和提供商都是一个文件夹，带有 `mod.rs` 入口和各自的 `AGENTS.md`。文件夹旁边不允许独立的 `<name>.rs`
- `mod.rs` 只声明模块并全局再导出它们（`pub use request::*`）。常量放在 `constants.rs`，类型放在以所描述内容命名的文件中（`request.rs`、`response.rs`、`streaming.rs`）
- 只有当子模块的名称会与父模块冲突时，才保持命名空间（`pub mod streaming`）
- 与格式无关的辅助代码（`headers`、`recognized`、`serde_compat`、`json_schema`）留在 crate 根目录
- AGENTS.md 文件遵循 `../llms/AGENTS.md` 中的约定。嵌套文件：每个格式对应 `src/formats/<format>/`，每个提供商对应 `src/providers/<provider>/`

## 格式

- 类型按格式命名，绝不按发起者命名（`formats::messages::MessagesRequest`，而不是 `AnthropicMessagesRequest`）
- 格式定义的字段即使各提供商支持情况不同，也保留在格式类型中
- 保持唯一的定义和导入路径。随类型一起迁移消费方，而不是添加再导出
- AI-SecurityGw 的规范化契约也在这里。`ChatCompletionsResponse` 是交给宿主的响应，因此不要把它换成更完整的上游 schema

## 提供商

- 拥有多种端点格式的提供商，应将被其多个格式共用的端点路径、默认请求头和线上类型放在 `providers/<provider>/` 中
- 只有一个适配器解码的投影类型（`InvokeChunkPayload`、计数词元和批处理适配器结构体、`ReplayedWebSearchResult`）留在 `llms/src/<provider>/<format>/`
- 某个格式的带类型提供商扩展（MiniMax 媒体块）一旦有消费方需要构造或解释它，就属于这里
- 提供商类型可以使用格式类型。格式类型绝不依赖提供商类型

## 类型上的行为

- 允许：确定性的构造函数、访问器、序列化、schema 生成、形态校验和精确的值转换
- 不允许：钳制、预算选择、内容重写、结束原因映射、用量规范化或跨格式翻译。这些属于 `llms`，即使是纯函数也一样
- 提供商能力检查、默认值、认证和请求头选择属于 `llms`

## 其他内容放在哪里

- 调用信封和执行状态（`MessagesCall`、准备好的请求、活动流）属于 `inference-<format>`
- 适配器契约和转换状态（`MessagesTransformContext`、`StreamShape`）属于 `llms`
- SSE 和 AWS 分帧属于 `framer`。目录记录和定价属于 `model-catalog`
- 宿主钩子、Python 对象、凭据、客户端和路由决策都不是载荷类型

## 依赖

- 只允许数据、serde 和可选的 schema 库。不允许 workspace 中的执行 crate、异步运行时、传输客户端或 Python 绑定
- 不执行 I/O、环境变量查找、时钟访问或全局配置读取。默认值描述的是数据契约，而不是运行时策略

## 未知数据

- 将已知的判别符建模为枚举变体，并保留每个契约对未知变体、额外字段、缺失字段和显式 null 的既有处理方式
- 仅在宽松直通已经属于该契约的地方使用 `Recognized<T>`
- 为不透明字段添加类型既不能拒绝此前接受的输入，也不能接受此前拒绝的输入

## 测试

- 在这里覆盖序列化、格式错误输入的拒绝、未知值的保留和值语义
- 转换和请求头策略在其所属的 crate 中测试

# 参考

- https://json-schema.org/draft/2020-12/json-schema-core
