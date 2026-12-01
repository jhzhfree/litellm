# Lens 网关边界

- Lens 在 `BerriAI/lens` 中负责 trace 规范化、schema、存储、图组装和查询
- 本包负责 HTTP 客户端、网关响应校验以及网关支出的异步导出。trace 读取器保持仅远程访问
- 网关端点保留经过认证的用户/团队范围、trace 引用、分页和公共错误类别
- `generated/` 由 `scripts/generate_trace_types.py` 使用 `scripts/lens_assets/source.json` 中固定的 Lens schema 生成。在重新生成之前，先更新规范的 Lens Rust 契约并导入其 schema 输出。切勿手动编辑生成的 Python 文件
- 保持固定的 schema 和 fixture 校验和最新。CI 会在本仓库没有 Rust trace 实现的情况下校验资产和重新生成的 Python
- 独立的网关 ClickHouse 支出日志位于 `litellm/integrations/clickhouse`，使用 `litellm/rust_bridge/clickhouse.py` 和原生支出写入器
- OTLP 上传路由仅返回设置指引。保持其 JSON/protobuf 错误编码，不要恢复数据摄取或原生 trace 回退
