提供商测试共用的 VCR 文档。

测试文件的名称即 LLM 提供商的名称 —— 例如 `test_openai.py` 对应 OpenAI。

## 基于 Redis 的 VCR 缓存

本目录中的每个测试都通过 `conftest.py` 自动加上 `@pytest.mark.vcr` 装饰器。测试首次运行时会访问真实提供商，并将 HTTP 交互记录到 Redis 中的 `litellm:vcr:cassette:<test_id>` 下。此后 24 小时内的每次运行都从 Redis 回放，不触网。24 小时 TTL 意味着每天首次运行都会重新录制，从而让上游 API 的变化在一天内显现。

持久化器、请求头清理和仅保留 2xx 的过滤定义在 `tests/_vcr_redis_persister.py` 中。已经使用 `respx` 的文件（它 patch 了 vcrpy 所 patch 的同一个 httpx transport）被排除在自动标记之外 —— 参见 `conftest.py` 中的 `_RESPX_CONFLICTING_FILES`。

对 `localhost`、`127.0.0.1` 或 `0.0.0.0` 的请求永远不会被录制或回放（`vcr_config_dict()` 中的 `ignore_localhost`）：测试进程自己在临时端口上启动的服务器不是提供商，为它录制的条目会针对之后恰好落在该端口上的测试进行回放。

同一个 VCR 缓存也被其他访问真实提供商 API 的测试目录使用。可复用的 conftest 管道位于 `tests/_vcr_conftest_common.py`，并接入以下目录：

- `tests/audio_tests/`
- `tests/batches_tests/`
- `tests/guardrails_tests/`
- `tests/image_gen_tests/`
- `tests/litellm_utils_tests/`
- `tests/local_testing/`（涵盖 `local_testing_part1`、`local_testing_part2`、`litellm_router_testing`、`litellm_assistants_api_testing`、`langfuse_logging_unit_tests`）
- `tests/logging_callback_tests/`
- `tests/pass_through_unit_tests/`
- `tests/router_unit_tests/`
- `tests/unified_google_tests/`

在 Docker 中运行 LiteLLM 代理的测试目录（例如 `build_and_test`、`proxy_logging_guardrails_model_info_tests`、`proxy_store_model_in_db_tests`）有意不包含在内：VCR.py patch 的是进程内的 httpx transport，因此无法拦截源自 Docker 容器内部的 LLM 调用。

### 所需环境

`CASSETTE_REDIS_URL` —— 与应用 Redis（`REDIS_URL`/`REDIS_HOST`）分离的独立 Redis 实例，以免测试磁带被代理测试清除。提供商凭据（`ANTHROPIC_API_KEY`、`OPENAI_API_KEY`、`AWS_*` 等）仅在缓存未命中（每日重新录制）时需要，回放时不需要。

### 清除缓存

如果希望下一次运行立即重新录制，而不等待 24 小时 TTL：

```bash
make test-llm-translation-flush-vcr-cache
```

### 禁用 VCR

完全跳过缓存（每次调用都访问真实服务，且不录制）：

```bash
LITELLM_VCR_DISABLE=1 uv run pytest tests/audio_tests/test_<file>.py
```
