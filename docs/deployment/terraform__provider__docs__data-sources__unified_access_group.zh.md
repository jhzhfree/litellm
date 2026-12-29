---
page_title: "litellm_unified_access_group Data Source - terraform-provider-litellm"
subcategory: ""
description: |-
  Retrieves information about an existing AI-SecurityGw unified access group.
---

# litellm_unified_access_group（数据源）

按 ID 检索已有 AI-SecurityGw 统一访问组的信息。

## 使用示例

```terraform
data "litellm_unified_access_group" "engineering" {
  access_group_id = "b6e5f9d0-..."
}

output "engineering_models" {
  value = data.litellm_unified_access_group.engineering.access_model_names
}
```

## 参数说明

* `access_group_id` -（必填）要查找的统一访问组的 ID。

## 属性说明

* `id` - 统一访问组的 ID。

* `access_group_name` - 统一访问组的显示名称。

* `description` - 统一访问组的描述。

* `access_model_names` - 该访问组授予访问权限的模型名称。

* `access_mcp_server_ids` - 该访问组授予访问权限的 MCP 服务器 ID。

* `access_agent_ids` - 该访问组授予访问权限的 Agent ID。

* `assigned_team_ids` - 该访问组被分配到的团队 ID。

* `assigned_key_ids` - 该访问组被分配到的密钥 ID。

* `created_at` - 访问组创建的时间戳。

* `created_by` - 创建该访问组的用户。

* `updated_at` - 访问组最后更新的时间戳。

* `updated_by` - 最后更新该访问组的用户。
