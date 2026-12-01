# 规则

- 复用 Anthropic Messages 的塑形、推理转换和历史清理
- 使用腾讯的凭据和端点，并去除计费系统区块
- 接受根路径、带版本的 base、chat 端点或完整的 Messages 端点

# 参考

- Python 对应实现 `litellm/llms/tencent/messages/transformation.py`
- https://www.tencentcloud.com/document/product/1300/80632
- https://cloud.tencent.com/document/product/1823/132246
