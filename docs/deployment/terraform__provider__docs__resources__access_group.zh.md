---
page_title: "litellm_access_group Resource - terraform-provider-litellm"
subcategory: ""
description: |-
  Manages an AI-SecurityGw model access group.
---

# litellm_access_group（资源）

管理一个 AI-SecurityGw 模型访问组。访问组将多个模型部署捆绑在一个名称下，以便可以一次性向密钥和团队授予对整个组的访问权限。

## 用法示例

```terraform
resource "litellm_access_group" "production" {
  access_group = "production-models"
  model_names  = ["gpt-4", "claude-3-sonnet"]
}

# Target specific deployments by model ID instead of model name
resource "litellm_access_group" "pinned" {
  access_group = "pinned-deployments"
  model_ids    = ["4dbd9f43-...", "9a1e2c77-..."]
}
```

## 参数参考

* `access_group` - （必需，强制新建资源）访问组名称。

* `model_names` - （可选）要包含在该组中的模型名称列表（每个部署的 `model_name`）。`model_names` 或 `model_ids` 至少要设置其中一个。

* `model_ids` - （可选）要包含在该组中的特定部署模型 ID 列表。当两者都设置时，它优先于 `model_names`。

## 属性参考

除上述参数外，还会导出以下属性：

* `id` - 访问组名称。

* `deployment_count` - 当前标记为该访问组的部署数量。

## 导入

访问组可以使用访问组名称导入：

```shell
terraform import litellm_access_group.production production-models
```
