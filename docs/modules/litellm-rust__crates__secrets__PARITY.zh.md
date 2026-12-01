# Python 密钥管理器测试等价性

该清单覆盖密钥管理器测试套件和旧版密钥管理器工具套件中的 132 个测试。它将 108 个测试映射到 Rust 覆盖，并识别出 24 个由其他层或真实环境负责的测试。Rust 测试验证请求、返回值、缓存、路由和失败行为。多个 Python 测试可以映射到一个参数化的 Rust 测试

关于 Python 扩展生命周期、SDK 凭据选择（`auth-azure` 中）、代理钩子和示例子类的测试仍留在各自所属边界。下文会指出它们，而不算作 Rust 密钥管理器覆盖。默认的 AWS 分区端点由 AWS SDK 负责

Azure 回调缺失仍为 `None`，而原生 HTTP 404 仍允许环境变量回退。`azure_callback_absence_preserves_none_but_errors_fall_back` 和 `python_read_failures_preserve_provider_fallback_rules` 覆盖了这些不同的结果

原生 API 保留类型化错误和显式的缺失状态。兼容 Python 的读取恢复 Python 的回退、强制转换、Google 负缓存和缺失值行为。Vault 命名空间使用 SDK 的命名空间请求头，而不是 Python 中等价的 URL 前缀。轮换验证的是重新从提供商读取，而不是信任刚写入的缓存条目，从而防止在替换失败后执行删除

