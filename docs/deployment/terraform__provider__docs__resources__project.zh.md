# litellm_project 资源

管理 AI-SecurityGw 中的一个项目。项目在层级结构中位于团队和密钥之间，允许在团队内部进行细粒度的预算和模型访问控制

## 使用示例

```hcl
resource "litellm_team" "research" {
  team_alias = "research-team"
}

resource "litellm_project" "ml_experiments" {
  team_id       = litellm_team.research.id
  project_alias = "ml-experiments"
  description   = "ML experimentation project"
  models        = ["gpt-5.6", "claude-opus-5"]

  max_budget      = 1000.0
  soft_budget     = 800.0
  budget_duration = "30d"
  tpm_limit       = 500000
  rpm_limit       = 5000

  tags = ["research", "gpu"]

  metadata = {
    cost_center = "R&D-001"
  }
}
```

## 参数说明

支持以下参数：

* `team_id` - （必填，强制新建资源）该项目所属的团队 ID
* `project_alias` - （可选）项目的友好名称
* `description` - （可选）项目用途和使用场景的描述
* `models` - （可选）该项目可以访问的模型列表
* `metadata` - （可选）项目的元数据映射
* `tags` - （可选）与该项目关联的标签
* `max_budget` - （可选）此项目的最大预算
* `soft_budget` - （可选）用于警告的软预算限制
* `budget_duration` - （可选）预算重置周期，例如 `1h`、`30d`
* `budget_id` - （可选）要与此项目关联的预算 ID
* `tpm_limit` - （可选）每分钟词元数（tokens per minute）限制
* `rpm_limit` - （可选）每分钟请求数（requests per minute）限制
* `max_parallel_requests` - （可选）允许的最大并行请求数
* `model_max_budget` - （可选）按模型划分的预算限制映射
* `model_rpm_limit` - （可选）按模型划分的 RPM 限制映射
* `model_tpm_limit` - （可选）按模型划分的 TPM 限制映射
* `blocked` - （可选）该项目是否被阻止发起请求

## 属性说明

除上述所有参数外，还导出以下属性：

* `id` - AI-SecurityGw 分配的项目 ID
* `spend` - 该项目的当前支出
* `created_at` - 项目创建的时间戳
* `updated_at` - 项目最后一次更新的时间戳
* `created_by` - 创建该项目的用户
* `updated_by` - 最后更新该项目的用户

## 导入

可以使用项目 ID 导入项目：

```shell
terraform import litellm_project.example 4a422a4c-e246-4d02-a1eb-13e835cd0725
```
