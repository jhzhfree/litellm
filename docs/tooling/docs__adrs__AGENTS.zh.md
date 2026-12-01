# Python SDK 和网关的架构决策记录

本文件夹记录有关 Python SDK 和网关的决策，其方式如同 [`litellm-rust/docs/adrs/`](../../litellm-rust/docs/adrs/AGENTS.md) 为 Rust core 所做的记录，且该文件的流程原样适用于此：每个难以逆转或新贡献者理应会质疑的决策，写一份简短的 `adr_NNN_short_title.md`，包含 Context、Decision、Alternatives Considered 和 Consequences；一旦被接受，就由新的 ADR 取代，而不是编辑旧 ADR。每个文件夹独立编号自己的 ADR，因此在另一个文件夹中引用某份 ADR 时要写出其路径

在构建一种新的方式来在端点、提供商转换以及成本追踪或日志之间传递数据之前，请先阅读此处的 ADR。做出这类决策的 PR 需在同一 PR 中添加其 ADR