Google 载荷损坏会被有意拒绝：格式错误的 base64 和不匹配的 CRC32C 值会失败，且不会填充缓存。`failed_or_missing_reads_are_not_cached` 针对 Python 宽松的解码器和省略的校验和验证来检验这一修正。参见 [RFC 4648 第 3.3 节](https://www.rfc-editor.org/rfc/rfc4648#section-3.3)和 [Google 的完整性指南](https://docs.cloud.google.com/secret-manager/docs/data-integrity)

Python API 审计发现，较早的 AWS 回退测试编码了错误的期望。对现有处理器的差分调用表明，缺失的机密、被拒绝的读取、缺失的字符串载荷，以及缺失或为空的主机密都会返回 `None`；它们不会激活环境变量回退或默认值。`test_aws_absence_and_failed_reads_match_python_without_environment_fallback` 在两种分派决策下比较公共 getter，包括 HTTP 500 响应及其精确的请求次数。兼容 Python 的 AWS 读取会禁用 SDK 重试，与 Python 对服务错误的单次尝试一致，同时保留原生 API 的重试配置。桥接解析器测试 `aws_read_failure_preserves_absence_without_environment_fallback` 在环境变量值存在时检查相同的规则。`test_aws_primary_values_match_python_handler` 检查类型化值，包括任意大小的整数。`test_aws_primary_json_errors_preserve_python_exception_details` 对照 Python 检查异常类、参数、文档和位置

公共 AWS、Vault、CyberArk 和 Google 读取方法现在使用目录选择。AWS、Vault 和 CyberArk 保留其 Python 协程入口点，而 Rust 接收提供商操作上下文。完整的 API 替换仍未完成：AWS 的写/删除/轮换方法仍需要原生绑定。Vault 和 CyberArk 的变更操作现在使用原生分派，并共享其原生读取缓存。SDK 客户端配置捕获还需要保留显式凭据、端点和区域。超时阶段处理、AWS 可选参数的副作用、没有基础区域时按调用选择区域，以及环境变量查找时机都需要进一步的等价性工作。私有绑定返回 Future，而公共方法保留普通的 Python 协程，这一点由惰性执行和 `asyncio.create_task` 测试验证。这遵循 PyO3 [签名](https://pyo3.rs/v0.29.2/function/signature.html)和 [async](https://pyo3.rs/v0.29.2/async-await.html)指南中描述的分工。在这些缺口关闭之前，目录仍仅限 Python

## 公共 API 审计

上线决策来自 [catalog.py](../../litellm/rust_bridge/catalog.py)。所有密钥管理器规则仍为 `PYTHON_ONLY`；`LITELLM_RUST` 不会使这些不完整的路由达到生产就绪状态。差分测试将显式规则传入分派边界

| Python 入口点 | 原生桥接覆盖 | 剩余的 API 工作 |
| --- | --- | --- |
| `litellm.get_secret`、`get_secret_str`、`get_secret_bool` | 现有的 Python 入口点分派受支持的管理器读取 | SDK 客户端配置、环境读取时机和完整的失败转换 |
| AWS `sync_read_secret`、`async_read_secret`、主机密辅助函数 | 保留公共签名和协程；已测试凭据、缺失值和类型化 JSON | 选项消费、超时阶段和区域解析 |
| AWS `async_write_secret`、`async_delete_secret`、`async_rotate_secret`、`async_replicate_secret`、`async_put_secret_value` | 存在 Rust 提供商操作 | 公共原生分派、原始响应字段和 Python 错误契约 |
| Vault `sync_read_secret`、`async_read_secret` | 已测试公共签名、嵌套覆盖、命名空间和数据键缓存隔离 | 完整的超时和初始化错误等价性 |
| Vault `async_write_secret`、`async_delete_secret`、`async_rotate_secret` | 已测试公共原生分派、完整响应信封、HTTP 错误字典、超时和新鲜度验证 | 认证和输入转换的边界情况、传输重试、超时阶段以及可变配置的读取点 |
| CyberArk 读取、写入、删除和轮换 | 已测试公共原生分派、共享缓存、协程行为、状态错误和请求次数 | 其他传输失败和客户端初始化时机 |
| Google `get_secret_from_google_secret_manager` | 公共原生分派以及不同的初始/缓存缺失结果 | 凭据配置和完整的错误等价性 |
| Azure Key Vault、AWS KMS、Google KMS SDK 客户端 | 全局密钥处理器分派支持已识别的客户端 | 显式的 SDK 凭据、端点、区域和调用方提供的凭据 |
| 自定义管理器和子类 | 保留 Python 回调 | 调用方的实现绝不能被内置原生管理器替换 |

`_SecretManagerRuntime` 是一个私有实现细节，不是替换用的 SDK 类。它的异步方法返回 Futures；公共的 `async def` 方法保留惰性协程创建和 `asyncio.create_task` 支持。仅仅传入相同的名称和参数并不足以宣称达到等价性，直到上述返回值、错误、缓存和配置差异全部消除

## [tests/unit/secret_managers/test_aws_secret_manager_replication.py](../../tests/unit/secret_managers/test_aws_secret_manager_replication.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_write_secret_replicates_when_configured` | [creation_replicates_only_to_configured_regions](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_secret_no_replication_when_not_configured` | [creation_replicates_only_to_configured_regions](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_replication_failure_does_not_fail_write` | [creation_passes_tags_and_kms_and_survives_replication_failure](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_async_replicate_secret_empty_regions_returns_empty` | [creation_passes_tags_and_kms_and_survives_replication_failure](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_async_replicate_secret_correct_payload` | [direct_replication_returns_response_or_service_error](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_replication_fires_on_create` | [creation_replicates_only_to_configured_regions](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_load_aws_secret_manager_passes_replica_regions` | [creation_replicates_only_to_configured_regions](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_secret_http_error_raises` | [create_failure_does_not_overwrite_an_alias_without_a_deletion_date](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_secret_timeout_raises` | [write_and_replication_timeouts_remain_errors](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_replicate_secret_http_error_raises` | [direct_replication_returns_response_or_service_error](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_replicate_secret_timeout_raises` | [write_and_replication_timeouts_remain_errors](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |

## [tests/unit/secret_managers/test_aws_secret_manager_rotation.py](../../tests/unit/secret_managers/test_aws_secret_manager_rotation.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_rotate_secret_same_name_writes_requested_value_in_place` | [same_name_rotation_uses_put_and_returns_its_response](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_rotate_secret_different_names_persists_requested_value_and_deletes_old_alias` | [renamed_rotation_reads_creates_verifies_then_deletes](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_rotate_secret_back_to_name_inside_recovery_window_restores_and_stores_new_value` | [recovery_window_alias_is_restored_updated_and_tagged](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_secret_to_name_inside_recovery_window_reschedules_deletion_when_update_fails` | [failed_update_reschedules_deletion_of_a_restored_alias](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_secret_to_name_inside_recovery_window_restores_and_stores_new_value` | [recovery_window_alias_is_restored_updated_and_tagged](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_secret_to_live_existing_name_still_fails_without_overwriting` | [create_failure_does_not_overwrite_an_alias_without_a_deletion_date](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |

## [tests/unit/secret_managers/test_aws_secret_manager_v2.py](../../tests/unit/secret_managers/test_aws_secret_manager_v2.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_create_secret_uses_customer_managed_kms_key_from_settings` | [creation_replicates_only_to_configured_regions](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_create_secret_omits_kms_key_id_when_not_configured` | [write_read_delete_preserves_the_complete_secret_string](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_and_read_json_secret` | [write_read_delete_preserves_the_complete_secret_string](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_prepare_request_builds_partition_endpoint` | AWS SDK 负责分区端点的构造。LiteLLM 的区域选择由 `trait_read_uses_the_aws_region_from_its_operation_context` 验证；不复制任何供应商端点表 |
| `test_prepare_request_explicit_bedrock_runtime_endpoint_param_still_wins` | [endpoint_overrides_replace_the_service_and_override_the_region](../../litellm-rust/crates/secrets-aws/tests/secret_manager/configuration.rs) |
| `test_prepare_request_env_bedrock_runtime_endpoint_still_wins` | [endpoint_overrides_replace_the_service_and_override_the_region](../../litellm-rust/crates/secrets-aws/tests/secret_manager/configuration.rs) |

## [tests/unit/secret_managers/test_base_secret_manager.py](../../tests/unit/secret_managers/test_base_secret_manager.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_raise_if_unsafe_secret_name_rejects_traversal_and_line_breaks` | [names_reject_path_traversal_and_control_characters](../../litellm-rust/crates/secrets-types/tests/rotation.rs) |
| `test_raise_if_unsafe_secret_name_allows_legitimate_aliases` | [names_allow_safe_values](../../litellm-rust/crates/secrets-types/tests/rotation.rs) |

## [tests/unit/secret_managers/test_custom_secret_manager.py](../../tests/unit/secret_managers/test_custom_secret_manager.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_custom_secret_manager_initialization` | 测试 Python 示例子类本身或 Python 默认方法。调用方编写的 Python 实现仍是 Python 回调；解析器集成由 `manager_strings_are_coerced_like_literal_eval` 覆盖 |
| `test_custom_secret_manager_sync_read` | 测试 Python 示例子类本身或 Python 默认方法。调用方编写的 Python 实现仍是 Python 回调；解析器集成由 `manager_strings_are_coerced_like_literal_eval` 覆盖 |
| `test_custom_secret_manager_async_read` | 测试 Python 示例子类本身或 Python 默认方法。调用方编写的 Python 实现仍是 Python 回调；解析器集成由 `manager_strings_are_coerced_like_literal_eval` 覆盖 |
| `test_custom_secret_manager_async_write` | 测试 Python 示例子类本身或 Python 默认方法。调用方编写的 Python 实现仍是 Python 回调；解析器集成由 `manager_strings_are_coerced_like_literal_eval` 覆盖 |
| `test_custom_secret_manager_async_delete` | 测试 Python 示例子类本身或 Python 默认方法。调用方编写的 Python 实现仍是 Python 回调；解析器集成由 `manager_strings_are_coerced_like_literal_eval` 覆盖 |
| `test_custom_secret_manager_integration_with_litellm` | [manager_strings_are_coerced_like_literal_eval](../../litellm-rust/crates/secrets/tests/resolution.rs) |
| `test_minimal_custom_secret_manager` | 测试 Python 示例子类本身或 Python 默认方法。调用方编写的 Python 实现仍是 Python 回调；解析器集成由 `manager_strings_are_coerced_like_literal_eval` 覆盖 |

## [tests/unit/secret_managers/test_cyberark_secret_manager.py](../../tests/unit/secret_managers/test_cyberark_secret_manager.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_sync_read_matches_parity_fixture` | [secret_names_use_python_quote_encoding](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/reads.rs) |
| `test_async_write_matches_parity_fixture` | [writes_match_python_parity_fixture](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/writes.rs) |
| `test_missing_credentials_raise_value_error` | [new_validates_credentials_before_license_and_configuration](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/configuration.rs) |

## [tests/unit/secret_managers/test_get_azure_ad_token_provider.py](../../tests/unit/secret_managers/test_get_azure_ad_token_provider.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_deployment_identity_reaches_workload_and_managed_identity_only` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_deployment_identity_survives_a_developer_only_token_credentials_setting` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_default_azure_credential_keeps_its_full_chain` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_deployment_identity_refuses_to_mint_a_token_for_a_configured_service_principal` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_deployment_identity_still_reaches_a_system_assigned_managed_identity` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_deployment_identity_keeps_the_user_assigned_identity_under_a_dev_only_setting` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_get_azure_ad_token_provider_client_secret_credential` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_get_azure_ad_token_provider_managed_identity_credential` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_get_azure_ad_token_provider_certificate_credential` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_get_azure_ad_token_provider_password_protected_certificate_credential` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_get_azure_ad_token_provider_default_azure_credential` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_get_azure_ad_token_provider_prefers_workload_identity_over_managed_identity` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |
| `test_get_azure_ad_token_provider_defaults_to_default_azure_credential` | 凭据选择契约属于 `litellm-auth-azure`，不属于 secrets crate |

## [tests/unit/secret_managers/test_hashicorp_secret_manager.py](../../tests/unit/secret_managers/test_hashicorp_secret_manager.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_sync_read_uses_login_namespace_for_approle_and_secret_namespace_for_url` | [login_and_secret_namespaces_follow_python_precedence](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |
| `test_login_header_is_omitted_when_no_namespace_is_configured` | [login_and_secret_namespaces_follow_python_precedence](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |
| `test_sync_read_per_secret_namespace_overrides_secret_namespace` | [operation_overrides_isolate_cached_targets_and_apply_to_writes_and_deletes](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_sync_read_caches_per_resolved_target` | [operation_overrides_isolate_cached_targets_and_apply_to_writes_and_deletes](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_sync_read_caches_per_data_key_for_the_same_secret_path` | [reads_cache_each_data_key_for_the_same_vault_path](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/reads.rs) |
| `test_async_delete_evicts_every_cached_field_of_the_secret_path` | [write_and_delete_invalidate_the_read_cache](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_async_read_uses_secret_namespace_and_login_namespace` | [login_and_secret_namespaces_follow_python_precedence](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |
| `test_async_write_and_read_share_the_secret_namespace_target` | [write_and_delete_invalidate_the_read_cache](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_tls_login_uses_login_namespace` | [tls_login_posts_the_role_and_uses_the_client_identity](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |
| `test_configuration_matches_native_parity_fixture` | [configuration_matches_python_parity_fixture](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |

## [tests/unit/secret_managers/test_secret_manager_handler.py](../../tests/unit/secret_managers/test_secret_manager_handler.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_azure_key_vault_matches_rust_parity_fixture` | [parity_fixture_matches_python_backend_contract](../../litellm-rust/crates/secrets-azure/tests/key_vault.rs) |

## [tests/unit/secret_managers/test_secret_managers_main.py](../../tests/unit/secret_managers/test_secret_managers_main.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_oidc_google_success` | [google_expiry_caps_cache_and_preserves_audience](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_google_cached` | [google_expiry_caps_cache_and_preserves_audience](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_google_cache_ttl_capped_by_token_exp` | [google_tokens_expire_at_the_python_cache_deadline](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_google_expired_token_not_cached` | [google_expiry_caps_cache_and_preserves_audience](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_google_long_lived_token_still_capped_at_default_ttl` | [google_tokens_expire_at_the_python_cache_deadline](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_google_non_jwt_token_keeps_default_ttl` | [google_tokens_expire_at_the_python_cache_deadline](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_google_failure` | [google_oidc_failures_are_not_cached_or_hidden_by_defaults](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_circleci_success` | [environment_sources_resolve_expected_value](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_circleci_failure` | [missing_oidc_environment_is_an_error](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_github_success` | [github_requests_are_authenticated_cached_and_revalidate_environment](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_github_missing_env` | [github_requests_are_authenticated_cached_and_revalidate_environment](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_azure_file_success` | [file_allowlist_resolves_symlinks_while_environment_paths_remain_explicit](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_azure_ad_token_success` | [azure_oidc_acquires_the_requested_scope_and_preserves_failures](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_file_success` | [file_allowlist_resolves_symlinks_while_environment_paths_remain_explicit](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_file_rejects_path_outside_allowlist` | [file_allowlist_resolves_symlinks_while_environment_paths_remain_explicit](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_file_rejects_relative_path` | [file_allowlist_resolves_symlinks_while_environment_paths_remain_explicit](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_env_success` | [environment_sources_resolve_expected_value](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_env_path_success` | [file_allowlist_resolves_symlinks_while_environment_paths_remain_explicit](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_unsupported_oidc_provider` | [invalid_references_fail_before_environment_lookup](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_normalize_nonempty_secret_str` | [normalization_matches_python_without_changing_embedded_whitespace](../../litellm-rust/crates/secrets/tests/resolution.rs) |
| `test_secret_manager_would_be_consulted_matches_get_secret` | [gating_prediction_matches_actual_lookup](../../litellm-rust/crates/secrets/tests/aws.rs) |
| `test_secret_manager_would_be_consulted_is_false_without_a_client` | [prefix_is_removed_once_and_resolved_from_environment](../../litellm-rust/crates/secrets/tests/resolution.rs) |

## [tests/litellm_utils_tests/test_secret_manager.py](../../../tests/litellm_utils_tests/test_secret_manager.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_aws_secret_manager` | [write_read_delete_preserves_the_complete_secret_string](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_oidc_google` | [google_expiry_caps_cache_and_preserves_audience](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_github` | [github_requests_are_authenticated_cached_and_revalidate_environment](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_circleci` | [environment_sources_resolve_expected_value](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_circleci_v2` | [environment_sources_resolve_expected_value](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_circleci_with_azure` | 被隔离的真实 Azure 令牌交换，在 secrets crate 之外。CircleCI 令牌检索由 `environment_sources_resolve_expected_value` 覆盖 |
| `test_oidc_circle_v1_with_amazon` | 被隔离的真实 AWS 令牌交换，在 secrets crate 之外。令牌检索和 STS 转发分别独立覆盖 |
| `test_oidc_env_variable` | [environment_sources_resolve_expected_value](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_file` | [file_allowlist_resolves_symlinks_while_environment_paths_remain_explicit](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_oidc_env_path` | [file_allowlist_resolves_symlinks_while_environment_paths_remain_explicit](../../litellm-rust/crates/secrets/tests/oidc.rs) |
| `test_google_secret_manager` | [successful_reads_use_auth_latest_version_and_cache_including_empty_values](../../litellm-rust/crates/secrets-google/tests/secret_manager.rs) |
| `test_google_secret_manager_read_in_memory` | [python_reads_reuse_cached_absence_until_expiry](../../litellm-rust/crates/secrets-google/tests/secret_manager.rs) |
| `test_should_read_secret_from_secret_manager` | [gating_prediction_matches_actual_lookup](../../litellm-rust/crates/secrets/tests/aws.rs) |
| `test_get_secret_with_access_mode` | [gating_prediction_matches_actual_lookup](../../litellm-rust/crates/secrets/tests/aws.rs) |
| `test_key_management_settings_defaults` | [config_preserves_defaults_nulls_and_serialized_names](../../litellm-rust/crates/secrets-types/tests/config.rs) |
| `test_key_management_settings_custom_values` | [config_preserves_defaults_nulls_and_serialized_names](../../litellm-rust/crates/secrets-types/tests/config.rs) |
| `test_async_write_secret_receives_description_and_tags` | 代理钩子行为保留在 Python 中。原生写入元数据由 `trait_write_uses_typed_write_context` 覆盖 |
| `test_key_management_settings_serialization_roundtrip` | [config_preserves_defaults_nulls_and_serialized_names](../../litellm-rust/crates/secrets-types/tests/config.rs) |

## [tests/litellm_utils_tests/test_get_secret.py](../../../tests/litellm_utils_tests/test_get_secret.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_azure_kms` | [azure_handler_reads_missing_and_failed_secrets](../../litellm-rust/crates/secrets/tests/azure.rs) |

## [tests/litellm_utils_tests/test_aws_secret_manager.py](../../../tests/litellm_utils_tests/test_aws_secret_manager.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_write_and_read_simple_secret` | [write_read_delete_preserves_the_complete_secret_string](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_write_and_read_json_secret` | [write_read_delete_preserves_the_complete_secret_string](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_read_nonexistent_secret` | [failed_read_returns_none_but_invalid_primary_json_is_an_error](../../litellm-rust/crates/secrets-aws/tests/secret_manager/reads.rs) |
| `test_primary_secret_functionality` | [primary_lookup_preserves_read_semantics](../../litellm-rust/crates/secrets-aws/tests/secret_manager/reads.rs) |
| `test_write_secret_with_description_and_tags` | [creation_passes_tags_and_kms_and_survives_replication_failure](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_secret_manager_with_iam_role_settings` | [configured_sts_credentials_sign_the_secret_request](../../litellm-rust/crates/secrets-aws/tests/secret_manager/configuration.rs) |
| `test_secret_manager_with_cross_account_settings` | [configured_sts_credentials_sign_the_secret_request](../../litellm-rust/crates/secrets-aws/tests/secret_manager/configuration.rs) |
| `test_secret_manager_with_irsa_settings` | [configured_sts_credentials_sign_the_secret_request](../../litellm-rust/crates/secrets-aws/tests/secret_manager/configuration.rs) |
| `test_secret_manager_with_custom_sts_endpoint` | [configured_sts_credentials_sign_the_secret_request](../../litellm-rust/crates/secrets-aws/tests/secret_manager/configuration.rs) |
| `test_secret_manager_with_aws_profile` | [configured_profile_credentials_override_static_environment_credentials](../../litellm-rust/crates/secrets-aws/tests/secret_manager/configuration.rs) |
| `test_load_aws_secret_manager_with_settings` | [creation_replicates_only_to_configured_regions](../../litellm-rust/crates/secrets-aws/tests/secret_manager/writes.rs) |
| `test_end_to_end_iam_role_secret_write` | 真实 AWS 账户测试，不是单元测试。离线 STS 签名和机密写入无需账户假设即可覆盖 |

## [tests/litellm_utils_tests/test_hashicorp.py](../../../tests/litellm_utils_tests/test_hashicorp.py)

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_hashicorp_secret_manager_get_secret` | [token_reads_use_vault_headers_and_cache_values](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/reads.rs) |
| `test_hashicorp_secret_manager_write_secret` | [write_and_delete_invalidate_the_read_cache](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_hashicorp_secret_manager_write_secret_with_team_overrides` | [operation_overrides_isolate_cached_targets_and_apply_to_writes_and_deletes](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_hashicorp_secret_manager_delete_secret` | [write_and_delete_invalidate_the_read_cache](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_hashicorp_secret_manager_delete_secret_with_team_overrides` | [operation_overrides_isolate_cached_targets_and_apply_to_writes_and_deletes](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_hashicorp_secret_manager_tls_cert_auth` | [tls_login_posts_the_role_and_uses_the_client_identity](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |
| `test_hashicorp_secret_manager_approle_auth` | [approle_login_uses_namespace_and_reuses_the_token](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |
| `test_hashicorp_custom_mount_and_prefix` | [namespace_mount_and_prefix_are_sanitized_in_the_url](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/reads.rs) |
| `test_hashicorp_get_url_rejects_path_traversal` | [no_auth_and_invalid_names_fail_without_requests](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/configuration.rs) |
| `test_hashicorp_secret_manager_rotate_secret_different_names` | [rotation_applies_timeout_to_each_request](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_hashicorp_secret_manager_rotate_secret_same_name` | [same_name_rotation_keeps_the_replacement](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_hashicorp_secret_manager_rotate_secret_current_not_found` | [missing_old_or_new_value_stops_rotation_before_deletion](../../litellm-rust/crates/secrets-types/tests/rotation.rs) |
| `test_hashicorp_secret_manager_rotate_secret_write_fails` | [provider_failures_stop_rotation_before_retirement](../../litellm-rust/crates/secrets-types/tests/rotation.rs) |
| `test_hashicorp_secret_manager_rotate_secret_with_team_overrides` | [rotation_applies_timeout_to_each_request](../../litellm-rust/crates/secrets-hashicorp/tests/secret_manager/writes.rs) |
| `test_hashicorp_secret_manager_rotate_secret_value_mismatch` | [a_different_replacement_never_deletes_the_current_secret](../../litellm-rust/crates/secrets-types/tests/rotation.rs) |

## [tests/unit/secret_managers/test_cyberark_secret_manager.py](../../tests/unit/secret_managers/test_cyberark_secret_manager.py)（从 tests/litellm_utils_tests/test_cyberark.py 迁移）

| Python 测试 | Rust 覆盖或边界 |
| --- | --- |
| `test_cyberark_write_secret_rejects_yaml_injection` | [unsafe_names_fail_before_http_calls](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/reads.rs) |
| `test_cyberark_ensure_variable_exists_escapes_yaml_metacharacters` | [policy_writes_preserve_yaml_metacharacters_as_one_variable](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/writes.rs) |
| `test_cyberark_write_and_read_secret` | [writes_tolerate_policy_status_and_cache_value](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/writes.rs) |
| `test_cyberark_rotate_secret` | [rotation_stores_the_replacement_and_retains_other_aliases](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/writes.rs) |
| `test_cyberark_rotate_secret_with_new_alias` | [rotation_stores_the_replacement_and_retains_other_aliases](../../litellm-rust/crates/secrets-cyberark/tests/secret_manager/writes.rs) |

## 公共提供商读取边界

`test_public_aws_reads_preserve_coroutines_and_per_call_credentials` 验证惰性协程执行、`asyncio.create_task`、位置和关键字调用、请求载荷，以及按调用的凭据、区域和端点覆盖。`test_public_aws_primary_reads_ignore_operation_overrides_like_python` 保留 Python 对主读取覆盖的忽略行为。Bootstrap 密钥只绕过同步读取，包括原生后端初始化

真实 HTTP 超时会被 AWS 读取吞掉，因为 LiteLLM 的标准 HTTP 处理器会抛出 `litellm.Timeout`；注入 `httpx.TimeoutException` 的测试绕过了该包装。`test_public_aws_read_timeouts_follow_the_python_http_handler` 用延迟响应比较两种实现

Vault 读取保留嵌套覆盖、Python 字符串转换和缓存隔离。CyberArk 复用认证并在其缓存中保留原始机密文本。Python 的共享缓存会在后续读取时对 CyberArk 值进行 JSON 解码，从而破坏带引号的字符串并改变类型。原生行为有意修正了这一损坏，Python 的差异体现在 `test_public_cyberark_reads_reuse_authentication_and_cached_values` 中

Google 首次读取缺失机密时会抛出异常，而缓存中的缺失则返回 `None`。`python_reads_reuse_cached_absence_until_expiry` 和 `python_cached_absence_expires_and_allows_recovery` 保留了这两种结果


## 公共 CyberArk 变更边界

公共写入、删除和轮换保留 Python 方法签名和协程入口点。写入和删除结果保留 Python 的状态/消息字典。不支持的删除会清除共享的原生读取缓存，而不发起提供商请求。认证和写入 HTTP 失败保留 Python 的消息和请求次数，包括在确保策略时被忽略的初始认证失败。兼容 Python 的读取和写入不会对 HTTP 401 重试；原生 Rust 重试策略保持不变

桥接将连接被拒绝的错误与 Python 进行比较，并通过 HTTPX 构建 HTTP 状态消息。其他传输失败和客户端初始化时机仍需要完整的 API 审计；这些检查并不确立完整的错误等价性

`test_public_cyberark_writes_and_deletes_share_the_read_cache` 验证真实的 HTTP 写入，随后是同步和异步的缓存读取以及删除失效。`test_public_cyberark_write_errors_match_python_without_http_retries`、`test_public_cyberark_connection_errors_match_python` 和 `test_cyberark_handler_errors_match_python_after_cached_authentication_is_denied` 将错误结果与 Python 比较。每种变更仍然覆盖缺失扩展的选择

轮换保留了有文档说明的新鲜读取保护。Python 的基础轮换检查由写入填充的缓存，且不比较存储的值，因此成功的响应可能掩盖缺失或错误的替换。`test_public_cyberark_rotation_requires_a_fresh_matching_replacement` 拒绝这两种情况，并验证旧缓存保持完整。`test_public_cyberark_rotation_stops_after_a_failed_write` 保留旧值，并在不发起进一步请求的情况下返回写入错误。Conjur 保留旧的提供商别名，因为其删除 API 不受支持


## 公共 Vault 变更边界

公共 Vault 写入、删除和轮换现在使用目录选择。它们的 Python 签名和协程入口点保持不变。原生操作使用 Vault SDK 请求类型和已认证的客户端，同时保留完整的响应字节供 Python 进行 JSON 转换。这保留了额外的响应字段、键顺序和任意大小的整数。兼容 Python 的写入只进行一次提供商尝试；现有的原生 API 保留其 CAS 恢复行为

`test_public_vault_writes_preserve_complete_responses_and_request_fields` 检查响应信封、嵌套操作设置、载荷和被忽略的标签。`test_public_vault_mutation_http_errors_match_python_without_retry` 比较写入/删除错误字典，包括命名空间 URL 和精确的请求次数。轮换测试比较当前机密失败、有序请求路径、写入失败、验证失败、值不匹配、格式错误的验证结构、同名更新以及尽力而为的旧别名删除。包含 `status: error` 的成功 HTTP 响应会中止轮换并返回原始响应。验证字段在 Python 错误转换之前保持原始 JSON，保留大整数、嵌套值以及整数与浮点类型错误的区别。不支持的扩展选择针对写入、删除和轮换分别检查

`test_public_vault_mutation_timeouts_match_python` 比较特定于操作的超时消息。POST 错误中的耗时是独立测量的，因此测试检查其结构和下界，而不要求两个独立请求具有相同的耗时。特定阶段的 connect/read/write/pool 截止时间以及缓存的 Python 传输配置仍需要更广泛的等价性检查

原生写入保留两项有文档说明的正确性保护。Python 的 `async_write_secret` 不会使读取缓存失效，因此后续读取可能返回成功写入之前的值。`test_public_native_vault_write_invalidates_stale_cached_values` 验证原生公共 API 返回更新后的提供商值。当数据键和描述字段都命名为 `description` 时，Python 还会用描述覆盖机密。`test_public_native_vault_write_rejects_description_overwriting_the_secret` 在任何请求之前拒绝这种冲突。这些修正不改变 Python

原始响应路径尚未确立完整的 Vault API 等价性。SDK 认证载荷解析、参数转换、连接重试行为、非 HTTP 传输错误、轮换期间非标准的 JSON 编码以及轮换期间的配置更改仍在审计中。目录仍仅限 Python


Vault 边界更新通过了 317 个提供商和桥接测试，其中包括 191 个桥接用例。在扩展不可用时，35 个通过，156 个仅原生用例被跳过。七次针对性的变更被编译并使其回归测试失败：剥离响应信封、忽略 HTTP 400 失败、跳过替换相等检查、跳过当前机密检查、陈旧的写入缓存、致命的旧机密删除失败以及忽略写入错误响应。恢复扩展后再次通过。另外五个差分用例在原始 JSON 修正之前复现了有损的大整数错误转换，并在修正之后通过。真实的公共原生读取、写入、删除以及同名/新别名轮换已针对本地 Vault 1.20 通过，使用令牌和 AppRole 认证，并禁止 Python HTTP 构造
