# litellm_users 数据源

检索一页 AI-SecurityGw 用户，可使用可选的服务器端过滤器

## 使用示例

```hcl
data "litellm_users" "internal" {
  role      = "internal_user"
  page      = 1
  page_size = 100
}

output "internal_user_ids" {
  value = data.litellm_users.internal.ids
}
```

## 参数说明

- `role`（可选）- 按角色筛选用户
- `user_ids`（可选）- 以逗号分隔的用户 ID 列表，用于筛选
- `user_email`（可选）- 按电子邮件的部分匹配筛选用户
- `team`（可选）- 按团队 ID 筛选用户
- `page`（可选，默认 `1`）- 要获取的页码
- `page_size`（可选，默认 `25`）- 每页的用户数，最大为 100
- `sort_by`（可选）- 排序依据的列，例如 `user_id`、`user_email`、`created_at`
- `sort_order`（可选）- 排序顺序，`asc` 或 `desc`

## 属性说明

- `users` - 所请求页面返回的用户。每个条目包含：
  - `user_id` - 用户 ID
  - `user_email` - 用户的电子邮件地址
  - `user_alias` - 用户的描述性名称
  - `user_role` - 用户在代理上的角色
  - `teams` - 用户所属团队的 ID 列表
  - `models` - 允许用户调用的模型
  - `max_budget` - 以美元为单位的最大预算
  - `spend` - 以美元为单位的当前支出
  - `tpm_limit` - 每分钟词元数（tokens per minute）限制
  - `rpm_limit` - 每分钟请求数（requests per minute）限制
  - `key_count` - 用户拥有的 API 密钥数量
  - `created_at` - 用户创建的时间戳
- `ids` - 所请求页面返回的用户的 ID
- `total` - 符合筛选条件的用户总数
- `total_pages` - 可用的总页数
