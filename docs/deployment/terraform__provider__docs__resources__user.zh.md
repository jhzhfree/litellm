# `litellm_user` 资源

管理 AI-SecurityGw 代理上的内部用户。内部用户可以登录 Admin UI、拥有 API 密钥并属于团队

## 示例用法

```hcl
resource "litellm_user" "alice" {
  user_email      = "alice@example.com"
  user_alias      = "Alice"
  user_role       = "internal_user"
  max_budget      = 100.0
  budget_duration = "30d"
  tpm_limit       = 100000
  rpm_limit       = 1000
  teams           = [litellm_team.engineering.id]
  models          = ["gpt-4o", "claude-sonnet-4-5"]

  metadata = {
    department = "engineering"
  }

  model_max_budget = jsonencode({
    "gpt-4o" = {
      max_budget = 25.0
    }
  })
}
```

## 参数参考

- `user_id`（可选，强制替换资源）- 用户的唯一 ID。未提供时由服务器生成
- `user_email`（可选）- 用户的电子邮件地址
- `user_alias`（可选）- 用户的描述性名称
- `user_role`（可选）- 用户的角色。可选值之一 `proxy_admin`、`proxy_admin_viewer`、`internal_user`、`internal_user_viewer`
- `teams`（可选）- 用户所属团队 ID 的列表
- `models`（可选）- 允许用户调用的模型
- `max_budget`（可选）- 用户的最大预算，以美元计
- `budget_duration`（可选）- 预算重置周期，例如 `30s`、`30m`、`30d`
- `tpm_limit`（可选）- 每分钟词元数限制
- `rpm_limit`（可选）- 每分钟请求数限制
- `max_parallel_requests`（可选）- 最大并行请求数
- `metadata`（可选）- 用户的元数据 map
- `auto_create_key`（可选，默认 `true`，强制替换资源）- 创建时是否自动创建 API 密钥
- `send_invite_email`（可选，默认 `false`，强制替换资源）- 创建时是否发送邀请邮件
- `key_alias`（可选）- 自动创建的 API 密钥的别名
- `aliases`（可选）- 用户的模型别名 map
- `config`（可选）- 用户的配置值 map
- `permissions`（可选）- 用户的权限值 map
- `model_max_budget`（可选）- 按模型预算配置的 JSON 字符串，例如 `jsonencode({"gpt-4o" = {max_budget = 10.0}})`
- `guardrails`（可选）- 应用于用户请求的护栏列表
- `blocked`（可选，默认 `false`）- 是否屏蔽随用户自动创建的密钥。仅在创建时发送，之后更改无效。代理没有用户级屏蔽；请使用 `litellm_key_block` 屏蔽密钥

## 属性参考

- `id` - 用户 ID
- `key`（敏感）- 为用户自动创建的 API 密钥，当 `auto_create_key` 为 `true` 时填充

## 导入

可以使用用户 ID 导入用户：

```shell
terraform import litellm_user.alice <user-id>
```
