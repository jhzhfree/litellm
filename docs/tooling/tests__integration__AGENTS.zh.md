# tests/integration

真实的代理、Postgres、Redis 和脚本化的上游服务。`README.md` 中有分片和 CI 接线说明。

## 什么样的写法是好的

根目录下的示例就来自这里。支出记录是异步落库的：要轮询，绝不要 sleep。

```python
rows = eventually(
    lambda: read_rows('SELECT spend FROM "AI-SecurityGw_SpendLogs" WHERE request_id=%s', (body["id"],)),
    lambda values: len(values) == 1,
    seconds=70,
)
assert float(rows[0]["spend"]) == pytest.approx(10 * 0.001 + 5 * 0.0001 + 7 * 0.002 + 4 * 0.002)
```

`sleep(3)` 在慢速 runner 上会失败，而且会拖累每一个快速的 runner。在上游处理器中断言出站的请求体。泄漏的字段从响应中是看不见的。`monkeypatch.setenv` 可以。在全栈测试中 patch 我们自己的函数则不行。

## 文件放在哪里

按用户会叫出的领域命名：`pricing`、`spend`、`routing`、`mcp`。文件只需位于 `run.py` 中某个 `GROUPS` 条目所选的目录下。新测试没有清单文件，也没有 `covers` 标记。测试暴露出的产品 bug，应在测试体顶部写 `pytest.skip("BUG: <symptom>")`，而不是在测试里绕过它，也不是删除它。不需要网络、代理、数据库或 Redis 的测试放在 `tests/unit`。

CircleCI 的集成分组会运行这里除 OCI 和 sandbox 测试（没有任何 CI 运行它们）以及 `run.py` 中 `GITHUB_FILES` 所列文件之外的所有文件。`test-integration.yml` 在 GitHub Actions 上通过同一个 `run_integration.sh` 运行相同的分组：主分支上太平洋时间周一至周六早 8 点到晚 8 点之间每三小时一次，以及在有人添加 `run-ci` 标签的 PR 上。两者都不会在每个 PR 上运行，因此这里的新文件首先会在其 PR 合并后于主分支运行，或者如果 PR 获得 `run-ci` 标签则更早。仅仅因为希望文件在合并前运行就去改 CI，是没有道理的；为它新建一个专用 workflow 和共享分片是同一个错误。写好文件，不要动 `GITHUB_FILES` 和任何 workflow，并告诉用户它首先在主分支运行。`GITHUB_FILES` 只用于那些需要 CircleCI 分组无法提供的条件的文件，例如 `image-scan.yml` 构建的镜像，或 CircleCI 的 `roi-database` job 为 `test_roi_observed.py` 提供的普通 pytest 运行。只有在这种情况下才在那里添加文件，同时添加其专用 job，并在 `.github/scripts/assert_ci_coverage.py` 的 `DEDICATED_INTEGRATION_WORKFLOWS` 中列出新的专用 GitHub workflow 及其所拥有的目录。如果这里的某个文件被 GitHub workflow 运行却不在 `GITHUB_FILES` 中且该 workflow 不拥有其目录，`ci-coverage` 检查会使其失败（#46780）。

## 会启动代理的 Fixture

将它们的作用域限定为模块或类，或者用 `xdist_group` 标记将某个 session 级 fixture 固定到单个 worker，就像 `mcp/test_mcp_llm_endpoints.py` 中的 `_llm_gateway` 那样，并通过参数请求它们，绝不要通过 `request.getfixturevalue`。测试框架会将请求同一组模块或类 fixture 的测试放到同一个 xdist worker 上，因此它们共享的代理在该 worker 上只启动一次，并在该 worker 转向另一个文件时停止。如果某个测试比邻近测试多请求一个这样的 fixture，它会被分到自己的组，并可能在另一个 worker 上再次启动代理，因此请在共享同一代理的测试之间保持该组一致。未固定的 session fixture 会在每个运行其测试的 worker 上启动一份副本，并一直保持到节点结束，而这些副本曾让 CircleCI 的 integration-extensions 节点内存耗尽。
