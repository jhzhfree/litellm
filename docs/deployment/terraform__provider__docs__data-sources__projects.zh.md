# litellm_projects（数据源）

检索调用方可见的所有 AI-SecurityGw 项目列表

## 使用示例

```hcl
data "litellm_projects" "all" {}

output "project_ids" {
  value = data.litellm_projects.all.ids
}

output "project_aliases" {
  value = [for p in data.litellm_projects.all.projects : p.project_alias]
}
```

## 参数说明

此数据源不接受任何参数

## 属性说明

导出以下属性：

* `ids` - 所有项目的 ID
* `projects` - 项目列表。每个条目导出：
  * `project_id` - 项目 ID
  * `project_alias` - 项目的友好名称
  * `description` - 项目的描述
  * `team_id` - 该项目所属的团队 ID
  * `budget_id` - 与该项目关联的预算 ID
  * `models` - 该项目可以访问的模型列表
  * `blocked` - 该项目是否被阻止发起请求
  * `spend` - 该项目的当前支出
  * `created_at` - 项目创建的时间戳
  * `updated_at` - 项目最后一次更新的时间戳
  * `created_by` - 创建该项目的用户
  * `updated_by` - 最后更新该项目的用户
