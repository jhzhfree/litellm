# litellm_user Data Source

按 ID 检索现有 AI-SecurityGw 用户的信息

## Example Usage

```hcl
data "litellm_user" "alice" {
  user_id = "alice-user-id"
}

output "alice_email" {
  value = data.litellm_user.alice.user_email
}
```

## Argument Reference

- `user_id`（必需）- 要检索的用户 ID

## Attribute Reference

- `id` - 用户 ID
- `user_email` - 用户的电子邮件地址
- `user_alias` - 用户的描述性名称
- `user_role` - 用户在代理上的角色
- `teams` - 用户所属团队的 ID 列表
- `models` - 允许该用户调用的模型
- `max_budget` - 用户的最大预算（美元）
- `spend` - 用户当前支出（美元）
- `budget_duration` - 用户的预算重置周期
- `tpm_limit` - 每分钟词元数限制
- `rpm_limit` - 每分钟请求数限制
- `max_parallel_requests` - 最大并行请求数
- `metadata` - 用户的元数据映射
- `model_max_budget` - 每模型预算配置的 JSON 字符串
