# A2A 协议护栏转换处理器

用于处理带有护栏的 A2A（Agent-to-Agent）协议消息的处理器。

## 概览

该处理器通过以下方式处理 A2A JSON-RPC 2.0 输入/输出：

1. 从消息部件中提取文本（`kind: "text"`）
2. 对文本内容应用护栏
3. 将经过护栏处理的文本映射回原始结构

## A2A 协议格式

### 输入格式（JSON-RPC 2.0）

```json
{
  "jsonrpc": "2.0",
  "id": "request-id",
  "method": "message/send",
  "params": {
    "message": {
      "kind": "message",
      "messageId": "...",
      "role": "user",
      "parts": [
        {"kind": "text", "text": "Hello, my SSN is 123-45-6789"}
      ]
    },
    "metadata": {
      "guardrails": ["block-ssn"]
    }
  }
}
```

### 输出格式

该处理器支持多种 A2A 响应格式：

**直接消息：**

```json
{
  "result": {
    "kind": "message",
    "parts": [{"kind": "text", "text": "Response text"}]
  }
}
```

**嵌套消息：**

```json
{
  "result": {
    "message": {
      "parts": [{"kind": "text", "text": "Response text"}]
    }
  }
}
```

**带 artifacts 的任务：**

```json
{
  "result": {
    "kind": "task",
    "artifacts": [
      {"parts": [{"kind": "text", "text": "Artifact text"}]}
    ]
  }
}
```

**带状态消息的任务：**

```json
{
  "result": {
    "kind": "task",
    "status": {
      "message": {
        "parts": [{"kind": "text", "text": "Status message"}]
      }
    }
  }
}
```

**流式 artifact-update：**

```json
{
  "result": {
    "kind": "artifact-update",
    "artifact": {
      "parts": [{"kind": "text", "text": "Streaming text"}]
    }
  }
}
```

## 用法

当护栏与 A2A 端点一起使用时，该处理器会被自动发现并应用。

### 通过 LiteLLM 代理

```bash
curl -X POST 'http://localhost:4000/a2a/my-agent' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
  "jsonrpc": "2.0",
  "id": "1",
  "method": "message/send",
  "params": {
    "message": {
      "kind": "message",
      "messageId": "msg-1",
      "role": "user",
      "parts": [{"kind": "text", "text": "Hello, my SSN is 123-45-6789"}]
    },
    "metadata": {
      "guardrails": ["block-ssn"]
    }
  }
}'
```

### 指定护栏

可以通过 A2A 请求中的 `metadata.guardrails` 字段指定护栏：

```json
{
  "params": {
    "message": {...},
    "metadata": {
      "guardrails": ["block-ssn", "pii-filter"]
    }
  }
}
```

## 扩展

覆盖以下方法可自定义行为：

- `_extract_texts_from_result()`：从 A2A 响应中自定义文本提取
- `_extract_texts_from_parts()`：从消息部件中自定义文本提取
- `_apply_text_to_path()`：自定义应用经过护栏处理的文本

## 调用类型

该处理器注册用于：

- `CallTypes.send_message`：同步 A2A 消息发送
- `CallTypes.asend_message`：异步 A2A 消息发送
