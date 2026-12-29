# litellm_key_block 资源

管理已有 AI-SecurityGw API 密钥的屏蔽状态。创建该资源会屏蔽该密钥；销毁它会解除屏蔽。

如果该密钥在 Terraform 之外被解除屏蔽（或被删除），该资源会从状态中移除，Terraform 会在下一次 apply 时计划重新屏蔽它。

## 使用示例

```hcl
resource "litellm_key" "example" {
  models = ["gpt-4"]
}

resource "litellm_key_block" "example" {
  key = litellm_key.example.key
}
```

## 参数说明

支持以下参数：

* `key` -（必填，强制新建资源，敏感）要屏蔽的 API 密钥，可以是原始 `sk-` 值，也可以是其 SHA-256 词元哈希。provider 会在与 API 通信之前把原始值规范化为哈希，因此明文密钥不会出现在请求 URL、资源 ID 或 plan 输出中。

## 属性说明

除上述参数外，还会导出以下属性：

* `id` - 该密钥的 SHA-256 词元哈希。
* `blocked` - 该密钥当前是否被屏蔽。此资源存在时始终为 `true`。

如果同一个密钥也由 `litellm_key` 资源管理，那么在屏蔽生效期间该资源的 `blocked` 属性会显示漂移；要么在那里设置 `blocked` 而不使用本资源，要么给 `litellm_key` 添加 `lifecycle { ignore_changes = [blocked] }`。

## 导入

可以使用密钥的 SHA-256 词元哈希导入密钥屏蔽（在 `litellm_key` 状态和 `/key/info` 中显示为密钥的 ID）：

```shell
terraform import litellm_key_block.example 88362cbb875f4b48b4b5b56b2ea45f66465e27d55a189816bd54e5643e5410eb
```
