# OpenAI Realtime 处理器测试

## 重要背景：`additional_headers` 与 `extra_headers`

### 背景

关于向 `websockets.connect()` 传递请求头的正确参数名称曾存在混淆。本 README 记录了解决办法，供后续维护者参考。

### 变更时间线

1. **2025 年 12 月 5 日** - 将 `extra_headers` → `additional_headers`（提交 `8db7f1b8e4`）
2. **2025 年 12 月 18 日** - 再次将 `extra_headers` → `additional_headers`（PR #17950，提交 `9f88d61d10`）
3. **2026 年 1 月 15 日** - 将 `websockets` 从 13.1.0 升级到 15.0.1（提交 `a3cf178e24`，Issue #19089）

### 问题与解决

**`websockets` 库在不同版本之间改变了 API：**

- **websockets < 14.0**：使用 `extra_headers` 参数 ✅
- **websockets >= 14.0**：使用 `additional_headers` 参数 ✅

**LiteLLM 使用 websockets 15.0.1**（依据 `uv.lock`），它要求使用 `additional_headers`。

### 验证

你可以验证正确的参数名称：

```bash
uv run python -c "import websockets; import inspect; print(inspect.signature(websockets.connect))"
```

对于 websockets 15.0.1，这会显示：`additional_headers: 'HeadersLike | None' = None`。

### 当前实现（正确）

```python
# ✅ Correct for websockets 15.0.1+
await websockets.connect(url, additional_headers={
    "Authorization": f"Bearer {api_key}",
    "OpenAI-Beta": "realtime=v1"
})
```

### 影响

这不仅仅是测试修复 —— 这是一个影响了所有实时 API 的**严重 bug**：
- OpenAI realtime
- Azure realtime
- xAI realtime
- 任何透传实时连接

在 websockets 15.0.1 中使用 `extra_headers` 会导致：
```
TypeError: connect() got an unexpected keyword argument 'extra_headers'
```

### 给未来的维护者

如果你看到与请求头参数相关的测试失败：

1. **检查已安装的 websockets 版本：**
   ```bash
   uv run python -c "import websockets; print(websockets.__version__)"
   ```

2. **检查 `uv.lock`** 中锁定的版本

3. **验证正确的参数：**
   - websockets >= 14.0：使用 `additional_headers`
   - websockets < 14.0：使用 `extra_headers`

4. **确保所有文件一致：**
   - `litellm/llms/openai/realtime/handler.py`
   - `litellm/llms/azure/realtime/handler.py`
   - `litellm/llms/custom_httpx/llm_http_handler.py`
   - `litellm/realtime_api/main.py`
   - `litellm/proxy/pass_through_endpoints/pass_through_endpoints.py`

**当前状态（2026 年 2 月）：**
- ✅ websockets 版本：15.0.1
- ✅ 正确参数：`additional_headers`
- ✅ 所有处理器均已更新并可正常工作
