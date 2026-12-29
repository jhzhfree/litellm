---
page_title: "litellm_unified_access_group Resource - terraform-provider-litellm"
subcategory: ""
description: |-
  Manages an AI-SecurityGw unified access group.
---

# litellm_unified_access_group（资源）

管理 AI-SecurityGw 统一访问组。统一访问组将模型、MCP 服务器和智能体的访问权限打包授予，并可分配给团队和密钥。

## 示例用法

```terraform
resource "litellm_unified_access_group" "engineering" {
  access_group_name = "engineering-access"
  description       = "Models and tools for the engineering org"

  access_model_names    = ["gpt-4", "claude-3-sonnet"]
  access_mcp_server_ids = [litellm_mcp_server.github.id]

  assigned_team_ids = [litellm_team.engineering.id]
}
```

## 参数参考

* `access_group_name` -（必需）统一访问组的显示名称。

* `description` -（可选）统一访问组的描述。

* `access_model_names` -（可选）该访问组授予访问权限的模型名称。

* `access_mcp_server_ids` -（可选）该访问组授予访问权限的 MCP 服务器 ID。

* `access_agent_ids` -（可选）该访问组授予访问权限的智能体 ID。

* `assigned_team_ids` -（可选）该访问组所分配到的团队 ID。

* `assigned_key_ids` -（可选）该访问组所分配到的密钥 ID（词元哈希）。

## 属性参考

除上述参数外，还导出以下属性：

* `id` - 统一访问组的唯一标识符。

* `access_group_id` - 与 `id` 相同。

* `created_at` - 访问组创建时的时间戳。

* `created_by` - 创建访问组的 user。

* `updated_at` - 访问组最后更新时的时间戳。

* `updated_by` - 最后更新访问组的 user。

## 导入

统一访问组可以使用访问组 ID 导入：

```shell
terraform import litellm_unified_access_group.engineering <access-group-id>
```
