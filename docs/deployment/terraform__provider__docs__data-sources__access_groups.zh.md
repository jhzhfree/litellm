---
page_title: "litellm_access_groups Data Source - terraform-provider-litellm"
subcategory: ""
description: |-
  Retrieves all AI-SecurityGw model access groups.
---

# litellm_access_groups（数据源）

检索代理上配置的所有 AI-SecurityGw 模型访问组。

## 示例用法

```terraform
data "litellm_access_groups" "all" {}

output "access_group_names" {
  value = data.litellm_access_groups.all.ids
}
```

## 参数参考

此数据源不接受任何参数。

## 属性参考

* `access_groups` - 访问组列表。每个条目导出：
  * `access_group` - 访问组名称。
  * `model_names` - 访问组中的模型名称列表。
  * `deployment_count` - 标记为该访问组的部署数量。

* `ids` - 所有访问组名称的列表。
