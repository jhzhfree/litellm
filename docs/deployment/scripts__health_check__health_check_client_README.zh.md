# AI-SecurityGw 健康检查客户端

一款健康检查工具，用于测试 AI-SecurityGw 代理上配置的所有模型。它使用 completion/embedding 请求测试每个模型，并报告健康状态、错误和响应时间。

## 功能

- **支持 YAML 配置**：从 YAML 配置文件读取模型，或从代理 API 获取模型
- **智能模式检测**：根据配置或模型名称检测 embedding 模型与 chat 模型
- **并发测试**：使用 asyncio 并发测试所有模型
- **容器化**：提供 Docker 镜像，便于部署
- **并行执行**：支持并行执行以进行压力测试
- **可配置**：可自定义超时时间（默认 120 秒）和测试提示词

## 快速开始

### 作为 Python 脚本

**方案 1：从代理 API 获取模型**
```bash
export AI_SECURITYGW_BASE_URL="https://litellm.example.com"
export AI_SECURITYGW_API_KEY="your-api-key"
python scripts/health_check/health_check_client.py
```

**方案 2：使用 YAML 配置文件**
```bash
export AI_SECURITYGW_BASE_URL="https://litellm.example.com"
export AI_SECURITYGW_API_KEY="your-api-key"
export AI_SECURITYGW_MODELS_YAML="/path/to/config.yaml"
python scripts/health_check/health_check_client.py
```

**方案 3：使用自定义认证头**
```bash
export AI_SECURITYGW_BASE_URL="https://litellm.example.com"
export AI_SECURITYGW_API_KEY="your-api-key"
export AI_SECURITYGW_CUSTOM_AUTH_HEADER="x-custom-auth-header"
python scripts/health_check/health_check_client.py
```

### 作为 Docker 容器

1. 构建 Docker 镜像：

```bash
docker build -f docker/Dockerfile.health_check -t litellm/litellm-health-check:latest .
```

2. 运行单次健康检查：

```bash
docker run --rm \
  -e AI_SECURITYGW_BASE_URL="https://litellm.example.com" \
  -e AI_SECURITYGW_API_KEY="your-api-key" \
  litellm/litellm-health-check:latest
```

3. 使用自定义认证头运行：

```bash
docker run --rm \
  -e AI_SECURITYGW_BASE_URL="https://litellm.example.com" \
  -e AI_SECURITYGW_API_KEY="your-api-key" \
  -e AI_SECURITYGW_CUSTOM_AUTH_HEADER="x-custom-auth-header" \
  litellm/litellm-health-check:latest
```

### 并行执行（压力测试）

并行运行多个健康检查容器：

**PowerShell：**
```powershell
$env:AI_SECURITYGW_BASE_URL="https://litellm.example.com"
$env:AI_SECURITYGW_API_KEY="your-api-key"
.\scripts\health_check\run_parallel_health_checks.ps1 16
```

**Bash/Shell：**
```bash
export AI_SECURITYGW_BASE_URL="https://litellm.example.com"
export AI_SECURITYGW_API_KEY="your-api-key"
./scripts/health_check/run_parallel_health_checks.sh 16
```

**使用自定义认证头：**
```powershell
$env:AI_SECURITYGW_BASE_URL="https://litellm.example.com"
$env:AI_SECURITYGW_API_KEY="your-api-key"
$env:AI_SECURITYGW_CUSTOM_AUTH_HEADER="x-custom-auth-header"
.\scripts\health_check\run_parallel_health_checks.ps1 16
```

**使用自定义 Docker 镜像：**
```powershell
$env:AI_SECURITYGW_BASE_URL="https://litellm.example.com"
$env:AI_SECURITYGW_API_KEY="your-api-key"
$env:AI_SECURITYGW_CUSTOM_AUTH_HEADER="x-custom-auth-header"
.\scripts\health_check\run_parallel_health_checks.ps1 -NumParallelJobs 16 -ImageName "your-registry/your-image:tag"
```

**使用自定义镜像的 Bash：**
```bash
export AI_SECURITYGW_BASE_URL="https://litellm.example.com"
export AI_SECURITYGW_API_KEY="your-api-key"
export AI_SECURITYGW_CUSTOM_AUTH_HEADER="x-custom-auth-header"
./scripts/health_check/run_parallel_health_checks.sh 16 "your-registry/your-image:tag"
```


## 配置

### 环境变量

- `AI_SECURITYGW_BASE_URL`（必需）：AI-SecurityGw 代理的基础 URL
  - 示例：`https://litellm.example.com`
- `AI_SECURITYGW_API_KEY`（必需）：用于认证的 API 密钥
- `AI_SECURITYGW_CUSTOM_AUTH_HEADER`（可选）：用于认证的自定义请求头名称
  - 当您的 AI-SecurityGw 代理使用自定义认证头而非标准的 `Authorization` 请求头时，使用此项
  - 示例：`x-custom-auth-header`（API 密钥将以 `Bearer <api_key>` 的形式在该请求头中发送）
- `AI_SECURITYGW_MODELS_YAML`（可选）：包含 model_list 的 YAML 配置文件路径
  - 如果提供，则从 YAML 读取模型，而非从 API 获取
  - 示例：`/path/to/config.yaml`
- `AI_SECURITYGW_TIMEOUT`（可选）：请求超时时间，单位为秒（默认：120）
- `AI_SECURITYGW_COMPLETION_PROMPT`（可选）：chat/completion 模型的测试提示词（默认：约 100k 字符）
- `AI_SECURITYGW_EMBEDDING_TEXT`（可选）：embedding 模型的测试文本（默认：约 100k 字符）
- `AI_SECURITYGW_JSON_OUTPUT`（可选）：以 JSON 格式输出结果（默认：false）

