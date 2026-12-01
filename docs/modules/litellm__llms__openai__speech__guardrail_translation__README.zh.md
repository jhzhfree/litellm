# OpenAI 文本转语音防护栏转换处理器

用于处理 OpenAI 文本转语音端点（`/v1/audio/speech`）与防护栏配合工作的处理器。

## 概览

该处理器按以下方式处理文本转语音请求：
1. 从请求中提取输入文本
2. 对输入文本应用防护栏
3. 用经过防护栏处理的文本更新请求
4. 原样返回输出（音频是二进制数据，不是文本）

## 数据格式

### 输入格式

```json
{
  "model": "tts-1",
  "input": "The quick brown fox jumped over the lazy dog.",
  "voice": "alloy",
  "response_format": "mp3",
  "speed": 1.0
}
```

### 输出格式

输出是二进制音频数据（MP3、WAV 等），而不是文本，因此无法对其应用防护栏。

## 用法

当文本转语音端点使用防护栏时，该处理器会被自动发现并应用。

### 示例：在文本转语音中使用防护栏

```bash
curl -X POST 'http://localhost:4000/v1/audio/speech' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "tts-1",
    "input": "The quick brown fox jumped over the lazy dog.",
    "voice": "alloy",
    "guardrails": ["content_moderation"]
}' \
--output speech.mp3
```

防护栏会在文本转语音转换之前应用到输入文本上。

### 示例：在 TTS 输入中屏蔽 PII

```bash
curl -X POST 'http://localhost:4000/v1/audio/speech' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "tts-1",
    "input": "Please call John Doe at john@example.com",
    "voice": "nova",
    "guardrails": ["mask_pii"]
}' \
--output speech.mp3
```

音频会说：“请拨打 [NAME_REDACTED]，邮箱为 [EMAIL_REDACTED]”。

### 示例：TTS 前的内容过滤

```bash
curl -X POST 'http://localhost:4000/v1/audio/speech' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer your-api-key' \
-d '{
    "model": "tts-1-hd",
    "input": "This is the text that will be spoken",
    "voice": "shimmer",
    "guardrails": ["content_filter"]
}' \
--output speech.mp3
```

## 实现细节

### 输入处理

- **字段**：`input`（字符串）
- **处理**：对输入文本应用防护栏
- **结果**：请求中更新后的输入文本

### 输出处理

- **处理**：不适用（音频是二进制数据）
- **结果**：原样返回响应

## 使用场景

1. **PII 保护**：在转换为语音之前移除个人身份信息
2. **内容过滤**：在 TTS 转换之前移除不当内容
3. **合规**：在语音合成之前确保文本符合要求
4. **文本清理**：在音频生成之前清理文本

## 扩展

覆盖以下方法以自定义行为：

- `process_input_messages()`：自定义输入文本的处理方式
- `process_output_response()`：目前是空操作，但如有需要可以覆盖

## 支持的调用类型

- `CallTypes.speech` - 同步文本转语音
- `CallTypes.aspeech` - 异步文本转语音

## 注意事项

- 只有输入文本会由防护栏处理
- 输出处理是空操作，因为音频无法进行文本防护栏处理
- 同步和异步调用类型使用同一个处理器
- 适用于所有 TTS 模型（tts-1、tts-1-hd 等）
- 适用于所有语音选项

## 常见模式

### TTS 前移除 PII

```python
import litellm
from pathlib import Path

speech_file_path = Path(__file__).parent / "speech.mp3"
response = litellm.speech(
    model="tts-1",
    voice="alloy",
    input="Hi, this is John Doe calling from john@company.com",
    guardrails=["mask_pii"],
)
response.stream_to_file(speech_file_path)
# Audio will have PII masked
```

### TTS 前的内容审核

```python
import litellm
from pathlib import Path

speech_file_path = Path(__file__).parent / "speech.mp3"
response = litellm.speech(
    model="tts-1-hd",
    voice="nova",
    input="Your text here",
    guardrails=["content_moderation"],
)
response.stream_to_file(speech_file_path)
```

### 带防护栏的异步 TTS

```python
import litellm
import asyncio
from pathlib import Path

async def generate_speech():
    speech_file_path = Path(__file__).parent / "speech.mp3"
    response = await litellm.aspeech(
        model="tts-1",
        voice="echo",
        input="Text to convert to speech",
        guardrails=["pii_mask"],
    )
    response.stream_to_file(speech_file_path)

asyncio.run(generate_speech())
```
