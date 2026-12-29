# litellm_tags（数据源）

检索所有 AI-SecurityGw 标签的列表。这包括通过 `litellm_tag` 或 API 创建的存储标签，以及请求中传入的动态标签

## 示例用法

```hcl
data "litellm_tags" "all" {}

output "tag_names" {
  value = data.litellm_tags.all.ids
}
```

## 带日期过滤的示例用法

```hcl
# Limit dynamic tags to those active in a window; stored tags are always returned
data "litellm_tags" "january" {
  start_date = "2026-01-01"
  end_date   = "2026-01-31"
}
```

## 参数参考

支持以下参数：

* `start_date` - （可选）开始日期（YYYY-MM-DD），将动态标签限制为在该窗口内处于活动状态的标签。必须与 `end_date` 一起提供
* `end_date` - （可选）结束日期（YYYY-MM-DD）。必须与 `start_date` 一起提供

## 属性参考

导出以下属性：

* `ids` - 所有标签的名称（标签名称即为其 ID）
* `tags` - 标签列表。每个条目导出：
  * `name` - 标签名称
  * `description` - 标签的描述
  * `models` - 该标签适用的模型 ID
  * `budget_id` - 与该标签关联的预算 ID
  * `max_budget` - 以美元计的最大预算
  * `soft_budget` - 以美元计的软预算
  * `max_parallel_requests` - 允许的最大并发请求数
  * `tpm_limit` - 每分钟最大词元数
  * `rpm_limit` - 每分钟最大请求数
  * `budget_duration` - 预算重置的周期
  * `created_at` - 标签创建的时间戳
  * `updated_at` - 标签最后更新的时间戳
  * `created_by` - 创建标签的用户
