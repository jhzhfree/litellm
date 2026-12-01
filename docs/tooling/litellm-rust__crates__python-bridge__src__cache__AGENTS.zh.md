# 缓存边界

本文件夹负责 Rust 推理如何访问选定的 Python 缓存。缓存算法、存储协议和响应缓存语义属于各自的缓存 crate。

`mod.rs` 向路由暴露缓存边界。`selection.rs` 向 `litellm.rust_bridge.host.cache` 查询当前配置的缓存，并负责路由准入和推理协议的组合。

`python/` 将操作委托给选定的 Python 缓存，自身不发现配置。路由只使用父模块的导出。
