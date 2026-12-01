`litellm-router` 为 Python 的 `litellm.Router` 中的模型列表设置和部署查找部分提供脚手架。`Router::from_config(&config, &env)` 将配置的公开名称映射到提供商部署，并从 `litellm_settings` 和每个部署中读取 `drop_params`，通过 `env` 解析 `os.environ/NAME` 值。编程式调用方可以将 `(String, Deployment)` 项收集到 `Router` 中

查找是精确匹配，未知名称返回 `None`。此提取保留了网关的既有行为：公开名称重复时，最后一项获胜。每个模型组的多个部署、路由策略、重试、冷却和回退尚未实现

路由器拥有部署配置和选择。网关处理 HTTP 错误和响应，而 `inference-<fmt>` crate 执行提供商调用并解析凭据
