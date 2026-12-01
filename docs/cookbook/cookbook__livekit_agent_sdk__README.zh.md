# 使用 LiteLLM 网关的 LiveKit 语音代理

一个简单示例，展示如何将 LiveKit 的 xAI 实时插件与作为代理的 LiteLLM 一起使用。这让你无需更改代码即可在 xAI、OpenAI 和 Azure 实时 API 之间切换。

## 快速开始

### 1. 安装依赖

```bash
pip install livekit-agents[xai] websockets
```

### 2. 启动 LiteLLM 代理

```bash
# With xAI
export XAI_API_KEY="your-xai-key"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
litellm --config config.yaml --port 4000
```

### 3. 运行语音代理

```bash
export LITELLM_API_KEY="$LITELLM_MASTER_KEY"
python main.py
```

输入你的消息，即可获得来自 Grok 的语音回复！

## 配置

如有需要，设置这些环境变量：

```bash
export LITELLM_PROXY_URL="http://localhost:4000"
export LITELLM_API_KEY="$LITELLM_MASTER_KEY"
export LITELLM_MODEL="grok-voice-agent"
```

或者使用默认值 —— 默认连接到 `http://localhost:4000`。

## 示例配置文件

创建一个包含实时模型的 `config.yaml`：

```yaml
model_list:
  - model_name: grok-voice-agent
    litellm_params:
      model: xai/grok-2-vision-1212
      api_key: os.environ/XAI_API_KEY
    model_info:
      mode: realtime

  - model_name: openai-voice-agent
    litellm_params:
      model: gpt-4o-realtime-preview
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      mode: realtime

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

然后启动：`litellm --config config.yaml --port 4000`

## 工作原理

LiveKit 的 xAI 插件通过设置 `base_url` 经 LiteLLM 代理连接：

```python
from livekit.plugins import xai

model = xai.realtime.RealtimeModel(
    voice="ara",
    api_key=os.environ["LITELLM_MASTER_KEY"],
    base_url="http://localhost:4000", # Point to LiteLLM
)
```

## 切换提供商

只需更改配置中的模型 —— 无需修改代码：

**xAI Grok：**
```yaml
model: xai/grok-2-vision-1212
```

**OpenAI：**
```yaml
model: gpt-4o-realtime-preview
```

**Azure OpenAI：**
```yaml
model: azure/gpt-4o-realtime-preview
api_base: https://your-endpoint.openai.azure.com/
```

## 为什么使用 LiteLLM？

- ✅ **切换提供商**无需更改代理代码
- ✅ 跨所有语音会话的**成本追踪**
- ✅ **限流**和预算
- ✅ 跨多个 API 密钥的**负载均衡**
- ✅ 到备用模型的**回退**

## 了解更多

- [LiveKit xAI Realtime Tutorial](/docs/tutorials/livekit_xai_realtime)
- [xAI Realtime Docs](/docs/providers/xai_realtime)
- [LiveKit Agents Documentation](https://docs.livekit.io/agents/)
- [LiteLLM Realtime API](/docs/realtime)
