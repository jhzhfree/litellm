# litellm_budget 资源

管理 AI-SecurityGw 代理上的预算对象。预算可附加到密钥、团队、组织和最终用户，以强制实施支出上限。

## 使用示例

```hcl
resource "litellm_budget" "engineering" {
  budget_id             = "engineering-monthly"
  max_budget            = 500.0
  soft_budget           = 400.0
  budget_duration       = "30d"
  tpm_limit             = 500000
  rpm_limit             = 5000
  max_parallel_requests = 100

  model_max_budget = jsonencode({
    "gpt-4o" = {
      max_budget      = 100.0
      budget_duration = "1d"
    }
  })
}
```

## 参数说明

- `budget_id`（可选，强制新建资源）—— 预算的唯一 ID。未提供时由服务器生成
- `max_budget`（可选）—— 超过此美元金额预算时请求失败
- `soft_budget`（可选）—— 超过此金额时请求不会失败，但会触发告警
- `max_parallel_requests`（可选）—— 此预算允许的最大并发请求数
- `tpm_limit`（可选）—— 此预算允许的最大每分钟词元数
- `rpm_limit`（可选）—— 此预算允许的最大每分钟请求数
- `budget_duration`（可选）—— 预算重置周期，例如 `1hr`、`1d`、`28d`
- `model_max_budget`（可选）—— 按模型配置的预算 JSON 字符串，例如 `jsonencode({"gpt-4o" = {max_budget = 10.0}})`

## 属性说明

- `id` —— 预算 ID
- `budget_reset_at` —— 预算重置的日期时间

## 导入

预算可以使用预算 ID 导入：

```shell
terraform import litellm_budget.engineering <budget-id>
```
