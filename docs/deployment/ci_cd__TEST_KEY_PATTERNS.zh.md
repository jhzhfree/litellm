# 测试密钥模式标准

AI-SecurityGw 代码库中用于测试/模拟密钥和凭据的标准模式，以避免触发密钥检测。

## GitGuardian 的工作原理

GitGuardian 使用**机器学习和熵分析**，而不仅仅是模式匹配：
- **低熵**值（如 `sk-test`、`postgres`）会被自动忽略
- **高熵**值（看起来像真实密钥）会触发检测
- **上下文感知**检测能理解代码语法，如 `os.environ["KEY"]`

## 推荐的测试密钥模式

### 选项 1：低熵值（最简单）

这些不会触发 GitGuardian 的 ML 检测器：

```python
api_key = "sk-test"
api_key = "sk-mock"
database_password = "postgres"
token = "test123"
```

### 选项 2：带测试前缀的高熵值

如果您需要看起来真实且高熵的测试密钥，请使用以下前缀：

```python
api_key = "sk-test-abc123def456ghi789..."  # OpenAI-style test key
api_key = "sk-mock-1234567890abcdef1234..."  # Mock key
api_key = "sk-fake-xyz789uvw456rst123..."  # Fake key
token = "test-api-key-with-high-entropy"
```

## 已配置的忽略模式

以下模式位于 `.gitguardian.yaml` 中，用于高熵测试密钥：
- `sk-test-*`——OpenAI 风格的测试密钥
- `sk-mock-*`——模拟 API 密钥
- `sk-fake-*`——伪造的 API 密钥
- `test-api-key`——通用测试词元
