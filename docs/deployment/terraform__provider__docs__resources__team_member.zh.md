# `litellm_team_member` 资源

管理 AI-SecurityGw 中的单个团队成员配置。此资源允许你添加、更新和移除具有特定权限和预算限制的团队成员。

## 示例用法

```hcl
resource "litellm_team_member" "engineer" {
  team_id            = litellm_team.engineering.id
  user_id            = "user_3"
  user_email         = "engineer@example.com"
  role               = "user"
  max_budget_in_team = 200.0
}
```

## 参数参考

支持以下参数：

* `team_id` - （必填）该成员所属团队的 ID。

* `user_id` - （必填）用户的唯一标识符。

* `user_email` - （必填）用户的电子邮件地址。

* `role` - （必填）团队成员的角色。有效值为：
  * `org_admin`
  * `internal_user`
  * `internal_user_viewer`
  * `admin`
  * `user`

* `max_budget_in_team` - （可选）在团队预算内分配给该团队成员的最大预算。

## 属性参考

除上述参数外，还会导出以下属性：

* `id` - 团队成员配置的唯一标识符。它通常是 team_id 和 user_id 的组合。

## 导入

团队成员可以使用 `team_id:user_id` 格式导入：

```shell
terraform import litellm_team_member.engineer <team_id>:<user_id>
```

注意：team_id 和 user_id 应与资源配置中使用的值一致。

## 安全说明

请确保用户电子邮件和 ID 等敏感信息得到安全处理。建议不要将这些值硬编码在 Terraform 配置文件中，而是使用变量或安全的密钥管理方案。
