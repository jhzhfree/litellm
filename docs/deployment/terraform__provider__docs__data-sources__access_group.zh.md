---
page_title: "litellm_access_group Data Source - terraform-provider-litellm"
subcategory: ""
description: |-
  Retrieves information about an existing AI-SecurityGw model access group.
---

# litellm_access_group (Data Source)

按名称检索现有 AI-SecurityGw 模型访问组的信息。

## 示例用法

```terraform
data "litellm_access_group" "production" {
  access_group = "production-models"
}

output "production_models" {
  value = data.litellm_access_group.production.model_names
}
```

## 参数参考

* `access_group` - （必填）要查找的访问组名称。

## 属性参考

* `id` - 访问组名称。

* `model_names` - 访问组中的模型名称列表。

* `deployment_count` - 标记为该访问组的部署数量。
