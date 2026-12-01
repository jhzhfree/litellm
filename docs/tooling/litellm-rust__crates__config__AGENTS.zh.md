## Redis 设置

- 本 crate 只负责反序列化 YAML。`RedisSettings` 是原始的 `coordination_redis` 或 `cache_params` 映射，`CacheSettings` 用于区分 `type: redis` 缓存与其他缓存。按照 `litellm/_redis.py` 的方式读取这些映射属于 `gateway/src/redis` 的职责，而将合并后的 kwargs 转换为 `Resolution` 属于 `redis-resolve` 的职责
