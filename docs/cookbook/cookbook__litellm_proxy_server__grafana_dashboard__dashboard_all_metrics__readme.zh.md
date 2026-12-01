# LiteLLM All Prometheus Metrics 仪表盘

网关能在 `/metrics` 上暴露的每一个 `litellm_*` 指标族（98 个面板中的 143 个族），按行分组：网关流量、延迟、支出与词元、缓存、LLM API 部署、密钥和团队限流、预算、护栏、MCP、托管文件和批处理、用户与团队、Redis 熔断器、支出日志清理作业、`prometheus_system` 服务回调指标（逐服务延迟、请求和失败率、支出更新队列大小）、项目模型限流，以及向 Lens 的 agent 追踪导出。面板标题就是指标名称，因此你可以对 JSON 进行 grep 来查找关心的指标

从 **Dashboards > New > Import** 导入 `grafana_dashboard.json`，并在提示时选择你的 Prometheus 数据源（`DS_PROMETHEUS` 变量）。计数器以 `$__rate_interval` 上的 `rate()` 绘图，直方图以 p50 / p95 / p99 绘图，仪表盘以最有用的标签分组的原始值绘图。每条查询都按网关发出的名称精确命名指标（计数器带有 Prometheus 客户端添加的 `_total` 后缀），如果某个指标被重命名而未更新此仪表盘，`tests/unit/integrations/test_prometheus_metric_name_consistency.py` 会失败

前十一行和项目模型限流行只需要 `callbacks: ["prometheus"]`。其他行和 `litellm_admission_*` 面板由其他子系统发出，在这些子系统开启之前保持为空：服务回调行需要在 `litellm_settings` 中配置 `service_callback: ["prometheus_system"]`，熔断器行需要 Redis 缓存，清理行需要支出日志保留，agent 追踪导出行需要 `LITELLM_LENS_URL`，而准入控制需要启用其中间件。在基础行中，许多面板只有在相应功能被使用时才会填充：预算需要设置了 `max_budget` 的密钥、团队、用户或组织，缓存面板需要开启缓存，护栏和 MCP 面板需要配置这些功能，部署健康需要路由器有多个部署或有失败可记录，而 `litellm_in_flight_requests` 需要在抓取时有流量。对于你不使用的功能，面板为空是预期行为

## 前置条件

网关上的 Prometheus 指标：https://docs.litellm.ai/docs/proxy/prometheus