### 并行脚本参数

**PowerShell（`run_parallel_health_checks.ps1`）：**
- `-NumParallelJobs`（可选）：要运行的并行容器数量（默认：16）
- `-ImageName`（可选）：要使用的 Docker 镜像（默认：`litellm/litellm-health-check:latest`）
- `-ContainerRuntime`（可选）：要使用的容器运行时（默认：`docker`）

**Bash（`run_parallel_health_checks.sh`）：**
- `[num_parallel_jobs]`（可选）：要运行的并行容器数量（默认：16）
- `[image_name]`（可选）：要使用的 Docker 镜像（默认：`litellm/litellm-health-check:latest`）
- `[container_runtime]`（可选）：要使用的容器运行时（默认：`docker`）

## 输出

### 标准输出（人类可读）

输出格式示例：

```
============================================================
Starting health check queries

---- gpt-4o ----
✅ Success. Response:
This is a test

---- text-embedding-3-small ----
✅ Success. Generated embedding vector with 1536 dimensions.

---- gpt-5-codex ----
❌ ERROR: HTTP 503: Service unavailable

============================================================
Health Check Summary
============================================================
Total models: 47
Healthy: 45
Unhealthy: 2
============================================================
```

退出码：所有模型均健康时为 `0`，任一模型不健康时为 `1`。

### JSON 输出

当 `AI_SECURITYGW_JSON_OUTPUT=true` 时，输出 JSON：

```json
{
  "gpt-4o": {
    "model": "gpt-4o",
    "healthy": true,
    "error": null,
    "response_time_ms": 245.67,
    "mode": "chat",
    "response_text": "This is a test"
  },
  "text-embedding-3-small": {
    "model": "text-embedding-3-small",
    "healthy": true,
    "error": null,
    "response_time_ms": 123.45,
    "mode": "embedding",
    "dimensions": 1536
  }
}
```

## 工作原理

1. **模型发现**：
   - 如果设置了 `AI_SECURITYGW_MODELS_YAML`：从 YAML 配置文件读取模型
   - 否则：查询 `/v1/models`（OpenAI 兼容）或 `/model/info` 以获取所有已配置的模型
2. **模式检测**：
   - 检查 YAML 配置中的 `mode` 字段，或回退到模型名称模式（embedding、embed、text-embedding）
3. **并发测试**：
   - Chat 模型：`POST /v1/chat/completions`，使用可配置的提示词（默认："Say this is a test"）
   - Embedding 模型：`POST /v1/embeddings`，使用可配置的文本（默认："This is a test for vectorization."）
4. **报告**：报告健康状态、错误、响应时间和响应详情

## 使用场景

### 1. 定期健康监控

作为 cron 作业或计划任务运行：

```bash
# Cron 作业：每 5 分钟运行一次
*/5 * * * * /path/to/health_check.sh
```

### 2. 负载/压力测试

并行运行多个健康检查：

**PowerShell：**
```powershell
# 使用默认镜像
.\scripts\health_check\run_parallel_health_checks.ps1 16

# 使用自定义镜像
.\scripts\health_check\run_parallel_health_checks.ps1 -NumParallelJobs 16 -ImageName "your-registry/your-image:tag"
```

**Bash：**
```bash
# 使用默认镜像
./scripts/health_check/run_parallel_health_checks.sh 16

# 使用自定义镜像
./scripts/health_check/run_parallel_health_checks.sh 16 "your-registry/your-image:tag"
```

### 3. CI/CD 集成

添加到您的部署流水线中：

```yaml
# GitHub Actions 示例
- name: Health Check
  run: |
    docker run --rm \
      -e AI_SECURITYGW_BASE_URL="${{ secrets.AI_SECURITYGW_BASE_URL }}" \
      -e AI_SECURITYGW_API_KEY="${{ secrets.AI_SECURITYGW_API_KEY }}" \
      litellm/litellm-health-check:latest
```

### 4. Kubernetes 部署

部署为 CronJob：

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: litellm-health-check
spec:
  schedule: "*/5 * * * *"  # 每 5 分钟
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: health-check
            image: litellm/litellm-health-check:latest
            env:
            - name: AI_SECURITYGW_BASE_URL
              value: "https://litellm.example.com"
            - name: AI_SECURITYGW_API_KEY
              valueFrom:
                secretKeyRef:
                  name: litellm-secrets
                  key: api-key
          restartPolicy: OnFailure
```

## 故障排除

### 未找到模型

- 验证 `AI_SECURITYGW_BASE_URL` 是否正确
- 检查 API 密钥是否具有列出模型的权限
- 确保代理正在运行且可访问
- 如果使用 YAML，请验证 `AI_SECURITYGW_MODELS_YAML` 路径是否正确

### 超时错误

- 对于较慢的模型，增加 `AI_SECURITYGW_TIMEOUT`（默认值为 120 秒）
- 检查到代理的网络连接
- 验证代理未过载

### 认证错误

- 验证 `AI_SECURITYGW_API_KEY` 是否正确
- 检查 API 密钥是否已过期
- 确保密钥具有必要的权限

## 依赖项

- Python 3.11+
- httpx（用于异步 HTTP 请求）
- pyyaml（用于 YAML 配置文件支持）
- Docker 或 Podman（用于容器化执行）
- PowerShell（用于 Windows 上的并行执行脚本）

## 许可证

与 AI-SecurityGw 项目相同。
