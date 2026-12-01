# 表面层

Python 的 `Router` API，保留在 router-core 的状态之上，使 Python 调用方看到当前行为。router-core 持有状态和规则；这些模块是视图和适配器。

- `registry`、`model_list`、`indexes`、`members`：部署列表、索引和查找；写入会变成变更集
- `legacy_members`：入口点之外的旧公共成员
- `model_info`：模型和组信息，负责应答 `model_info` 步骤的查找
- `replay`：在价格数据重新加载后重新注册定价
- `settings`：`update_settings` 规则和配置视图
- `health`、`health_routing`、`retries`：结果回调、健康检查路由和重试应答
- `fallbacks`：回退配置校验
- `alerting`：Slack 告警

Rust 宿主完全不需要这些。
