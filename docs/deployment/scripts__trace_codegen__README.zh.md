从仓库根目录运行 `uv run scripts/generate_trace_types.py` 以重新生成 Python HTTP 契约。使用 `--check` 运行可验证冻结的 Lens 模式，并将生成的 Python 与已提交的文件进行比较

Rust 契约由 Lens 拥有。`scripts/lens_assets/source.json` 固定了 Lens 仓库版本以及每个模式和开发 fixture 的 SHA-256。网关离线使用这些数据文件；它不编译或维护第二套 Rust 追踪实现

要更新 pin，请检出目标 Lens 提交，并使用 `schema` 特性和锁定的依赖，运行其 `export-traces-schema` 二进制文件的 default、`--requests` 和 `--responses` 模式，以及 `export-traces-clickhouse-schema`。将所消费的根导入对应的 `scripts/lens_assets/schemas` 组，并从同一提交复制 fixture。同时更新源版本和哈希，然后重新生成并运行网关追踪契约测试

生成器通过其内联依赖元数据固定 datamodel-code-generator。它和模式导出器都不是运行时依赖。模板保留冻结模型、元组转换和有界标量。请求模型保留每个规范模式的额外字段策略，包括忽略未知的 GET 参数和禁止额外的 SQL 请求体字段

生成的契约位于 `litellm/tracing/generated`。`requests.py` 提供网关端点参数模型，`responses.py` 提供 SQL 响应，`queries.py` 验证远程 SQL 信封。公共请求行为的变更需要单独的兼容性审查
