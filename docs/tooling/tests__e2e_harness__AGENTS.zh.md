# e2e harness 测试

这些测试针对 `tests/e2e/` 下的 harness（传输层、客户端、fixture 捆绑和重放边界、IdP 启动器、覆盖率收集器、JUnit 属性和 Claude Code 驱动器），而不是针对产品。它们位于 `tests/e2e/` 之外，因为 Buildkite 的 e2e 运行会将该文件夹复制到 runner 镜像并运行其中的每个测试，因此放在那里的 harness 测试会在夜间统计中被算作产品测试。这里的一切都不需要代理、提供商密钥或网络

目录布局与 `tests/e2e/` 对应：`test_e2e_http.py` 覆盖 `tests/e2e/e2e_http.py`，`logging/test_datadog_reader.py` 覆盖 `tests/e2e/logging/datadog_reader.py`，`claude_code/` 覆盖驱动器、构建器和探针，`cli_harness/` 覆盖版本解析器、CLI 环境锁定和限流器，`codex/` 覆盖 Codex 驱动器如何读取 CLI 的 JSONL 事件以及线程 rollout 文件中的压缩。新增 harness 测试时，请放在与其覆盖模块的套件文件夹相对应的目录下

从仓库根目录运行它们。`e2e_config` 在导入时读取 `AI_SECURITYGW_MASTER_KEY`，任何值都可以，CI lane 会设置一个假值：

```bash
AI_SECURITYGW_MASTER_KEY=sk-harness uv run pytest tests/e2e_harness
```

此处的 `pytest.ini` 将 `tests/e2e` 以及被测模块所在的套件文件夹加入路径，因此导入方式与套件内部完全一致（`from e2e_http import ...`、`from batch_cleanup import ...`）。`claude_code/test_request_determinism.py` 会驱动真实的 `claude` CLI。未安装该 CLI 时，用 `-m "not cli_determinism"` 取消选择它

规则：不要使用 `e2e` 标记，也不要使用 `@meta`，因为这里没有任何测试会驱动代理。只有在测试证明收集器或 JUnit 属性读取了它时才使用 `@pytest.mark.covers`。输入通过参数或环境变量提供（通过 pytest 的 `monkeypatch` fixture 设置环境变量可以，但打补丁函数、类或模块不可以）。类型检查标准与套件相同，`make lint-e2e-basedpyright` 覆盖此文件夹且要求零错误。禁止原始 HTTP 客户端的规定（`tests/code_coverage_tests/check_e2e_no_raw_requests.py`）同样适用于这里

CI：当 `tests/e2e/` 下除 `ui/` 之外的任何内容或 `tests/e2e_harness/` 发生变化时，`.github/workflows/test-linting.yml` 中的 `python` job 会在安装 `claude` CLI 的情况下运行此文件夹。它还会使用 `--noconftest -o addopts= -o "pythonpath=tests/e2e tests/e2e_harness" -p no:rerunfailures` 运行 `tests/code_coverage_tests/test_provider_replay_harness.py` 和 `tests/code_coverage_tests/test_provider_cache.py`；重放测试会从 `test_provider_edge.py` 导入辅助函数
