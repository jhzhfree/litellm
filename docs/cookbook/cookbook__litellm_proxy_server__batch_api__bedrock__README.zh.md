# Bedrock 批量端点

当批量创建、检索和取消请求必须使用自定义 Bedrock 控制平面端点时，在部署上设置 `aws_bedrock_control_plane_endpoint`。代理会针对配置的 URL 对这些请求签名。没有此设置时，批量请求使用标准的区域 Bedrock 端点

```yaml
model_list:
  - model_name: bedrock-batch
    litellm_params:
      model: bedrock/us.anthropic.claude-haiku-4-5-20251001-v1:0
      aws_region_name: us-east-1
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
      aws_batch_role_arn: os.environ/AWS_BATCH_ROLE_ARN
      s3_output_bucket_name: os.environ/AWS_S3_OUTPUT_BUCKET_NAME
      aws_bedrock_control_plane_endpoint: os.environ/BEDROCK_CONTROL_PLANE_ENDPOINT
```

将 `BEDROCK_CONTROL_PLANE_ENDPOINT` 设置为你的 Bedrock 控制平面 VPC 端点或兼容网关的基础 URL，不要包含 `/model-invocation-job`。代理会添加操作路径。该端点必须能从代理访问，并且配置的 AWS 区域必须与该端点的签名区域一致

`api_base` 和 `aws_bedrock_runtime_endpoint` 分别配置运行时推理。它们不会覆盖批量控制平面端点。`s3_endpoint_url` 单独配置 S3 文件访问

控制平面设置属于部署配置。在 API 请求体中发送 `aws_bedrock_control_plane_endpoint` 会被拒绝。不存在自动的 `AWS_BEDROCK_CONTROL_PLANE_ENDPOINT` 环境变量回退，因此请如上所示显式引用所需环境变量

使用此配置启动代理，并将 `LITELLM_API_BASE` 设置为其 URL。将 `BEDROCK_BATCH_INPUT_URI` 设置为 S3 中批量服务角色能够读取的有效输入 JSONL 文件

```bash
curl -sS "$LITELLM_API_BASE/v1/batches" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d "{\"model\":\"bedrock-batch\",\"input_file_id\":\"$BEDROCK_BATCH_INPUT_URI\",\"endpoint\":\"/v1/chat/completions\",\"completion_window\":\"24h\"}"
```

使用返回的 `id` 作为 `BATCH_ID`，通过该部署配置的端点检索或取消同一个任务

```bash
curl -sS "$LITELLM_API_BASE/v1/batches/$BATCH_ID?model=bedrock-batch" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"

curl -sS -X POST "$LITELLM_API_BASE/v1/batches/$BATCH_ID/cancel?model=bedrock-batch" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```
