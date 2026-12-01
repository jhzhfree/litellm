# 动态限流器 v3 —— 感知饱和度的基于优先级的限流

## 概述

v3 动态限流器实现了感知饱和度的限流，并采用基于优先级的资源分配。它在资源效率（允许借用未使用的容量）与公平性保证（高负载时强制实施优先级）之间取得平衡。

**关键行为：**
- 系统容量使用率低于 80% 时：宽松模式 —— 允许优先级借用
- 系统容量使用率达到或超过 80% 时：严格模式 —— 强制实施规范化后的优先级限制

## 工作原理

### 流程图

```
┌─────────────────────────────────────────────────────────────┐
│                    Incoming Request                          │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│  1. Check Model Saturation                                   │
│     - Query v3 limiter's Redis counters                      │
│     - Calculate: current_usage / capacity                    │
│     - Returns: 0.0 (empty) to 1.0+ (saturated)              │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
                ┌────────┴────────┐
                │  Saturation?    │
                └────────┬────────┘
                         │
         ┌───────────────┴───────────────┐
         │                               │
         ▼                               ▼
   < 80% (Generous)                >= 80% (Strict)
         │                               │
         ▼                               ▼
┌─────────────────────┐         ┌─────────────────────┐
│  Generous Mode      │         │  Strict Mode        │
│                     │         │                     │
│  - Enforce model-   │         │  - Normalize        │
│    wide capacity    │         │    priority weights │
│  - No priority      │         │    (if over 1.0)    │
│    restrictions     │         │                     │
│  - Allows borrowing │         │  - Create priority- │
│                     │         │    specific         │
│  - First-come-      │         │    descriptors      │
│    first-served     │         │                     │
│    until capacity   │         │  - Enforce strict   │
│                     │         │    limits per       │
│                     │         │    priority         │
└──────────┬──────────┘         └──────────┬──────────┘
           │                               │
           │                               ▼
           │                    ┌──────────────────────┐
           │                    │  Track model usage   │
           │                    │  for future          │
           │                    │  saturation checks   │
           │                    └──────────┬───────────┘
           │                               │
           └───────────────┬───────────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │  v3 Limiter  │
                    │  Check       │
                    └──────┬───────┘
                           │
           ┌───────────────┴───────────────┐
           │                               │
           ▼                               ▼
     OVER_LIMIT                        OK
           │                               │
           ▼                               ▼
   Return 429 Error              Allow Request
```

## 配置

### 优先级预留

在代理配置中设置优先级权重：

```python
litellm.priority_reservation = {
    "premium": 0.75,    # 75% of capacity
    "standard": 0.25    # 25% of capacity
}
```

### 优先级预留设置

配置感知饱和度的行为：

```python
litellm.priority_reservation_settings = PriorityReservationSettings(
    default_priority=0.5,           # Default weight for users without explicit priority
    saturation_threshold=0.80,      # 80% - threshold for strict mode enforcement
    tracking_multiplier=10          # 10x - multiplier for non-blocking tracking in strict mode
)
```

**设置项：**
- `default_priority`（默认 0.5）—— 没有显式优先级元数据的用户所使用的优先级权重
- `saturation_threshold`（默认 0.80）—— 开始强制实施严格优先级的饱和度水平（0.0-1.0）
- `tracking_multiplier`（默认 10）—— 严格模式下模型全局跟踪限制的倍数

### 用户优先级分配

在用户元数据中设置优先级：

```python
user_api_key_dict.metadata = {"priority": "premium"}
```

## 优先级权重规范化

如果各优先级之和大于 1.0，它们会被自动规范化：

```
Input:  {key_a: 0.60, key_b: 0.80} = 1.40 total
Output: {key_a: 0.43, key_b: 0.57} = 1.00 total
```

这确保总分配量永远不会超过模型容量。

## 实现细节

### 饱和度检测

- 查询 v3 限流器的 Redis 计数器，获取模型全局用量
- 同时检查 RPM 和 TPM，返回较高的饱和度值
- 非阻塞读取（不递增计数器）

### 模式选择

**宽松模式（饱和度 < 80%）：**
- 创建单个模型全局描述符
- 仅强制实施总容量限制
- 允许任何优先级使用可用容量
- 通过模型全局限制防止超额认购

**严格模式（饱和度 >= 80%）：**
- 创建带有规范化权重的优先级专属描述符
- 每个优先级获得其预留的分配额度
- 单独跟踪模型全局用量（非阻塞，10 倍乘数）
- 确保高负载下的公平性

已覆盖的测试场景：
1. 容量未用时不限流
2. 饱和期间的优先级队列行为
3. 默认密钥的溢出容量
4. 优先级过度分配时的规范化
5. 默认优先级值的处理

### `_PROXY_DynamicRateLimitHandlerV3`

继承自 `CustomLogger` 的主处理器类。

**关键方法：**
- `async_pre_call_hook()` —— 主入口点，路由到宽松/严格模式
- `_check_model_saturation()` —— 查询 Redis 获取当前用量
- `_handle_generous_mode()` —— 仅强制实施模型全局容量
- `_handle_strict_mode()` —— 强制实施规范化后的优先级限制
- `_normalize_priority_weights()` —— 处理过度分配
- `_create_priority_based_descriptors()` —— 创建限流描述符
