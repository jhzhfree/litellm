# litellm_budget Data Source

按 ID 检索现有 AI-SecurityGw 预算的信息

## Example Usage

```hcl
data "litellm_budget" "engineering" {
  budget_id = "engineering-monthly"
}

output "engineering_max_budget" {
  value = data.litellm_budget.engineering.max_budget
}
```

## Argument Reference

- `budget_id`（Required）- 要检索的预算 ID

## Attribute Reference

- `id` - 预算 ID
- `max_budget` - 以美元计的硬性预算上限
- `soft_budget` - 触发告警的以美元计的软性预算上限
- `max_parallel_requests` - 该预算允许的最大并发请求数
- `tpm_limit` - 该预算允许的每分钟最大词元数
- `rpm_limit` - 该预算允许的每分钟最大请求数
- `budget_duration` - 预算重置周期
- `model_max_budget` - 按模型预算配置的 JSON 字符串
- `budget_reset_at` - 预算重置的日期时间
