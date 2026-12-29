---
page_title: "litellm_unified_access_groups Data Source - terraform-provider-litellm"
subcategory: ""
description: |-
  Retrieves all AI-SecurityGw unified access groups.
---

# litellm_unified_access_groups（数据源）

检索网关上配置的所有 AI-SecurityGw 统一访问组。

## 用法示例

```terraform
data "litellm_unified_access_groups" "all" {}

output "unified_access_group_ids" {
  value = data.litellm_unified_access_groups.all.ids
}
```

## 参数参考

此数据源不接受任何参数。

## 属性参考

* `access_groups` - 统一访问组列表。每个条目导出的属性与 `litellm_unified_access_group` 数据源相同：`access_group_id`、`access_group_name`、`description`、`access_model_names`、`access_mcp_server_ids`、`access_agent_ids`、`assigned_team_ids`、`assigned_key_ids`、`created_at`、`created_by`、`updated_at` 和 `updated_by`。

* `ids` - 所有统一访问组 ID 的列表。
