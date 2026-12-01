# LiteLLM 中的缓存

LiteLLM 支持多种缓存机制。这让用户可以针对自己的用例选择最合适的缓存方案。

支持以下缓存机制：

1. **RedisCache**
2. **RedisSemanticCache**
3. **QdrantSemanticCache**
4. **InMemoryCache**
5. **S3Cache**
6. **AzureBlobCache**
7. **DualCache**（同时更新 Redis 和内存缓存）

## 目录结构

```
litellm/caching/
├── base_cache.py
├── caching.py
├── caching_handler.py
├── dual_cache.py
├── in_memory_cache.py
├── qdrant_semantic_cache.py
├── redis_cache.py
├── redis_semantic_cache.py
├── s3_cache.py
```

## 文档
- [Caching on LiteLLM Gateway](https://docs.litellm.ai/docs/proxy/caching)
- [Caching on LiteLLM Python](https://docs.litellm.ai/docs/caching/all_caches)
