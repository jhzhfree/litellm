# litellm_project（数据源）

检索已有 AI-SecurityGw 项目的信息，包括其预算设置。

## 使用示例

```hcl
data "litellm_project" "ml_experiments" {
  project_id = "4a422a4c-e246-4d02-a1eb-13e835cd0725"
}

output "project_spend" {
  value = data.litellm_project.ml_experiments.spend
}
```

## 参数说明

支持以下参数：

* `project_id` -（必填）要检索的项目的唯一标识符

## 属性说明

除上述所有参数外，还会导出以下属性：

* `project_alias` - 便于用户识别的项目名称
* `description` - 项目的描述
* `team_id` - 该项目所属的团队 ID
* `budget_id` - 与此项目关联的预算 ID
* `models` - 项目可以访问的模型列表
* `max_budget` - 此项目的最大预算
* `soft_budget` - 用于告警的软预算上限
* `budget_duration` - 预算重置周期
* `tpm_limit` - 每分钟词元数上限
* `rpm_limit` - 每分钟请求数上限
* `max_parallel_requests` - 允许的最大并行请求数
* `blocked` - 项目是否被阻止发起请求
* `spend` - 项目当前支出
* `created_at` - 项目创建时间戳
* `updated_at` - 项目最后一次更新的时间戳
* `created_by` - 创建项目的用户
* `updated_by` - 最后一次更新项目的用户
