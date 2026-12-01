# 包含 LiteLLM 维护的 grafana dashboard

本文件夹包含用于创建 Grafana Dashboard 的 `json` 文件

## [LiteLLM GenAI Dashboard（OpenTelemetry）](../../cookbook/litellm_proxy_server/grafana_dashboard/dashboard_genai_otel)

按模型绘制 OpenTelemetry v2 集成中的 `gen_ai.*` 指标：支出、词元、请求速率和延迟百分位。与下面的 dashboard 分开，后者绘制的是 `litellm_*` Prometheus 指标。

## [LiteLLM All Prometheus Metrics 仪表盘](../../cookbook/litellm_proxy_server/grafana_dashboard/dashboard_all_metrics)

proxy 能够发出的每一个 `litellm_*` Prometheus 指标族（134 个族，95 个面板），按主题分组：流量、延迟、支出与词元、缓存、部署、限流、预算、护栏、MCP、托管文件和批处理、用户与团队，外加 Redis 熔断器、支出日志清理和 `prometheus_system` 服务指标。如果你想把所有内容放在一个屏幕上，请从这里开始；有关导入步骤以及哪些面板需要先启用特性才会显示数据，请参阅其 [readme](../../cookbook/litellm_proxy_server/grafana_dashboard/dashboard_all_metrics/readme.md)

## [LiteLLM v2 仪表盘](../../cookbook/litellm_proxy_server/grafana_dashboard/dashboard_v2)

简洁视图，展示 proxy 请求速率、失败、延迟，以及每个模型组剩余的 request / token 仪表盘

<img width="1316" alt="grafana_1" src="https://github.com/user-attachments/assets/d0df802d-0cb9-4906-a679-941c547789ab">
<img width="1289" alt="grafana_2" src="https://github.com/user-attachments/assets/b11f755f-e113-42ab-b21d-83f91f451a28">
<img width="1323" alt="grafana_3" src="https://github.com/user-attachments/assets/cb29ffdb-477d-4be1-a5cd-c3f7f2cb21c5">



### 前置条件
- 设置 LiteLLM Proxy Prometheus 指标 https://docs.litellm.ai/docs/proxy/prometheus
