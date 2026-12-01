# Tests

调用另一端没有任何内容：`tests/unit`。我们启动代理并编写上游脚本：
`tests/integration`。使用真实凭据调用他人服务：`tests/e2e`。测试该测试框架本身、
完全不使用代理：`tests/e2e_harness`。如果两者都符合，请拆分。

## What good looks like

当名称中的断言被破坏时必须变红。请证明这一点：修改行为后变红，恢复后变绿。将
该修改记录在 PR 正文中。

```python
def test_custom_price_is_reported_and_charged(gateway: Gateway) -> None:
    with gateway.scenario() as scenario:
        model = scenario.model(input_cost_per_token=0.001, output_cost_per_token=0.002)
        response = gateway.request("POST", "/v1/chat/completions", {"model": model, "messages": [{"role": "user", "content": "price control"}]})
        assert response.status_code == 200, response.text
        assert float(response.headers["x-litellm-response-cost"]) == pytest.approx(20 * 0.001 + 20 * 0.002)
```

费率写在测试中，期望值手工计算，只调用一次，并在断言中包含 `response.text`

断言完整值。遍历 `expected_body.items()`（`test_responses_api_request_body.py`）无法
发现多余键。这正是 `stream_options.include_usage` 的形状（#19777、#28553）。

linter 能捕获无断言、mock 回显和凭据跳过。它看不到位于 `if` 之后的断言
（以 `pytest.fail` 结束的轮询是可以的）、调用周围的 `except Exception`
（`test_router.py`：`except Exception as e: print(f"FAILED TEST")`），或笼统的 `--reruns`

## Where it goes

断言所依赖的内容放在测试中，其他内容放在 conftest 中。三层目录之外的 fixture 中的费率
会让失败的断言难以理解。请扩展已经覆盖该行为的文件

## Writing it so a human can read it

名称应说明破坏了什么：`test_send_batched_with_valid_data` 什么也没说明。构建、一次调用、断言应在同一
屏内完成。辅助函数按其返回值命名，例如 `_pii_prompt(marker, email)`，而非 `_setup()`。上下文放在
断言消息中，而不是注释中。
