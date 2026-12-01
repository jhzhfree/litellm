# 自适应路由器（v0）

一种感知请求类型的路由策略。对于每个传入请求，将提示归入七个 `RequestType` 桶之一（代码生成、写作、分析推理……），然后对每个 `(request_type, model)` 单元对一个 Beta(α, β) 老虎机后验分布进行 Thompson 采样，以挑选最佳模型。质量估计通过加权线性和与归一化后的成本分数相结合。

一个调用后钩子读取响应，并运行轻量的正则 + 工具调用检测器（见 `signals.py`），将每一轮的功劳/责任授予服务该轮的模型。更新在内存中批量处理，并由 `proxy_server.py` 中的后台任务大约每 10 秒刷入 Postgres。

## 配置示例

```yaml
model_list:
  - model_name: gpt-4o
    litellm_params:
      model: openai/gpt-4o
    model_info:
      input_cost_per_token: 0.0000025
      adaptive_router_preferences:
        quality_tier: 3
        strengths: ["code_generation", "analytical_reasoning"]

  - model_name: gpt-4o-mini
    litellm_params:
      model: openai/gpt-4o-mini
    model_info:
      input_cost_per_token: 0.00000015
      adaptive_router_preferences:
        quality_tier: 2
        strengths: ["general", "factual_lookup"]

  - model_name: smart-router
    litellm_params:
      model: auto_router/adaptive_router
      adaptive_router_default_model: gpt-4o-mini
      adaptive_router_config:
        available_models: ["gpt-4o", "gpt-4o-mini"]
        weights:
          quality: 0.7
          cost: 0.3
```

调用方可以传入请求头 `x-litellm-min-quality-tier: 3`（或元数据键 `min_quality_tier: 3`），强制只从层级 3 或更高的模型中进行选择。

## 行为摘要

- **冷启动。** 每个 `(request_type, model)` 单元以一个 Beta 先验开始，其均值 = `BASE_TIER_WEIGHT[tier] (+ STRENGTH_BONUS if declared)`，总质量 = `COLD_START_MASS`（10）。大约十次真实观测就会使其发生有意义的变化。
- **逐请求决策。** 对每个合格模型采样一次，用 `quality_weight·sample + cost_weight·normalized_cost` 打分，取最大值。每一轮的路由都是无状态的——没有粘性查找。每次调用都会重新采样。
- **上一轮响应归因。** 调用后，来自当前用户消息的反馈会归因于产生上一响应的模型，而响应信号则归因于当前模型。上下文在 24 小时后过期，内存缓存上限为 1,024 个会话。会话标识是客户端提供的 `litellm_session_id`（如果存在），否则是对调用方身份（API 密钥哈希、团队、用户、最终用户）+ 第一条消息计算出的 sha256。
- **逐轮更新。** `satisfaction → +α`。`misalignment, stagnation, disengagement, failure → +β`（各一次）。`loop → +0.5β`。`exhaustion → 0`（属于正常运行时间，而非质量）。如果对话消息数少于 `SIGNAL_GATE_MIN_MESSAGES`，则跳过。
- **持久化。** 老虎机单元：聚合的增量，最终一致。会话行：最后写入胜出的快照。

## 已知的 v0 局限

- **延迟不在评分中。** 只有质量 + 成本。病态缓慢的模型仍可能被选中。
- **样本上限硬编码为 200。** 一旦 `α + β > 200`，增量会被静默丢弃。不重新缩放——漂移是 v1 要考虑的问题。
- **信号只有正则 + 工具调用。** 没有 LLM 裁判、没有嵌入相似度、没有样例存储。信号是尽力而为的，并且偏向英语。
- **每个 `Router` 只有一个 AdaptiveRouter。** 同一个 `litellm.Router` 上有多个 `adaptive_router/*` 部署会在初始化时报错。
- **老虎机增量映射未经校验。** `_compute_bandit_delta` 是 v0 的猜测；预计在约 1000 个真实流量会话后需要重新调优。
- **`request_type` 每轮都根据最新的用户消息分类。** 对于非 GENERAL 轮次，使用当前轮次的类型进行老虎机归因（因此会话中途真实的话题转换会更新正确的单元）。对于 GENERAL 轮次（"thanks!"、"ok"、"sounds good"），归因会回退到会话的原始类型，以避免把结尾的客套话错误归因。
