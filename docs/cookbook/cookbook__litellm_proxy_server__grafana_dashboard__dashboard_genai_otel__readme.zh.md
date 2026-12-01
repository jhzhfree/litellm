# LiteLLM GenAI 仪表板（OpenTelemetry 指标）

本仪表板面向 OpenTelemetry v2 集成发出的 `gen_ai.*` 指标，与本文件夹中其他仪表板绘制的 `litellm_*` Prometheus 指标不同。

从 **Dashboards > New > Import** 导入 `grafana_dashboard.json`，并选择你的 Prometheus 数据源。面板包括：请求数、支出、词元数、p95 时长、按模型划分的请求速率、按模型划分的每小时支出速率、按输入和输出划分的每分钟词元数、按模型划分的 p95 时长、p95 首词元时间，以及 p95 提供商生成时间。模板变量包括数据源、服务和模型。

## 前置条件

指标默认关闭。在代理环境中：

```shell
LITELLM_OTEL_V2=true
LITELLM_OTEL_INTEGRATION_ENABLE_METRICS=true
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="<your OTLP endpoint>"
```

你还需要指标属性过滤器，否则面板会绘制出一条位于零处的平线。LiteLLM 的默认属性集包含按请求划分的字段，因此几乎每个请求都会落入自己的时间序列且只有一个样本，`rate()` 无从计算：

```yaml title="config.yaml"
callback_settings:
  otel:
    attributes:
      include_list:
        - gen_ai.operation.name
        - gen_ai.system
        - gen_ai.request.model
        - gen_ai.framework
```

完整设置请参阅 [Grafana Cloud](https://docs.litellm.ai/docs/observability/grafana_cloud)，指标参考请参阅 [OpenTelemetry v2](https://docs.litellm.ai/docs/observability/opentelemetry_v2#metrics)。

## 关于 Grafana 的 AI 可观测性集成

Grafana Cloud 附带了预构建的 GenAI 仪表板，查询的是相同的这些指标名称，因此看起来可以开箱即用地替代本仪表板。但事实并非如此：其二十二个面板中有二十个按 `telemetry_sdk_name="openlit"` 过滤，而 LiteLLM 不带这个标签，也无法配置为添加该标签，所以那些面板始终为空。
