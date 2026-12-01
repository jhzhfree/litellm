# 资源：litellm_team_member_add

通过单个资源向团队添加多个成员。该资源通过为每个操作使用相应的 API 端点，高效管理团队成员：

- **添加新成员**：使用 `/team/member_add` 端点
- **更新现有成员**：使用 `/team/member_update` 端点（保留成员身份）
- **移除成员**：使用 `/team/member_delete` 端点

当您修改现有团队成员的属性（如角色）时，该资源会就地更新该成员，而不是先删除再重新添加。

## 用法示例

### 基本用法

```hcl
resource "litellm_team_member_add" "example" {
  team_id = "team-123"

  member {
    user_id = "user-456"
    role    = "admin"
  }

  member {
    user_email = "user@example.com"
    role       = "user"
  }

  max_budget_in_team = 100.0
  budget_duration    = "30d"
  tpm_limit          = 100000
  rpm_limit          = 100
  allowed_models     = ["gpt-4"]
}
```

### 包含成员的完整团队设置

```hcl
# First create a team
resource "litellm_team" "development" {
  team_alias = "development-team"
  max_budget = 500.0
  models     = ["gpt-4", "gpt-3.5-turbo"]

  team_member_permissions = [
    "create_key",
    "view_spend"
  ]
}

# Add members to the team
resource "litellm_team_member_add" "dev_team_members" {
  team_id = litellm_team.development.id

  # Team lead with admin role
  member {
    user_email = "team-lead@company.com"
    role       = "admin"
  }

  # Regular developers
  member {
    user_email = "developer1@company.com"
    role       = "user"
  }

  member {
    user_email = "developer2@company.com"
    role       = "user"
  }

  member {
    user_id = "existing-user-123"
    role    = "user"
  }

  # Budget per member
  max_budget_in_team = 100.0
}
```

### 使用 Locals 动态生成成员

```hcl
locals {
  team_members = [
    {
      user_id  = "user-123"
      role     = "admin"
    },
    {
      user_email = "developer1@company.com"
      role      = "user"
    },
    {
      user_email = "developer2@company.com"
      role      = "user"
    }
  ]
}

resource "litellm_team_member_add" "dynamic_example" {
  team_id = "team-456"

  dynamic "member" {
    for_each = local.team_members
    content {
      user_id    = lookup(member.value, "user_id", null)
      user_email = lookup(member.value, "user_email", null)
      role       = member.value.role
    }
  }

  max_budget_in_team = 200.0
}
```

### 预算更新示例

```hcl
# This example demonstrates how budget updates work correctly
resource "litellm_team_member_add" "budget_example" {
  team_id = litellm_team.example.id

  # Initial budget of $100 per member
  max_budget_in_team = 100.0

  member {
    user_email = "user1@example.com"
    role       = "admin"
  }

  member {
    user_email = "user2@example.com"
    role       = "user"
  }

  member {
    user_id = "user123"
    role    = "user"
  }
}

# To update the budget:
# 1. Change max_budget_in_team from 100.0 to 120.0
# 2. Run terraform plan - it will show the budget change
# 3. Run terraform apply - all existing members will be updated with the new budget
```

## 参数参考

* `team_id`——（必需）要添加成员的团队 ID。
* `member`——（必需）定义团队成员的一个或多个 member 块。每个块支持：
  * `user_id`——（可选）要添加到团队的用户 ID。
  * `user_email`——（可选）要添加到团队的用户的电子邮件。
  * `role`——（必需）用户在团队中的角色。必须是 "admin" 或 "user" 之一。
* `max_budget_in_team`——（可选）分配给团队成员的最大预算。
* `budget_duration`——（可选）每个成员预算重置的周期，例如 "1h"、"24h"、"7d"、"30d"。如果未设置，预算永不重置。
* `tpm_limit`——（可选）应用于每个团队成员的每分钟词元数限制。在成员添加后通过 `/team/member_update` 发送，因为 `/team/member_add` 不接受该参数。
* `rpm_limit`——（可选）应用于每个团队成员的每分钟请求数限制。在成员添加后通过 `/team/member_update` 发送，因为 `/team/member_add` 不接受该参数。
* `allowed_models`——（可选）每个团队成员可以访问的模型列表。如果未设置，成员将继承团队的 `default_team_member_models` 或团队的所有模型。

从配置中移除 `budget_duration`、`tpm_limit`、`rpm_limit` 或 `allowed_models`，会通过 `/team/member_update` 清除每个成员上的该设置。

## 导入

团队成员可以使用团队 ID 和用户 ID 组成的复合 ID 进行导入：

```shell
terraform import litellm_team_member_add.example team-123:user-456
