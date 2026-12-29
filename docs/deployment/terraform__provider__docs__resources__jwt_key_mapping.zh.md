# litellm_jwt_key_mapping

将某个 JWT 声明值映射到 AI-SecurityGw 虚拟密钥。每个由该声明（通常是 `client_id`、`azp` 或 `sub`）识别的 JWT 客户端，都会获得其映射到的虚拟密钥所具有的模型限制、预算、限流、防护栏和支出追踪，而无需将该密钥交给客户端。

只有在代理上启用 JWT 认证后，映射才会生效；这属于配置而非 API 状态：

```yaml
general_settings:
  enable_jwt_auth: True
  litellm_jwtauth:
    virtual_key_claim_field: "client_id"
    unregistered_jwt_client_behavior: "fallback_team_mapping"
```

关于该功能的代理侧内容，请参阅 [JWT to virtual key mapping](https://docs.litellm.ai/docs/proxy/jwt_key_mapping)

## 示例用法

被映射的虚拟密钥必须已经存在，并且其值必须为 Terraform 所知，因此它来自变量或密钥管理器，而不是 `litellm_key` 资源。`litellm_key` 故意将其生成的 `key` 设为只写，以避免在状态中存储原始 API 密钥，因此在这里引用它不仅仅是读回 null：Terraform 的只写强制检查会把 `key = litellm_key.foo.key` 变成在 `terraform plan` 时的静态 `Missing required argument` 错误，在任何 API 调用之前，在所有 apply 顺序下都会发生，包括两个资源一起创建的首次 apply：

```hcl
variable "alice_key" {
  type      = string
  sensitive = true
}

resource "litellm_jwt_key_mapping" "alice" {
  jwt_claim_name  = "client_id"
  jwt_claim_value = "dev-alice"
  key             = var.alice_key
}
```

按客户端设置的限制保存在虚拟密钥上，因此每个客户端一个映射，就能让每个 JWT 客户端拥有自己的预算和配额：

```hcl
resource "litellm_jwt_key_mapping" "billing_service" {
  jwt_claim_name  = "client_id"
  jwt_claim_value = "billing-service"
  key             = var.billing_service_key
  description     = "Billing service JWT client"
  is_active       = true
}
```

一次配置多个客户端，密钥值来自一个 secrets 映射：

```hcl
variable "jwt_client_keys" {
  type      = map(string)
  sensitive = true
}

resource "litellm_jwt_key_mapping" "developer" {
  for_each = var.jwt_client_keys

  jwt_claim_name  = "client_id"
  jwt_claim_value = each.key
  key             = each.value
  description     = "Developer JWT client ${each.key}"
}
```

## 参数参考

- `jwt_claim_name` - （必填，强制新建资源）要匹配的 JWT 声明名称，例如 `client_id`、`azp` 或 `sub`。必须与代理 JWT 配置中的 `virtual_key_claim_field` 一致
- `jwt_claim_value` - （必填，强制新建资源）标识 JWT 客户端的声明值。与 `jwt_claim_name` 一起具有唯一性，因此同一对的第二个映射会以 409 失败
- `key` - （可选，敏感）该声明值映射到的虚拟密钥，以明文形式提供。它必须已经存在，否则代理会以 `The provided key does not match an existing virtual key` 拒绝该映射。`key` 或 `token_id` 必须恰好提供一个。`litellm_key` 将其生成的 `key` 标记为只写，因此不能在这里引用 `litellm_key` 资源 —— 请使用 `token_id`，或者从变量或密钥管理器提供明文
- `token_id` - （可选）该声明值映射到的虚拟密钥的 SHA-256 哈希，也就是代理存储的值。`litellm_key` 将其作为 `token_id` 暴露，因此与 `key` 不同，它可以直接从 `litellm_key` 资源引用。它不是秘密，因此未标记为敏感。`key` 或 `token_id` 必须恰好提供一个
- `description` - （可选）映射的描述
- `is_active` - （可选）映射是否处于活动状态。非活动映射在 JWT 认证期间会被忽略。默认为 `true`

## 属性参考

- `id` - AI-SecurityGw 分配的映射 ID
- `created_at` - 映射创建时的时间戳
- `updated_at` - 映射最后更新时的时间戳
- `created_by` - 创建映射的用户
- `updated_by` - 最后更新映射的用户

## 注意事项

代理只存储 `key` 的哈希且从不返回它，因此无法检测该属性的漂移，Terraform 会按配置中的值进行跟踪。更改 `key` 会就地将该映射轮换到新的虚拟密钥，不会替换。与该提供商接受的其他秘密（如 `credential_values` 和 `model_api_key`）一样，配置的值会保存在状态中，因此请将状态视为敏感信息

只有代理管理员可以创建、更新或删除映射，因此提供商的 `api_key` 必须是主密钥或管理员密钥

## 导入

映射通过其映射 ID 导入：

```shell
terraform import litellm_jwt_key_mapping.alice 297a5536-1aeb-4cf1-b666-b3809c2750a8
```

由于 API 不会返回映射的密钥，导入后状态中的 `key` 为空，因此第一次 plan 会显示一次就地更新，把配置的密钥推回代理。该更新是无害的；如果密钥实际上没有变化，代理只是对相同的值重新哈希
