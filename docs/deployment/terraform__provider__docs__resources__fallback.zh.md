# litellm_fallback 资源

管理 AI-SecurityGw 中某个模型的回退（fallback）配置。当对主模型的调用在重试后仍然失败时，会触发回退。

## 示例用法

### 基本回退配置

```hcl
resource "litellm_fallback" "gpt4_fallbacks" {
  model           = "gpt-4"
  fallback_models = ["claude-3-sonnet", "gpt-3.5-turbo"]
}
```

### 上下文窗口回退

```hcl
resource "litellm_fallback" "gpt4_context_window" {
  model           = "gpt-4"
  fallback_models = ["claude-3-sonnet"]
  fallback_type   = "context_window"
}
```

## 参数参考

支持以下参数：

* `model` -（必需，强制新建资源）要配置回退的模型名称。该模型必须已存在于代理上。
* `fallback_models` -（必需）按优先级排列的回退模型名称列表。每个模型都必须存在于代理上，且主模型不能作为自身的回退。
* `fallback_type` -（可选，强制新建资源）回退类型。取值为 `general`（默认）、`context_window` 或 `content_policy` 之一。

## 属性参考

除上述参数外，还导出以下属性：

* `id` - 主模型名称。

## 导入

回退配置可以使用主模型名称导入：

```shell
terraform import litellm_fallback.example gpt-4
```

注意：导入始终读取 `general` 回退类型。类型为 `context_window` 或 `content_policy` 的回退无法导入。
