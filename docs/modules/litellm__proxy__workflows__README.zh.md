# 工作流运行跟踪

为基于 LiteLLM 网关构建的代理和自动化工作流提供通用的持久化状态跟踪。

## 问题

像 [shin-builder](https://github.com/BerriAI/shin-builder) 这样的代理会运行多阶段流水线（分类 → 规划 → 实现 → PR）。它们的任务状态和对话历史只存在于内存中 —— 进程重启就会丢失一切。

## 三表设计

```
WorkflowRun      one instance of work (header + materialized status)
WorkflowEvent    append-only state transitions (source of truth for replay)
WorkflowMessage  conversation inbox/outbox (full content, not truncated)
```

**WorkflowEvent 是真实来源。** `WorkflowRun.status` 是在追加事件时自动更新的物化缓存。如果你需要调试某次运行，请重放它的事件。

## API

所有端点都需要有效的 LiteLLM API 密钥（`Authorization: Bearer sk-...`）。

### 运行

```
POST   /v1/workflows/runs                  Create a run
GET    /v1/workflows/runs                  List runs (?workflow_type=&status=)
GET    /v1/workflows/runs/{run_id}         Get run + latest event
PATCH  /v1/workflows/runs/{run_id}         Update status / metadata / output
```

### 事件

```
POST   /v1/workflows/runs/{run_id}/events  Append event (auto-updates run status)
GET    /v1/workflows/runs/{run_id}/events  Full event log (ordered by sequence)
```

### 消息

```
POST   /v1/workflows/runs/{run_id}/messages  Append message
GET    /v1/workflows/runs/{run_id}/messages  Conversation history (ordered by sequence)
```

## 快速开始

```bash
# Create a run
curl -X POST http://localhost:4000/v1/workflows/runs \
  -H "Authorization: Bearer <your-master-key>" \
  -H "Content-Type: application/json" \
  -d '{"workflow_type": "shin-builder", "metadata": {"title": "Fix login bug"}}'

# {"run_id": "abc-123", "session_id": "xyz-456", "status": "pending", ...}

# Mark step started (sets status → running)
curl -X POST http://localhost:4000/v1/workflows/runs/abc-123/events \
  -H "Authorization: Bearer <your-master-key>" \
  -H "Content-Type: application/json" \
  -d '{"event_type": "step.started", "step_name": "grill", "data": {"claude_session_id": "sess-789"}}'

# Store a conversation message
curl -X POST http://localhost:4000/v1/workflows/runs/abc-123/messages \
  -H "Authorization: Bearer <your-master-key>" \
  -H "Content-Type: application/json" \
  -d '{"role": "user", "content": "What is the expected behavior?", "session_id": "sess-789"}'

# Restart recovery: fetch active runs and resume from last event's data.claude_session_id
curl "http://localhost:4000/v1/workflows/runs?status=running,paused&workflow_type=shin-builder" \
  -H "Authorization: Bearer <your-master-key>"
```

## 状态自动更新规则

追加事件时，运行状态会自动更新：

| event_type      | run.status |
|-----------------|------------|
| `step.started`  | `running`  |
| `step.failed`   | `failed`   |
| `hook.waiting`  | `paused`   |
| `hook.received` | `running`  |

工作流完成时，通过 PATCH 显式设置 `status = completed`。

## 关联支出日志

`WorkflowRun.session_id` 会自动生成（UUID）。通过代理发起 completion 时，将它作为 `x-litellm-session-id` 请求头传递：

```python
headers = {"x-litellm-session-id": run.session_id}
```

此后该次运行的所有支出日志条目都会自动打上标记。查询每次运行的成本：

```
POST /ui/spend_logs/view_session_spend_logs?session_id={run.session_id}
```

## 序列号

事件和消息上的序列号由服务端分配（每次运行 `MAX + 1`）。调用方永远不提供它们。即使在并发写入下，这也能保证顺序。

## 从 shin-builder 使用

将内存中的 `tasks.py` 字典替换为对这些端点的调用：

```python
import httpx

class WorkflowRunClient:
    def __init__(self, base_url: str, api_key: str):
        self._client = httpx.AsyncClient(
            base_url=base_url,
            headers={"Authorization": f"Bearer {api_key}"},
        )

    async def create_task(self, title: str, **metadata) -> dict:
        r = await self._client.post("/v1/workflows/runs", json={
            "workflow_type": "shin-builder",
            "metadata": {"title": title, **metadata},
        })
        r.raise_for_status()
        return r.json()

    async def list_active_tasks(self) -> list:
        r = await self._client.get(
            "/v1/workflows/runs",
            params={"workflow_type": "shin-builder", "status": "running,paused"},
        )
        r.raise_for_status()
        return r.json()["runs"]

    async def transition(self, run_id: str, step_name: str, event_type: str, data: dict = None):
        r = await self._client.post(f"/v1/workflows/runs/{run_id}/events", json={
            "event_type": event_type,
            "step_name": step_name,
            "data": data or {},
        })
        r.raise_for_status()

    async def append_message(self, run_id: str, role: str, content: str, session_id: str = None):
        r = await self._client.post(f"/v1/workflows/runs/{run_id}/messages", json={
            "role": role, "content": content, "session_id": session_id,
        })
        r.raise_for_status()
```

启动时，调用 `list_active_tasks()` 恢复进行中的运行。最后一个 `step.started` 事件的 `data.claude_session_id` 会给出 `--resume` ID。
