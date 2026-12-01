这些是代理专用的文件级类型。

对于预期会在整个代理中使用的类型，请放在 `litellm/types/proxy/` 中；对于数据库表模型，请放在 `litellm/models/` 中。不要向 `litellm/proxy/_types.py` 添加新类型，因为 SDK 代码在不依赖代理的情况下无法从那里导入
