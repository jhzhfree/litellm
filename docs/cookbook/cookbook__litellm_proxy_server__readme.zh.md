# liteLLM 代理服务器：50+ LLM 模型、错误处理、缓存

### Azure、Llama2、OpenAI、Claude、Hugging Face、Replicate 模型

[![PyPI Version](https://img.shields.io/pypi/v/litellm.svg)](https://pypi.org/project/litellm/)
[![PyPI Version](https://img.shields.io/badge/stable%20version-v0.1.345-blue?color=green&link=https://pypi.org/project/litellm/0.1.1/)](https://pypi.org/project/litellm/0.1.1/)
![Downloads](https://img.shields.io/pypi/dm/litellm)
[![litellm](https://img.shields.io/badge/%20%F0%9F%9A%85%20liteLLM-OpenAI%7CAzure%7CAnthropic%7CPalm%7CCohere%7CReplicate%7CHugging%20Face-blue?color=green)](https://github.com/BerriAI/litellm)

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/DYqQAW?referralCode=t3ukrU)

![4BC6491E-86D0-4833-B061-9F54524B2579](https://github.com/BerriAI/litellm/assets/17561003/f5dd237b-db5e-42e1-b1ac-f05683b1d724)

## liteLLM 代理有什么作用

- 对 50+ LLM 模型发起 `/chat/completions` 请求：**Azure、OpenAI、Replicate、Anthropic、Hugging Face**

  示例：`model` 使用 `claude-2`、`gpt-3.5`、`gpt-4`、`command-nightly`、`stabilityai/stablecode-completion-alpha-3b-4k`

  ```json
  {
    "model": "replicate/llama-2-70b-chat:2c1608e18606fad2812020dc541930f2d0495ce32eee50074220b87300bc16e1",
    "messages": [
      {
        "content": "Hello, whats the weather in San Francisco??",
        "role": "user"
      }
    ]
  }
  ```

- **一致的输入/输出**格式
  - 使用 OpenAI 格式调用所有模型 - `completion(model, messages)`
  - 文本响应始终可在 `['choices'][0]['message']['content']` 获取
- **错误处理**：使用模型回退（如果 `GPT-4` 失败，尝试 `llama2`）
- **日志** - 将请求、响应和错误记录到 `Supabase`、`Posthog`、`Mixpanel`、`Sentry`、`Lunary`、`Athina`、`Helicone`（此处任何受支持的提供商：https://litellm.readthedocs.io/en/latest/advanced/

  **示例：发送到 Supabase 的日志**
  <img width="1015" alt="Screenshot 2023-08-11 at 4 02 46 PM" src="https://github.com/ishaan-jaff/proxy-server/assets/29436595/237557b8-ba09-4917-982c-8f3e1b2c8d08">

- **词元用量与支出** - 跟踪使用的输入 + 补全词元 + 每个模型的支出
- **缓存** - 语义缓存的实现
- **流式与异步支持** - 返回生成器以流式输出文本响应

## API 端点

### `/chat/completions` (POST)

此端点用于为 50+ 受支持的 LLM API 模型生成聊天补全。使用 llama2、GPT-4、Claude2 等

#### 输入

此 API 端点接受原始 JSON 形式的所有输入，并期望以下输入

- `model`（字符串，必填）：用于聊天补全的模型 ID。查看所有支持的模型[此处]: (https://litellm.readthedocs.io/en/latest/supported/)：
  例如 `gpt-3.5-turbo`、`gpt-4`、`claude-2`、`command-nightly`、`stabilityai/stablecode-completion-alpha-3b-4k`
- `messages`（数组，必填）：表示对话上下文的消息列表。每条消息应有 `role`（system、user、assistant 或 function）、`content`（消息文本）和 `name`（用于 function 角色）。
- 其他可选参数：`temperature`、`functions`、`function_call`、`top_p`、`n`、`stream`。查看完整支持输入列表：https://litellm.readthedocs.io/en/latest/input/

#### JSON 请求体示例

对于 claude-2

```json
{
  "model": "claude-2",
  "messages": [
    {
      "content": "Hello, whats the weather in San Francisco??",
      "role": "user"
    }
  ]
}
```

### 向代理服务器发起 API 请求

```python
import requests
import json

# TODO: use your URL
url = "http://localhost:5000/chat/completions"

payload = json.dumps({
  "model": "gpt-3.5-turbo",
  "messages": [
    {
      "content": "Hello, whats the weather in San Francisco??",
      "role": "user"
    }
  ]
})
headers = {
  'Content-Type': 'application/json'
}
response = requests.request("POST", url, headers=headers, data=payload)
print(response.text)

```

### 输出 [响应格式]

服务器的响应格式如下。
服务器的所有响应都按以下格式返回（对所有 LLM 模型）。有关输出的更多信息：https://litellm.readthedocs.io/en/latest/output/

```json
{
  "choices": [
    {
      "finish_reason": "stop",
      "index": 0,
      "message": {
        "content": "I'm sorry, but I don't have the capability to provide real-time weather information. However, you can easily check the weather in San Francisco by searching online or using a weather app on your phone.",
        "role": "assistant"
      }
    }
  ],
  "created": 1691790381,
  "id": "chatcmpl-7mUFZlOEgdohHRDx2UpYPRTejirzb",
  "model": "gpt-3.5-turbo-0613",
  "object": "chat.completion",
  "usage": {
    "completion_tokens": 41,
    "prompt_tokens": 16,
    "total_tokens": 57
  }
}
```

## 安装与使用

### 本地运行

1. 将 liteLLM 仓库克隆到本地机器：
   ```
   git clone https://github.com/BerriAI/liteLLM-proxy
   ```
2. 使用 pip 安装所需的依赖
   ```
   pip install -r requirements.txt
   ```
3. 设置你的 LLM API 密钥
   ```
   os.environ['OPENAI_API_KEY]` = "YOUR_API_KEY"
   or
   set OPENAI_API_KEY in your .env file
   ```
4. 运行服务器：
   ```
   python main.py
   ```

## 部署

1. 快速开始：在 Railway 上部署

   [![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/template/DYqQAW?referralCode=t3ukrU)

2. `GCP`、`AWS`、`Azure`
   本项目包含一个 `Dockerfile`，允许你在提供商平台上构建和部署 Docker 项目

# 支持 / 与创始人交流

- [我们的日历 👋](https://calendly.com/d/4mp-gd3-k5k/berriai-1-1-onboarding-litellm-hosted-version)
- [社区 Discord 💭](https://discord.gg/wuPM9dRgDw)
- 我们的邮箱 ✉️ ishaan@berri.ai / krrish@berri.ai

## 路线图

- [ ] 支持托管数据库（例如 Supabase）
- [ ] 轻松地将数据发送到 posthog 和 sentry 等平台
- [ ] 为项目支出日志添加热缓存 - 支持快速检查用户 + 项目限制
- [ ] 实现基于用户的限流
- [ ] 每个项目的支出控制 - 暴露密钥创建端点
- [ ] 需要存储一个密钥数据库 -> 将创建的密钥映射到其别名（即项目名称）
- [ ] 轻松添加新模型作为备份 / 作为入口点（将其添加到可用模型列表中）
