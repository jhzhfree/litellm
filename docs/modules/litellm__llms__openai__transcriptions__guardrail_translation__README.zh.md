# OpenAI Audio Transcription Guardrail Translation Handler

用于处理带有护栏的 OpenAI 音频转录端点（`/v1/audio/transcriptions`）的处理器。

## Overview

此处理器通过以下方式处理音频转录响应：
1. 对转录后的文本输出应用护栏
2. 原样返回输入（因为输入是音频文件，而不是文本）

## Data Format

### Input Format

输入是音频文件，无法应用护栏（它是二进制数据，而不是文本）。

```json
{
  "model": "whisper-1",
  "file": "<audio file>",
  "response_format": "json",
  "language": "en"
}
```

### Output Format

```json
{
  "text": "This is the transcribed text from the audio file."
}
```

或带有其他元数据：

```json
{
  "text": "This is the transcribed text from the audio file.",
  "duration": 3.5,
  "language": "en"
}
```

## Usage

当音频转录端点使用护栏时，会自动发现并应用此处理器。

### Example: Using Guardrails with Audio Transcription

```bash
curl -X POST 'http://localhost:4000/v1/audio/transcriptions' \
-H 'Authorization: Bearer your-api-key' \
-F 'file=@audio.mp3' \
-F 'model=whisper-1' \
-F 'guardrails=["pii_mask"]'
```

护栏仅应用于**输出**的转录文本。

### Example: PII Masking in Transcribed Text

```bash
curl -X POST 'http://localhost:4000/v1/audio/transcriptions' \
-H 'Authorization: Bearer your-api-key' \
-F 'file=@meeting_recording.mp3' \
-F 'model=whisper-1' \
-F 'guardrails=["mask_pii"]' \
-F 'response_format=json'
```

如果音频包含：“My name is John Doe and my email is john@example.com”

转录输出将是：“My name is [NAME_REDACTED] and my email is [EMAIL_REDACTED]”

### Example: Content Moderation on Transcriptions

```bash
curl -X POST 'http://localhost:4000/v1/audio/transcriptions' \
-H 'Authorization: Bearer your-api-key' \
-F 'file=@audio.wav' \
-F 'model=whisper-1' \
-F 'guardrails=["content_moderation"]'
```

## Implementation Details

### Input Processing

- **状态**：不适用
- **原因**：输入是音频文件（二进制数据），不是文本
- **结果**：请求数据原样返回

### Output Processing

- **字段**：`text`（字符串）
- **处理**：对转录文本应用护栏
- **结果**：响应中更新后的文本

## Use Cases

1. **PII 保护**：自动对转录内容中的个人身份信息进行脱敏
2. **内容过滤**：移除或标记转录音频中的不当内容
3. **合规**：确保转录内容满足监管要求
4. **数据净化**：在存储或进一步处理前清理转录内容

## Extension

重写这些方法可自定义行为：

- `process_output_response()`：自定义转录文本的处理方式
- `process_input_messages()`：当前为空操作，但必要时可重写

## Supported Call Types

- `CallTypes.transcription` - 同步音频转录
- `CallTypes.atranscription` - 异步音频转录

## Notes

- 输入处理为空操作，因为音频文件无法应用文本护栏
- 仅处理转录后的文本输出
- 护栏在转录完成后应用
- 同步和异步调用类型均使用同一处理器
- 适用于所有 Whisper 模型和响应格式

## Common Patterns

### Transcribe and Redact PII

```python
import litellm

response = litellm.transcription(
    model="whisper-1",
    file=open("interview.mp3", "rb"),
    guardrails=["mask_pii"],
)

# response.text will have PII redacted
print(response.text)
```

### Async Transcription with Guardrails

```python
import litellm
import asyncio

async def transcribe_with_guardrails():
    response = await litellm.atranscription(
        model="whisper-1",
        file=open("audio.mp3", "rb"),
        guardrails=["content_filter"],
    )
    return response.text

text = asyncio.run(transcribe_with_guardrails())
```
