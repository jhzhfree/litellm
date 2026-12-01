# 通过 SDK 接口进行实现一致性（parity）测试

> 给定相同的 SDK 调用和一致的提供商行为，两种实现是否暴露出相同的 SDK 契约？

## 测试框架比较的内容

- 一个 fixture 包含一个 LiteLLM SDK 输入和一段录制的上游提供商响应
- 相同的 LiteLLM 输入由相互隔离的基线和候选实现分别进行转换
- 结果得到的提供商请求必须在方法、路径、请求头和请求体上一致，但排除运行时特有的 HTTP 元数据
- 录制好的提供商响应随后原样重放给两个 worker
- 测试框架比较通过 Python SDK 接口返回的值
- 非流式响应直接比较，包括其具体返回类型和公共模型字段
- 流式响应会被消费并逐块比较，包括包装类型、块类型与顺序、终止方式以及公共异常行为
- 失败的 SDK 调用按异常类、稳定消息、status、code、model、provider 和参数字段进行比较
- 排除 traceback 路径和行号，因为它们与运行时相关
- 针对特定路由的比较器和块规范化器处理各公共 SDK 契约中的差异

## 进程隔离

- SDK 对象和流式一致性测试在同一进程中顺序运行两种实现，以便测试保留返回的对象
- 每个测试都会保存并恢复原始的桥接状态
- 一个小型子进程冒烟测试验证基于环境的启动配置，并检测是否回退到 Python HTTP 实现

## 流式执行

传给 `run_in_process` 的调用回调必须在返回其 `StreamOutcome` 之前消费掉流。
在该回调中使用 `consume_sync_stream`，或者在传给 `run_in_process_async` 的回调中 await `consume_async_stream`。
只有在回调完成后才会收集提供商请求。流消费是显式进行的：
仅返回一个可迭代对象并不会选择流消费

消费者会保留包装类型、迭代能力、块类型与顺序，以及出错前的任何部分输出。错误会保留其产生或迭代阶段以及完整的公共 `SDKError` 字段，但移除 traceback 文本。`capture_sync_stream` 和 `capture_async_stream` 通过相同的辅助函数进行消费，然后将结果序列化以用于子进程报告。序列化失败会作为测试框架失败抛出，而不会变成 SDK 错误

响应模型和流块共享一个递归比较器。它比较具体的模型、容器和标量类型、公共字段和 extras 以及精确值，同时在每一层嵌套中忽略 Pydantic 私有属性。
某个 API 可以为其公共契约提供显式的块规范化器

共享测试通过一个本地 SSE 提供商，在同步和异步模式下演练录制、VCR 卡带存储、重放和类型化事件比较。它们覆盖碎片化事件、拆分的 UTF-8 字符、CRLF 分帧、合并事件，以及在正常完成的 HTTP 流中出现的应用错误。HTTP 字节边界和解码后的 SDK 事件边界分别检查

OCR 仍然是唯一已集成的 LiteLLM 路由。这些测试验证的是共享流式机制，而非另一条路由的 SDK 一致性。连接中断、提前取消和生命周期超时强制仍在覆盖范围之外

## Hypothesis 与基于属性的测试

- Hypothesis 是一个用于基于属性测试的 Python 库
- 基于示例的测试使用测试作者选定的输入
- 基于属性的测试定义针对有效输入的策略，以及每个生成的示例都必须成立的属性
- Hypothesis 从这些策略中生成组合，并且通常会将失败的样例缩减为更小的可复现用例
- 在本测试框架中，Hypothesis 仅在 fixture 生成期间使用，用于扩展 LiteLLM 输入语料库
- 每个 API 拥有自己的策略，用于变化其受支持的输入
- fixture 生成是确定性的，每个生成的输入都会连同其接收到的原始提供商响应一起被记录下来
- 一致性测试使用已提交的 fixture，不会调用提供商，也不会生成新的 Hypothesis 样例
- 提供商响应原样重放，因此一致性测试不会对提供商行为进行模糊测试或验证
- 由于 Hypothesis 并不直接运行一致性断言，一致性失败不会自动缩减

## 由 API 拥有的 fixture

共享包负责录制、重放、持久化、执行、比较以及与路由无关的多媒体构造器。
每个 API 包拥有自己的输入模型、显式策略、提供商目标、路由专用资源、fixture 目录和重新生成命令。有关其配置的契约和录制命令，请参阅 API 包文档

## VCR 卡带

fixture 使用 VCR 的 YAML `version: 1` 格式，带有有序的请求/响应 `interactions`。VCR 处理文本和二进制请求体序列化。每张卡带还包含 `recorded_at`、`ttl_seconds: 0`（已提交的 fixture 永不过期），以及保存 SDK 输入和请求来源的 `x-litellm` 元数据。流式响应携带 `x-litellm-chunk-lengths`，以便本地重放保留原始的字节边界

录制服务器在转发响应之前先捕获请求。保存的请求使用稳定的 `http://parity-provider.invalid` 源，并去除认证请求头和凭据查询参数。上游请求保留其凭据。提供商响应字节和非成功状态会被保留

标准 VCR 可以加载这些文件并重放其交互。一致性测试仍然使用本地 HTTP 服务器，因为 Rust 的 HTTP 调用不会经过 VCR 的 Python 补丁。测试框架仍然比较两种实现的请求彼此是否一致；保存的请求可供检查和 VCR 回放，而不是用于新的一致性断言

请通过 API 的录制命令刷新一致性卡带。通用的 VCR 写入器不会保留 SDK 元数据

旧版 JSON fixture 仍可读。已迁移的卡带将重构的请求标记为 `python_replay`；新录制的则标记为 `recorded`。元数据扩展遵循 [PR #39338](https://github.com/BerriAI/litellm/pull/39338) 中提出的文件系统卡带布局，但不依赖其尚未合并的持久化后端

## 参考资料

- [Hypothesis 文档](https://hypothesis.readthedocs.io/en/latest/)
- [Hypothesis 文档源码](https://github.com/HypothesisWorks/hypothesis/tree/master/hypothesis/docs)
