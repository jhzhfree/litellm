# litellm_tag（数据源）

检索有关现有 AI-SecurityGw 标签的信息，包括其预算设置

## 用法示例

```hcl
data "litellm_tag" "production" {
  name = "production"
}

output "production_tag_budget" {
  value = data.litellm_tag.production.max_budget
}
```

## 参数参考

支持以下参数：

* `name` - （必需）要检索的标签名称

## 属性参考

除上述所有参数外，还会导出以下属性：

* `description` - 标签的描述
* `models` - 此标签适用的模型 ID
* `budget_id` - 与此标签关联的预算 ID
* `max_budget` - 此标签以美元计的最大预算
* `soft_budget` - 此标签以美元计的软预算
* `max_parallel_requests` - 此标签允许的最大并发请求数
* `tpm_limit` - 此标签每分钟最大词元数
* `rpm_limit` - 此标签每分钟最大请求数
* `budget_duration` - 预算重置的周期
* `created_at` - 标签创建的时间戳
* `updated_at` - 标签最后更新的时间戳
* `created_by` - 创建该标签的用户
