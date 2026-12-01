# 规则

- 在 Bedrock 的 chat、Messages 和音频转录适配器之间共享：Converse 和 InvokeModel 路径、调用指标键以及 Converse 响应 body
- Converse 响应是部分投影。未读取的块解码为 `ConverseContentBlock::Other`，以便适配器可以拒绝它们

# 参考

- https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_Converse.html
- https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_InvokeModel.html
- https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_InvokeModelWithResponseStream.html
