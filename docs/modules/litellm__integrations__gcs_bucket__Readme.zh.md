# LiteLLM 网关上的 GCS（Google Cloud Storage）Bucket 日志

本文件夹包含适用于 LiteLLM 网关的 GCS Bucket 日志集成。

## 文件夹结构

- `gcs_bucket.py`：这是处理向 GCS Bucket 写入失败/成功日志的主文件
- `gcs_bucket_base.py`：该文件包含 GCSBucketBase 类，负责 GCS Buckets 的认证

## 延伸阅读
- [在 LiteLLM Proxy（网关）上配置 GCS Bucket 日志的文档](https://docs.litellm.ai/docs/observability/gcs_bucket_integration)
- [关于使用 GCS 进行基于密钥 / 团队日志记录的文档](https://docs.litellm.ai/docs/proxy/team_logging)
