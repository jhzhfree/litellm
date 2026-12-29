# litellm_tag 资源

管理 AI-SecurityGw 中的一个标签。标签用于支出追踪、预算以及基于标签的到特定模型部署的路由

## 示例用法

```hcl
resource "litellm_tag" "production" {
  name        = "production"
  description = "Production traffic"
  models      = ["4a422a4c-e246-4d02-a1eb-13e835cd0725"]

  max_budget      = 500.0
  soft_budget     = 400.0
  budget_duration = "30d"
  tpm_limit       = 100000
  rpm_limit       = 1000
}
```

## 参数参考

支持以下参数：

* `name` - （必填，强制新建资源）标签的唯一名称。也用作资源 ID
* `description` - （可选）标签的描述
* `models` - （可选）该标签适用的模型 ID 列表
* `budget_id` - （可选）要与该标签关联的现有预算 ID。如果省略但设置了预算字段，代理会创建一个预算
* `max_budget` - （可选）该标签以美元计的最大预算
* `soft_budget` - （可选）该标签以美元计的软预算
* `max_parallel_requests` - （可选）该标签允许的最大并发请求数
* `tpm_limit` - （可选）该标签每分钟最大词元数
* `rpm_limit` - （可选）该标签每分钟最大请求数
* `budget_duration` - （可选）预算重置周期，例如 `1h`、`1d`、`30d`
* `model_max_budget` - （可选）包含按模型预算配置的 JSON 对象字符串

## 属性参考

除上述所有参数外，还会导出以下属性：

* `id` - 标签名称

## 导入

可以使用标签名称导入标签：

```shell
terraform import litellm_tag.example production
```
