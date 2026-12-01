- https://github.com/BerriAI/litellm-docs/blob/main/docs/guides/security_settings.md

- 负责共享的 HTTP 机制，包括不区分大小写的请求头查找、默认值、替换和传输
- 不要选择提供商凭据、OAuth 策略、beta 要求或模型行为
- 应用提供商提供的请求头决策，但不要导入提供商实现
- 保持现有的请求头优先级、重复处理以及无关转发请求头
- 验证可观察的请求行为，而不是辅助函数的结构
