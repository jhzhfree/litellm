# tests/unit

进程内运行。无网络或子进程。`interactions/test_openapi_compliance.py` 读取其旁边的 spec 快照，只有 `interactions-spec-canary` 工作流会传入 `--interactions-spec-url`（注册在 `interactions/conftest.py` 中，因此请在命令行上命名该文件 or 目录）并允许 `ai.google.dev`，以针对 Google 的实时 spec 运行相同的测试

单元测试不得依赖当前时间或执行速度。fixture 使用固定时间戳，依赖时间的行为使用受控时钟。生产代码中偶然的时钟读取是允许的

unix socket 应放在 `socket_dir` 或 `socket_path` fixture 下，绝不要放在 `tmp_path` 下，后者的路径会超过 macOS 104 字节的 AF_UNIX 限制，且只在 Mac 上失败。在自己的 `tempfile` 目录中打开 socket 的代码应在 `socket_tempdir` 下运行

## 好的写法

```python
def test_send_result_same_version_is_identity_passthrough():
    rpc = _rpc(V03_MESSAGE)
    out = normalize_jsonrpc_response(rpc, "0.3", method="message/send")
    assert out is rpc
```

用 `is`，因为 `==` 在副本上也会通过。多个输入：使用参数化
（`test_an_incomplete_reservation_accrues_nothing`，十五个案例，十五个结果）

不要对我们自己的代码使用替身（doubles）

```python
with patch.object(streamer, "_group_by_date") as mock_group, patch.object(streamer, "_send_daily_batch") as mock_send:
    mock_group.return_value = {"2025-01-19": pl.DataFrame({"test": ["data1"]}), "2025-01-20": pl.DataFrame({"test": ["data2"]})}
    streamer.send_batched(pl.DataFrame({"test": ["data"]}), "replace_hourly")
    assert mock_send.call_count == 2
```

如果 `send_batched` 丢弃了每一行，这个测试仍会通过。pydantic 替身出现在 203 个文件中的 12 个，fastapi 在 594 个文件中的 11 个。`tests/test_litellm` 为 59%。例外：计数就是行为
（`test_dual_cache_async_batch_get_cache_coalesces_concurrent_redis_reads`，五十个读取者，`call_count == 1`）

## 放在哪里

`tests/unit/<path>` 镜像 `litellm/<path>`，因此变更的文件按路径选择其测试，而不是通过映射文件。新的单元测试放在这里

`tests/unit` 下的新目录只有在 `.github/workflows/test-unit.yml` 中的某个 shard 命名它后才会在 CI 中运行。
`pytest tests/unit/test_assert_ci_coverage.py` 会检查这一点，因此推送前请运行它

## 让人能读懂的写法

只有在测试共享 arrange 时才使用类
