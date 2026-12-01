# 适用于 VS Code 的 LiteLLM

在 VS Code 中与你的 [LiteLLM AI 网关](https://docs.litellm.ai)所暴露的每个模型进行聊天。该扩展将 LiteLLM 注册为一个语言模型提供商，因此网关中的模型会出现在聊天模型选择器中，与内置模型并列，并带有网关为每个模型上报的价格和推理强度控制项

## 你会得到什么

模型列表来自网关的 `GET /model_group/info` 端点，并按你配置的虚拟密钥限定范围，因此选择器中显示的正是该密钥可用的聊天模型。每个模型在选择器和语言模型编辑器中都带有每百万词元的输入和输出价格，其上下文限制同样来自网关，因此 VS Code 能正确调整提示词大小。如果某个模型的网关条目列出了 `supported_reasoning_efforts`，它会在选择器的 Configure Model 菜单中获得一个 Reasoning Effort 子菜单，所选强度会作为 `reasoning_effort` 发送到对该模型的每一次请求中。请求会以流式聊天补全的形式发往网关的 `POST /v1/chat/completions`，工具和图像会原样透传，因此路由、回退、护栏和支出跟踪都会照常生效

## 设置

1. 安装扩展
2. 从命令面板运行 `Chat: Manage Language Models` 并选择 `LiteLLM`
3. 输入连接名称、网关 URL（例如 `https://litellm.example.com`）以及一个 LiteLLM 虚拟密钥。该密钥存储在 VS Code 的机密存储中
4. 打开聊天模型选择器。网关的聊天模型会列在你选择的名称下，每个都带有价格

用另一个名称再次添加同一提供商即可访问第二个网关或第二个密钥。网关的模型列表发生变化后，运行 `LiteLLM: Refresh Models`。要更改现有连接的密钥或删除它，请在语言模型编辑器中该行的齿轮菜单里操作（`Update API Key`、`Delete`）；要更改 URL，请在同一菜单中通过 `Open in Language Models (JSON)` 打开其条目。如果存储的密钥丢失，编辑器会在该连接旁显示一行 `missing its API key`，直到你更新密钥为止

## 要求

VS Code 1.115 或更高版本，以及该密钥可以访问的 LiteLLM AI 网关。该密钥至少需要有权访问一个模式为 `chat` 的模型组

## 开发

```
npm ci
npm run typecheck
npm test
npm run package
```

`npm run package` 会生成一个 `.vsix`，你可以用 `code --install-extension litellm-vscode-<version>.vsix` 安装它
