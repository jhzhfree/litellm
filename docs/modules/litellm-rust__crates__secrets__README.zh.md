# 密钥解析

对于已配置的管理器，请构造 `SecretManagerState::new(backend, settings)`；进行环境变量查找时使用 `SecretManagerState::default()`。配置的后端决定其提供商身份。只写设置以及被 `hosted_keys` 排除的名称直接使用环境变量。`secret_manager_would_be_consulted` 遵循与解析相同的路由决策

原生解析会区分“找到值”、“确认不存在”和“读取失败”。缺失的值使用调用方的默认值，而提供商错误会传播。空字符串属于找到的值

`new_python_compatible` 使用 Python 的环境回退和转换规则。管理器异常会回退到环境变量，包括自定义管理器的异常。AWS 缺失密钥、HTTP 读取失败、缺失字符串载荷，以及主密钥缺失或为空都会返回 `None` 且不回退，与 Python 一致。标准的 Python HTTP handler 会将网络超时包装成 `litellm.Timeout`，AWS 读取也会吞掉它。无效的主 JSON 仍会抛错。AWS 主 JSON 字段缺失，以及 Azure 成功响应但没有值的情况也保持为 `None`。默认值不会替代这些结果。`.with_failure_policy(FailurePolicy::Propagate)` 会显式暴露管理器失败。取消操作和其他 Python `BaseException` 始终原样传播。显式 OIDC 引用保留自己的错误，绝不使用这些回退

getter 遵循 Python 的转换策略。环境变量值使用不区分大小写、去除首尾空白的布尔解析。管理器字符串只有在 Python 字面量求值得到布尔值时才转为布尔值；其他字符串保留其确切内容。非字符串的管理器结果产生 `None`。`get_secret_str` 只返回字符串，`get_secret_bool` 接受布尔值或包含 `true` 或 `false` 的字符串。类型不匹配返回 `None`，且不会激活回退

## 路由集成

将 `litellm_secrets::source` 中的 `Arc<dyn SecretSource>` 注入路由准备阶段。`SecretResolver` 实现了该接口，并通过其异步 `get_secret_str` 支持任意名称。它对每次查找都应用相同的管理器选择、转换和回退策略

对于同步的提供商转换，在准备阶段调用 `source.resolve(names).await` 并注入返回的 `Secrets` 快照。快照只包含那些名称，绝不会隐式读取进程环境。在调用同步转换之前，先通过 source 解析运行时名称。OCR 使用了这个模式；其他路由可在实现时采用

Python 桥使用这个共享的 source 和 resolver。共享的 proxy 初始化器捕获有效配置，直接构造的 LiteLLM 管理器在 dispatch 边界处进行适配，并且桥会为每个配置的客户端保留一个原生后端。Python 读取和 Rust 路由共享该后端。自定义的 Python 实现仍然是外部回调。rollout 策略控制是否选择原生绑定。公共提供商读取以及 Vault/CyberArk 变更使用此选择；AWS 变更绑定仍未完成。变更会更新公共读取使用的同一个原生缓存。Vault 保留完整的写入响应体和 Python 兼容的错误字典，同时通过新的读取验证轮换。Python 边界会保留主 JSON 直到返回转换，从而让 Python 的 JSON 数字、值和异常细节原样保留

## 后端契约

AWS Secrets Manager、Azure Key Vault、Google Secret Manager、Vault 和 CyberArk 都实现了 `BaseSecretManager`，通过操作上下文进行读取。外部提供商上下文会在缓存访问或 I/O 之前被拒绝。写入和删除使用独立的 `SecretWriter` 和 `SecretDeleter` 能力。CyberArk 轮换会写入并验证替换值，同时保留旧别名，因为 Conjur 不支持通过此 API 删除

共享轮换会在删除旧密钥之前验证替换值确实是指定的值。同名轮换会保留替换值。AWS 同名轮换直接使用其版本更新 API，与 Python 一致

后端读取保留载荷字符串。转换属于 resolver 的职责。Google 只缓存成功解码的载荷，因此缓存前后的值一致。原生读取不会缓存不存在或失败的结果。Python 兼容的 Google 读取保留 Python 的负缓存及其 always-read 覆盖。资源未找到响应表示不存在；认证、权限、传输以及格式错误的成功响应仍是错误

HashiCorp Vault 后端通过 `hashicorp` feature 启用，从 `HCP_VAULT_*` 环境变量读取 KV v2 值。它支持静态令牌、AppRole 认证和 TLS 证书认证

## 与 Python 有意保持的差异

原生后端始终区分不存在与失败，而不是吞掉提供商错误。Python 兼容的解析会在应用回退之前把结果映射回 Python handler 契约

`hosted_keys` 对任何后端都会排除某个名称。Python 的 handler 在 `local` 分支之前识别 Azure `SecretClient` 和 Google `KeyManagementServiceClient` 实例，使得被排除的名称仍能到达那些提供商。Rust 将此视为路由 bug。`tests/unit/rust_bridge/ocr/test_secrets.py` 中的 `test_rust_hosted_keys_exclude_azure_sdk_clients_too` 固定了这一行为

Google 会拒绝格式错误的 base64 和不匹配的 CRC32C 值，而不是接受已损坏的载荷。Python 目前忽略校验和并使用宽松的 base64 解码。Rust 遵循 [RFC 4648](https://www.rfc-editor.org/rfc/rfc4648#section-3.3) 和 [Google 的完整性指南](https://docs.cloud.google.com/secret-manager/docs/data-integrity)；`failed_or_missing_reads_are_not_cached` 覆盖了拒绝与恢复

CyberArk 缓存读取保留原始密钥文本。Python 的共享缓存会尝试 JSON 解码，因此像 `"password"` 这样的密钥在第一次读取后会变成 `password`，`true` 会变成布尔值。这会破坏存储的凭据表示。`test_public_cyberark_reads_reuse_authentication_and_cached_values` 演示了 Python 的缺陷并验证原生结果稳定

## 测试对等性

[Python 测试清单](../../litellm-rust/crates/secrets/PARITY.md) 将每个密钥管理器测试映射到 Rust 覆盖或它所属的边界

AWS、Vault 和 CyberArk 将客户端/认证、读取和写入/轮换保留在各自的私有提供商模块中。它们现有的集成测试目标按配置、读取/缓存和写入/轮换分组，共享 fixture 限定在各目标内部。Python 兼容的 dispatch 和字符串强制转换与原生 dispatch 分开存放
