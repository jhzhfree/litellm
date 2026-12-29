# litellm_budgets 数据源

检索 AI-SecurityGw 代理上配置的所有预算。

## 使用示例

```hcl
data "litellm_budgets" "all" {}

output "budget_ids" {
  value = data.litellm_budgets.all.ids
}
```

## 参数说明

该数据源不接受任何参数。

## 属性说明

- `budgets` - 代理上配置的所有预算。每个条目包含：
  - `budget_id` - 预算 ID
  - `max_budget` - 以美元计的硬预算上限
  - `soft_budget` - 触发告警的软预算上限（美元）
  - `max_parallel_requests` - 此预算允许的最大并发请求数
  - `tpm_limit` - 此预算允许的最大每分钟词元数
  - `rpm_limit` - 此预算允许的最大每分钟请求数
  - `budget_duration` - 预算重置周期
  - `model_max_budget` - 按模型配置的预算 JSON 字符串
  - `budget_reset_at` - 预算重置的日期时间
- `ids` - 代理上配置的所有预算的 ID
