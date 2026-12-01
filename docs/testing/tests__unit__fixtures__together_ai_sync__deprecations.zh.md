> ## Documentation Index
> 在 https://docs.together.ai/llms.txt 获取完整文档索引。
> 在进一步浏览之前，请使用此文件查看所有可用页面。

# Deprecations

> Together AI 的模型生命周期策略，包括升级、重定向和弃用计划。

Together AI 会定期使用新的开源模型更新平台。本页介绍模型生命周期策略，并列出当前生效的重定向和已计划的弃用。

## Model lifecycle policy

Together AI 采用结构化方式引入新模型、升级现有模型并弃用旧版本，以便您可以依赖可预测的行为。

### Model upgrades (redirects)

**升级**是指本质上属于同一模型谱系、进行针对性改进，且不会从根本上改变开发者使用或理解方式的模型发布。

当满足以下**一项或多项**条件（且不符合任何“新模型”标准）时，该模型可被认定为升级：

* 相同的模态和任务配置（例如，instruct → instruct、reasoning → reasoning）。
* 相同的架构系列（例如，DeepSeek-V3 → DeepSeek-V3-0324）。
* 后训练或微调改进、错误修复、安全调优或小规模数据更新。
* 行为高度兼容（提示模式和评测结果相似）。
* 价格不变或变化很小（涨幅 ≤10%）。

**结果：** 当前端点将在**提前 3 天通知**后重定向到升级版本。旧版本仍可通过专用端点使用。

### New models (no redirect)

**新模型**是指在能力、成本或运行特性上存在实质性差异的发布，因此静默重定向会产生误导。

以下任一情形都会触发将其归类为新模型：

* 模态变化（例如，仅推理 ↔ 指令/混合、文本 → 多模态）。
* 架构变化（例如，Qwen3 → Qwen3-Next、Llama 3 → Llama 4）。
* 行为发生较大变化（提示模式、输出风格或详细程度存在实质差异）。
* 由提供商标记为实验性（例如，DeepSeek-V3-Exp）。
* 价格变化较大（涨幅 >10% 或定价结构发生变化）。
* 基准测试差异显著改变任务定位。
* 安全策略或系统提示发生变化，并对输出产生明显影响。

**结果：** 不会自动重定向。Together AI 会发布新模型公告，并在**两周时间线**内弃用旧模型（在此窗口期内两者均可用）。您必须显式切换模型 ID。

## Active model redirects

以下模型会被重定向到更新版本。对原始模型 ID 的请求会自动路由到升级版本：

| 原始模型                              | 重定向到                                  | 说明                                      |
| :----------------------------------- | :---------------------------------------- | :---------------------------------------- |
| `mistralai/Mistral-7B-Instruct-v0.3` | `mistralai/Ministral-3-14B-Instruct-2512` | 相同谱系，升级版本                        |
| `Kimi-K2`                            | `Kimi-K2-0905`                            | 相同架构，改进后训练                      |
| `DeepSeek-V3`                        | `DeepSeek-V3.1`                           | 相同架构，针对性改进                      |
| `DeepSeek-V3-0324`                   | `DeepSeek-V3.1`                           | 相同架构，针对性改进                      |
| `DeepSeek-R1`                        | `DeepSeek-R1-0528`                        | 相同架构，针对性改进                      |

<Tip>
  如果需要使用原始模型版本，始终可以将其部署为 [dedicated endpoint](/docs/dedicated-endpoints)。
</Tip>

## Deprecation policy

| 模型类型                      | 弃用通知                            | 说明                                                      |
| :--------------------------- | :---------------------------------- | :------------------------------------------------------- |
| 预览模型                      | \<24 小时通知，30 天后             | 在文档和 Playground 中明确标有“Preview”标签              |
| 无服务器端点                  | 2 或 3 周\*                        |                                                          |
| 按需专用端点                  | 2 或 3 周\*                        |                                                          |

\*取决于使用情况以及是否有更新版本的模型可用。

* 如果您使用已计划弃用的模型，您将收到电子邮件通知。
* 所有变更都会显示在此页面上。
* 每个已弃用模型都有指定的移除日期。
* 移除日期之后，该模型将不再通过其无服务器端点提供，但下文介绍了迁移选项。

## Migration options

当模型在无服务器平台上被弃用时，您有三种选择：

1. **按需专用端点**（如支持）：
   * 专供您使用。您可选择底层硬件。
   * 按每分钟价格计费。
   * 端点可动态启动和停止。
2. **按月预留专用端点：**
   * 专供您使用。
   * 按月计费。
   * 可通过此 [form](https://together.ai/monthly-reserved) 申请。
3. **迁移到更新的无服务器模型：**
   * 切换到无服务器平台上的更新模型。

## Migration steps

1. 查看下方的弃用表，找到您当前使用的模型。
2. 检查您的模型是否支持按需专用端点。
3. 确定偏好的迁移方案。
4. 如果选择新的无服务器模型，请在迁移前对应用程序进行全面测试。
5. 更新 API 调用，以使用新模型或专用端点。

## Deprecation history

### Inference

下表列出了所有已从无服务器推理中移除的模型，最新的排在前面。

| 移除日期                    | 模型                                                | 是否支持按需专用端点                       |
| :-------------------------- | :-------------------------------------------------- | :----------------------------------------- |
| 2026-08-21                  | `deepcogito/cogito-v2-1-671b`                       | 否                                         |
| 2026-08-04                  | `google/gemma-3n-E4B-it`                            | 否                                         |
| 2026-07-10                  | `Qwen/Qwen3-235B-A22B-Instruct-2507-tput`           | 是                                        |
| 2026-07-10                  | `meta-llama/Meta-Llama-3-8B-Instruct-Lite`          | 否                                         |
| 2026-07-10                  | `zai-org/GLM-5.1`                                   | 是                                        |
| 2026-06-29                  | `Qwen/Qwen3.5-397B-A17B`                            | 是                                        |
| 2026-06-22                  | `zai-org/GLM-5`                                     | 否                                         |
| 2026-06-11                  | `mistralai/Voxtral-Mini-3B-2507`                    | 否                                         |
| 2026-06-04                  | `Qwen/Qwen3-Coder-480B-A35B-Instruct-FP8`           | 是                                        |
| 2026-05-27                  | `black-forest-labs/FLUX.1-krea-dev`                 | 否                                         |
| 2026-05-21                  | `moonshotai/Kimi-K2.5`                              | 否                                         |
| 2026-05-14                  | `deepseek-ai/DeepSeek-R1`                           | 否                                         |
| 2026-05-14                  | `deepseek-ai/DeepSeek-V3.1`                         | 是                                        |
| 2026-05-14                  | `Qwen/Qwen3-Coder-Next-FP8`                         | 是                                        |
| 2026-04-16                  | `Qwen/Qwen3-VL-8B-Instruct`                         | 是                                        |
| 2026-04-16                  | `Qwen/Qwen3-235B-A22B-Thinking-2507`                | 是                                        |
| 2026-04-16                  | `mistralai/Mixtral-8x7B-Instruct-v0.1`              | 是                                        |
| 2026-04-03                  | `ServiceNow-AI/Apriel-1.5-15b-Thinker`              | 否                                         |
| 2026-04-03                  | `ServiceNow-AI/Apriel-1.6-15b-Thinker`              | 否                                         |
| 2026-04-02                  | `zai-org/GLM-4.5-Air-FP8`                           | 否                                         |
| 2026-04-02                  | `zai-org/GLM-4.7`                                   | 否                                         |
| 2026-04-02                  | `mistralai/Mistral-Small-24B-Instruct-2501`         | 否                                         |
| 2026-04-02                  | `Qwen/Qwen3-Next-80B-A3B-Instruct`                  | 是                                        |
| 2026-03-31                  | `meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8` | 是                                        |
| 2026-03-06                  | `mixedbread-ai/Mxbai-Rerank-Large-V2`               | 否                                         |
| 2026-03-06                  | `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo`       | 是                                        |
| 2026-03-06                  | `Qwen/Qwen3-235B-A22B-Thinking-2507`                | 是                                        |
| 2026-03-06                  | `moonshotai/Kimi-K2-Thinking`                       | 否                                         |
| 2026-03-06                  | `moonshotai/Kimi-K2-Instruct-0905`                  | 否                                         |
| 2026-03-06                  | `meta-llama/Llama-3.2-3B-Instruct-Turbo`            | 否                                         |
| 2026-02-25                  | `black-forest-labs/FLUX.1-dev`                      | 否                                         |
| 2026-02-25                  | `black-forest-labs/FLUX.1-dev-lora`                 | 否                                         |
| 2026-02-25                  | `black-forest-labs/FLUX.1-Kontext-dev`              | 否                                         |
| 2026-02-25                  | `Qwen/Qwen3-VL-32B-Instruct`                        | 否                                         |
| 2026-02-25                  | `meta-llama/Llama-3.2-3B-Instruct-Turbo-Classifier` | 否                                         |
| 2026-02-25                  | `mistralai/Ministral-3-14B-Instruct`                | 否                                         |
| 2026-02-25                  | `Qwen/Qwen3-Next-80B-A3B-Thinking`                  | 否                                         |
| 2026-02-25                  | `Alibaba-NLP/gte-modernbert-base`                   | 否                                         |
| 2026-02-25                  | `BAAI/bge-base-en-v1.5-vllm`                        | 否                                         |
| 2026-02-25                  | `meta-llama/Meta-Llama-3.1-70B-Instruct-Turbo`      | 否                                         |
| 2026-02-25                  | `meta-llama/Llama-Guard-3-11B-Vision-Turbo`         | 否                                         |
| 2026-02-25                  | `meta-llama/LlamaGuard-2-8b`                        | 否                                         |
| 2026-02-25                  | `marin-community/Marin-8B-Instruct`                 | 否                                         |
| 2026-02-25                  | `nvidia/Nvidia-Nemotron-Nano-9B-v2`                 | 否                                         |
| 2026-02-06                  | `togethercomputer/m2-bert-80M-32k-retrieval`        | 否                                         |
| 2026-02-06                  | `Salesforce/Llama-Rank-V1`                          | 否                                         |
| 2026-02-06                  | `togethercomputer/Refuel-Llm-V2`                    | 否                                         |
| 2026-02-06                  | `togethercomputer/Refuel-Llm-V2-Small`              | 否                                         |
| 2026-02-06                  | `Qwen/Qwen3-235B-A22B-fp8-tput`                     | 否                                         |
| 2026-02-06                  | `qwen-qwen2-5-14b-instruct-lora`                    | 否                                         |
| 2026-02-06                  | `meta-llama/Llama-4-Scout-17B-16E-Instruct`         | 是                                        |
| 2026-02-06                  | `Qwen/Qwen2.5-72B-Instruct-Turbo`                   | 否                                         |
| 2026-02-06                  | `meta-llama/Meta-Llama-3.1-405B-Instruct-Turbo`     | 否                                         |
| 2026-02-06                  | `BAAI/bge-large-en-v1.5`                            | 否                                         |
| 2026-02-03                  | `deepseek-ai/DeepSeek-R1-0528-tput`                 | 否                                         |
| 2026-01-05                  | `Qwen/Qwen2.5-VL-72B-Instruct`                      | 否                                         |
| 2025-12-23                  | `deepseek-ai/DeepSeek-R1-Distill-Llama-70B`         | 否                                         |
| 2025-12-23                  | `meta-llama/Meta-Llama-3-70B-Instruct-Turbo`        | 否                                         |
| 2025-12-23                  | `black-forest-labs/FLUX.1-schnell-free`             | 否                                         |
| 2025-12-23                  | `meta-llama/Meta-Llama-Guard-3-8B`                  | 否                                         |
| 2025-11-19                  | `deepcogito/cogito-v2-preview-deepseek-671b`        | 否                                         |
| 2025-07-25                  | `arcee-ai/caller`                                   | 否                                         |
| 2025-07-25                  | `arcee-ai/arcee-blitz`                              | 否                                         |
| 2025-07-25                  | `arcee-ai/virtuoso-medium-v2`                       | 否                                         |
| 2025-11-17                  | `arcee-ai/virtuoso-large`                           | 否                                         |
| 2025-11-17                  | `arcee-ai/maestro-reasoning`                        | 否                                         |
| 2025-11-17                  | `arcee_ai/arcee-spotlight`                          | 否                                         |
| 2025-11-17                  | `arcee-ai/coder-large`                              | 否                                         |
| 2025-11-13                  | `deepseek-ai/DeepSeek-R1-Distill-Qwen-14B`          | 否                                         |
| 2025-11-13                  | `mistralai/Mistral-7B-Instruct-v0.1`                | 否                                         |
| 2025-11-13                  | `Qwen/Qwen2.5-Coder-32B-Instruct`                   | 否                                         |
| 2025-11-13                  | `Qwen/QwQ-32B`                                      | 否                                         |
| 2025-11-13                  | `deepseek-ai/DeepSeek-R1-Distill-Llama-70B-free`    | 否                                         |
| 2025-11-13                  | `meta-llama/Llama-3.3-70B-Instruct-Turbo-Free`      | 否                                         |
| 2025-08-28                  | `Qwen/Qwen2-VL-72B-Instruct`                        | 否                                         |
| 2025-08-28                  | `nvidia/Llama-3.1-Nemotron-70B-Instruct-HF`         | 否                                         |
| 2025-08-28                  | `perplexity-ai/r1-1776`                             | 否                                         |
| 2025-08-28                  | `meta-llama/Meta-Llama-3-8B-Instruct`               | 否                                         |
| 2025-08-28                  | `google/gemma-2-27b-it`                             | 否                                         |
| 2025-08-28                  | `Qwen/Qwen2-72B-Instruct`                           | 否                                         |
| 2025-08-28                  | `meta-llama/Llama-Vision-Free`                      | 否                                         |
| 2025-08-28                  | `Qwen/Qwen2.5-14B`                                  | 否                                         |
| 2025-08-28                  | `meta-llama-llama-3-3-70b-instruct-lora`            | 否                                         |
| 2025-08-28                  | `meta-llama/Llama-3.2-11B-Vision-Instruct-Turbo`    | 否                                         |
| 2025-08-28                  | `NousResearch/Nous-Hermes-2-Mixtral-8x7B-DPO`       | 否                                         |
| 2025-08-28                  | `deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B`         | 否                                         |
| 2025-08-28                  | `black-forest-labs/FLUX.1-depth`                    | 否                                         |
| 2025-08-28                  | `black-forest-labs/FLUX.1-redux`                    | 否                                         |
| 2025-08-28                  | `meta-llama/Llama-3-8b-chat-hf`                     | 否                                         |
| 2025-08-28                  | `black-forest-labs/FLUX.1-canny`                    | 否                                         |
| 2025-08-28                  | `meta-llama/Llama-3.2-90B-Vision-Instruct-Turbo`    | 否                                         |
| 2025-06-13                  | `gryphe-mythomax-l2-13b`                            | 否                                         |
| 2025-06-13                  | `mistralai-mixtral-8x22b-instruct-v0-1`             | 否                                         |
| 2025-06-13                  | `mistralai-mixtral-8x7b-v0-1`                       | 否                                         |
| 2025-06-13                  | `togethercomputer-m2-bert-80m-2k-retrieval`         | 否                                         |
| 2025-06-13                  | `togethercomputer-m2-bert-80m-8k-retrieval`         | 否                                         |
| 2025-06-13                  | `whereisai-uae-large-v1`                            | 否                                         |
| 2025-06-13                  | `google-gemma-2-9b-it`                              | 否                                         |
| 2025-06-13                  | `google-gemma-2b-it`                                | 否                                         |
| 2025-06-13                  | `gryphe-mythomax-l2-13b-lite`                       | 否                                         |
| 2025-05-16                  | `meta-llama-llama-3-2-3b-instruct-turbo-lora`       | 否                                         |
| 2025-05-16                  | `meta-llama-meta-llama-3-8b-instruct-turbo`         | 否                                         |
| 2025-04-24                  | `meta-llama/Llama-2-13b-chat-hf`                    | 否                                         |
| 2025-04-24                  | `meta-llama-meta-llama-3-70b-instruct-turbo`        | 否                                         |
| 2025-04-24                  | `meta-llama-meta-llama-3-1-8b-instruct-turbo-lora`  | 否                                         |
| 2025-04-24                  | `meta-llama-meta-llama-3-1-70b-instruct-turbo-lora` | 否                                         |
| 2025-04-24                  | `meta-llama-llama-3-2-1b-instruct-lora`             | 否                                         |
| 2025-04-24                  | `microsoft-wizardlm-2-8x22b`                        | 否                                         |
| 2025-04-24                  | `upstage-solar-10-7b-instruct-v1`                   | 否                                         |
| 2025-04-14                  | `stabilityai/stable-diffusion-xl-base-1.0`          | 否                                         |
| 2025-04-04                  | `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo-lora`  | 否                                         |
| 2025-03-27                  | `mistralai/Mistral-7B-v0.1`                         | 否                                         |
| 2025-03-25                  | `Qwen/QwQ-32B-Preview`                              | 否                                         |
| 2025-03-13                  | `databricks-dbrx-instruct`                          | 否                                         |
| 2025-03-11                  | `meta-llama/Meta-Llama-3-70B-Instruct-Lite`         | 否                                         |
| 2025-03-08                  | `Meta-Llama/Llama-Guard-7b`                         | 否                                         |
| 2025-02-06                  | `sentence-transformers/msmarco-bert-base-dot-v5`    | 否                                         |
| 2025-02-06                  | `bert-base-uncased`                                 | 否                                         |
| 2024-10-29                  | `Qwen/Qwen1.5-72B-Chat`                             | 否                                         |
| 2024-10-29                  | `Qwen/Qwen1.5-110B-Chat`                            | 否                                         |
| 2024-10-07                  | `NousResearch/Nous-Hermes-2-Yi-34B`                 | 否                                         |
| 2024-10-07                  | `NousResearch/Hermes-3-Llama-3.1-405B-Turbo`        | 否                                         |
| 2024-08-22                  | `NousResearch/Nous-Hermes-2-Mistral-7B-DPO`         | 否                                         |
| 2024-08-22                  | `SG161222/Realistic_Vision_V3.0_VAE`                | 否                                         |
| 2024-08-22                  | `meta-llama/Llama-2-70b-chat-hf`                    | 否                                         |
| 2024-08-22                  | `mistralai/Mixtral-8x22B`                           | 否                                         |
| 2024-08-22                  | `Phind/Phind-CodeLlama-34B-v2`                      | 否                                         |
| 2024-08-22                  | `meta-llama/Meta-Llama-3-70B`                       | 否                                         |
| 2024-08-22                  | `teknium/OpenHermes-2p5-Mistral-7B`                 | 否                                         |
| 2024-08-22                  | `openchat/openchat-3.5-1210`                        | 否                                         |
| 2024-08-22                  | `WizardLM/WizardCoder-Python-34B-V1.0`              | 否                                         |
| 2024-08-22                  | `NousResearch/Nous-Hermes-2-Mixtral-8x7B-SFT`       | 否                                         |
| 2024-08-22                  | `NousResearch/Nous-Hermes-Llama2-13b`               | 否                                         |
| 2024-08-22                  | `zero-one-ai/Yi-34B-Chat`                           | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-34b-Instruct-hf`               | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-34b-Python-hf`                 | 否                                         |
| 2024-08-22                  | `teknium/OpenHermes-2-Mistral-7B`                   | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-14B-Chat`                             | 否                                         |
| 2024-08-22                  | `stabilityai/stable-diffusion-2-1`                  | 否                                         |
| 2024-08-22                  | `meta-llama/Llama-3-8b-hf`                          | 否                                         |
| 2024-08-22                  | `prompthero/openjourney`                            | 否                                         |
| 2024-08-22                  | `runwayml/stable-diffusion-v1-5`                    | 否                                         |
| 2024-08-22                  | `wavymulder/Analog-Diffusion`                       | 否                                         |
| 2024-08-22                  | `Snowflake/snowflake-arctic-instruct`               | 否                                         |
| 2024-08-22                  | `deepseek-ai/deepseek-coder-33b-instruct`           | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-7B-Chat`                              | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-32B-Chat`                             | 否                                         |
| 2024-08-22                  | `cognitivecomputations/dolphin-2.5-mixtral-8x7b`    | 否                                         |
| 2024-08-22                  | `garage-bAInd/Platypus2-70B-instruct`               | 否                                         |
| 2024-08-22                  | `google/gemma-7b-it`                                | 否                                         |
| 2024-08-22                  | `meta-llama/Llama-2-7b-chat-hf`                     | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-32B`                                  | 否                                         |
| 2024-08-22                  | `Open-Orca/Mistral-7B-OpenOrca`                     | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-13b-Instruct-hf`               | 否                                         |
| 2024-08-22                  | `NousResearch/Nous-Capybara-7B-V1p9`                | 否                                         |
| 2024-08-22                  | `lmsys/vicuna-13b-v1.5`                             | 否                                         |
| 2024-08-22                  | `Undi95/ReMM-SLERP-L2-13B`                          | 否                                         |
| 2024-08-22                  | `Undi95/Toppy-M-7B`                                 | 否                                         |
| 2024-08-22                  | `meta-llama/Llama-2-13b-hf`                         | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-70b-Instruct-hf`               | 否                                         |
| 2024-08-22                  | `snorkelai/Snorkel-Mistral-PairRM-DPO`              | 否                                         |
| 2024-08-22                  | `togethercomputer/LLaMA-2-7B-32K-Instruct`          | 否                                         |
| 2024-08-22                  | `Austism/chronos-hermes-13b`                        | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-72B`                                  | 否                                         |
| 2024-08-22                  | `zero-one-ai/Yi-34B`                                | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-7b-Instruct-hf`                | 否                                         |
| 2024-08-22                  | `togethercomputer/evo-1-131k-base`                  | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-70b-hf`                        | 否                                         |
| 2024-08-22                  | `WizardLM/WizardLM-13B-V1.2`                        | 否                                         |
| 2024-08-22                  | `meta-llama/Llama-2-7b-hf`                          | 否                                         |
| 2024-08-22                  | `google/gemma-7b`                                   | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-1.8B-Chat`                            | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-4B-Chat`                              | 否                                         |
| 2024-08-22                  | `lmsys/vicuna-7b-v1.5`                              | 否                                         |
| 2024-08-22                  | `zero-one-ai/Yi-6B`                                 | 否                                         |
| 2024-08-22                  | `Nexusflow/NexusRaven-V2-13B`                       | 否                                         |
| 2024-08-22                  | `google/gemma-2b`                                   | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-7B`                                   | 否                                         |
| 2024-08-22                  | `NousResearch/Nous-Hermes-llama-2-7b`               | 否                                         |
| 2024-08-22                  | `togethercomputer/alpaca-7b`                        | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-14B`                                  | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-70b-Python-hf`                 | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-4B`                                   | 否                                         |
| 2024-08-22                  | `togethercomputer/StripedHyena-Hessian-7B`          | 否                                         |
| 2024-08-22                  | `allenai/OLMo-7B-Instruct`                          | 否                                         |
| 2024-08-22                  | `togethercomputer/RedPajama-INCITE-7B-Instruct`     | 否                                         |
| 2024-08-22                  | `togethercomputer/LLaMA-2-7B-32K`                   | 否                                         |
| 2024-08-22                  | `togethercomputer/RedPajama-INCITE-7B-Base`         | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-0.5B-Chat`                            | 否                                         |
| 2024-08-22                  | `microsoft/phi-2`                                   | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-0.5B`                                 | 否                                         |
| 2024-08-22                  | `togethercomputer/RedPajama-INCITE-7B-Chat`         | 否                                         |
| 2024-08-22                  | `togethercomputer/RedPajama-INCITE-Chat-3B-v1`      | 否                                         |
| 2024-08-22                  | `togethercomputer/GPT-JT-Moderation-6B`             | 否                                         |
| 2024-08-22                  | `Qwen/Qwen1.5-1.8B`                                 | 否                                         |
| 2024-08-22                  | `togethercomputer/RedPajama-INCITE-Instruct-3B-v1`  | 否                                         |
| 2024-08-22                  | `togethercomputer/RedPajama-INCITE-Base-3B-v1`      | 否                                         |
| 2024-08-22                  | `WhereIsAI/UAE-Large-V1`                            | 否                                         |
| 2024-08-22                  | `allenai/OLMo-7B`                                   | 否                                         |
| 2024-08-22                  | `togethercomputer/evo-1-8k-base`                    | 否                                         |
| 2024-08-22                  | `WizardLM/WizardCoder-15B-V1.0`                     | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-13b-Python-hf`                 | 否                                         |
| 2024-08-22                  | `allenai-olmo-7b-twin-2t`                           | 否                                         |
| 2024-08-22                  | `sentence-transformers/msmarco-bert-base-dot-v5`    | 否                                         |
| 2024-08-22                  | `codellama/CodeLlama-7b-Python-hf`                  | 否                                         |
| 2024-08-22                  | `hazyresearch/M2-BERT-2k-Retrieval-Encoder-V1`      | 否                                         |
| 2024-08-22                  | `bert-base-uncased`                                 | 否                                         |
| 2024-08-22                  | `mistralai/Mistral-7B-Instruct-v0.1-json`           | 否                                         |
| 2024-08-22                  | `mistralai/Mistral-7B-Instruct-v0.1-tools`          | 否                                         |
| 2024-08-22                  | `togethercomputer-codellama-34b-instruct-json`      | 否                                         |
| 2024-08-22                  | `togethercomputer-codellama-34b-instruct-tools`     | 否                                         |
| **模型支持说明：**          |                                                     |                                            |

* 支持列反映当前用于专用模型推理的 [supported models](/docs/dedicated-endpoints/models) 目录，并会随目录变化自动更新。
* 标为“是”的模型可作为按需专用端点部署，使用列出的 ID，或作为某个服务变体的底层基础模型（例如，已弃用的 `-FP8` 或 `-Turbo` ID）。
* 标为“否”的模型无法作为按需端点使用，需要迁移到其他模型或按月预留专用端点。

### Fine-tuning

下表列出了所有已从微调服务中移除的模型，最新的排在前面。这些模型不能再用作微调任务的基础模型。如存在近似替代模型，则会列出建议替代项。空白单元格表示没有直接等价项。有关当前可用模型的完整列表，请参见 [Supported models](/docs/fine-tuning/supported-models)。

| 移除日期     | 模型                                                    | 建议替代模型                                      |
| :----------- | :------------------------------------------------------ | :------------------------------------------------ |
| 2026-07-29   | `nvidia/NVIDIA-Nemotron-Nano-9B-v2`                     | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen3-Next-80B-A3B-Instruct`                      | `Qwen/Qwen3.5-122B-A10B`                          |
| 2026-07-29   | `Qwen/Qwen3-Next-80B-A3B-Thinking`                      | `Qwen/Qwen3.5-122B-A10B`                          |
| 2026-07-29   | `Qwen/Qwen3-0.6B`                                       | `Qwen/Qwen3.5-0.8B`                               |
| 2026-07-29   | `Qwen/Qwen3-0.6B-Base`                                  | `Qwen/Qwen3.5-0.8B`                               |
| 2026-07-29   | `Qwen/Qwen3-1.7B`                                       | `Qwen/Qwen3.5-2B`                                 |
| 2026-07-29   | `Qwen/Qwen3-1.7B-Base`                                  | `Qwen/Qwen3.5-2B`                                 |
| 2026-07-29   | `Qwen/Qwen3-4B`                                         | `Qwen/Qwen3.5-4B`                                 |
| 2026-07-29   | `Qwen/Qwen3-4B-Base`                                    | `Qwen/Qwen3.5-4B`                                 |
| 2026-07-29   | `Qwen/Qwen3-8B`                                         | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen3-8B-Base`                                    | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen3-14B`                                        | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `Qwen/Qwen3-14B-Base`                                   | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `Qwen/Qwen3-32B`                                        | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `Qwen/Qwen3-30B-A3B-Base`                               | `Qwen/Qwen3.6-35B-A3B`                            |
| 2026-07-29   | `Qwen/Qwen3-30B-A3B`                                    | `Qwen/Qwen3.6-35B-A3B`                            |
| 2026-07-29   | `Qwen/Qwen3-30B-A3B-Instruct-2507`                      | `Qwen/Qwen3.6-35B-A3B`                            |
| 2026-07-29   | `Qwen/Qwen3-235B-A22B`                                  | `Qwen/Qwen3.5-397B-A17B`                          |
| 2026-07-29   | `Qwen/Qwen3-235B-A22B-Instruct-2507`                    | `Qwen/Qwen3.5-397B-A17B`                          |
| 2026-07-29   | `Qwen/Qwen3-Coder-30B-A3B-Instruct`                     | `Qwen/Qwen3.6-35B-A3B`                            |
| 2026-07-29   | `Qwen/Qwen3-Coder-480B-A35B-Instruct`                   |                                                   |
| 2026-07-29   | `Qwen/Qwen3-VL-8B-Instruct`                             | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen3-VL-32B-Instruct`                            |                                                   |
| 2026-07-29   | `Qwen/Qwen3-VL-30B-A3B-Instruct`                        | `Qwen/Qwen3.5-4B`                                 |
| 2026-07-29   | `Qwen/Qwen3-VL-235B-A22B-Instruct`                      |                                                   |
| 2026-07-29   | `Qwen/Qwen2.5-72B-Instruct`                             | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `Qwen/Qwen2.5-72B`                                      | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `Qwen/Qwen2.5-32B-Instruct`                             | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `Qwen/Qwen2.5-32B`                                      | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `Qwen/Qwen2.5-14B-Instruct`                             | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `Qwen/Qwen2.5-14B`                                      | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `Qwen/Qwen2.5-7B-Instruct`                              | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen2.5-7B`                                       | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen2.5-3B-Instruct`                              | `Qwen/Qwen3.5-4B`                                 |
| 2026-07-29   | `Qwen/Qwen2.5-3B`                                       | `Qwen/Qwen3.5-4B`                                 |
| 2026-07-29   | `Qwen/Qwen2.5-1.5B-Instruct`                            | `Qwen/Qwen3.5-2B`                                 |
| 2026-07-29   | `Qwen/Qwen2.5-1.5B`                                     | `Qwen/Qwen3.5-2B`                                 |
| 2026-07-29   | `Qwen/Qwen2-72B-Instruct`                               | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `Qwen/Qwen2-72B`                                        | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `Qwen/Qwen2-7B-Instruct`                                | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen2-7B`                                         | `Qwen/Qwen3.5-9B`                                 |
| 2026-07-29   | `Qwen/Qwen2-1.5B-Instruct`                              | `Qwen/Qwen3.5-2B`                                 |
| 2026-07-29   | `Qwen/Qwen2-1.5B`                                       | `Qwen/Qwen3.5-2B`                                 |
| 2026-07-29   | `moonshotai/Kimi-K2.5`                                  | `moonshotai/Kimi-K2.6`                            |
| 2026-07-29   | `moonshotai/Kimi-K2-Thinking`                           | `moonshotai/Kimi-K2.6`                            |
| 2026-07-29   | `moonshotai/Kimi-K2-Instruct-0905`                      | `moonshotai/Kimi-K2.6`                            |
| 2026-07-29   | `moonshotai/Kimi-K2-Instruct`                           | `moonshotai/Kimi-K2.6`                            |
| 2026-07-29   | `moonshotai/Kimi-K2-Base`                               | `moonshotai/Kimi-K2.6`                            |
| 2026-07-29   | `zai-org/GLM-5`                                         | `zai-org/GLM-5.1`                                 |
| 2026-07-29   | `zai-org/GLM-4.7`                                       | `zai-org/GLM-5.1`                                 |
| 2026-07-29   | `zai-org/GLM-4.6`                                       | `zai-org/GLM-5.1`                                 |
| 2026-07-29   | `deepseek-ai/DeepSeek-R1-0528`                          | `deepseek-ai/DeepSeek-V3.1`                       |
| 2026-07-29   | `deepseek-ai/DeepSeek-R1`                               | `deepseek-ai/DeepSeek-V3.1`                       |
| 2026-07-29   | `deepseek-ai/DeepSeek-V3-0324`                          | `deepseek-ai/DeepSeek-V3.1`                       |
| 2026-07-29   | `deepseek-ai/DeepSeek-V3`                               | `deepseek-ai/DeepSeek-V3.1`                       |
| 2026-07-29   | `deepseek-ai/DeepSeek-V3.1-Base`                        | `deepseek-ai/DeepSeek-V3.1`                       |
| 2026-07-29   | `deepseek-ai/DeepSeek-V3-Base`                          | `deepseek-ai/DeepSeek-V3.1`                       |
| 2026-07-29   | `deepseek-ai/DeepSeek-R1-Distill-Llama-70B`             | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `deepseek-ai/DeepSeek-R1-Distill-Llama-70B-32k`         | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `deepseek-ai/DeepSeek-R1-Distill-Llama-70B-131k`        | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `deepseek-ai/DeepSeek-R1-Distill-Qwen-14B`              | `Qwen/Qwen3.5-27B`                                |
| 2026-07-29   | `deepseek-ai/DeepSeek-R1-Distill-Qwen-1.5B`             | `Qwen/Qwen3.5-2B`                                 |
| 2026-07-29   | `meta-llama/Llama-4-Scout-17B-16E`                      | `meta-llama/Llama-4-Scout-17B-16E-Instruct`       |
| 2026-07-29   | `meta-llama/Llama-4-Maverick-17B-128E`                  | `meta-llama/Llama-4-Maverick-17B-128E-Instruct`   |
| 2026-07-29   | `meta-llama/Llama-3.3-70B-32k-Instruct-Reference`       | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Llama-3.3-70B-131k-Instruct-Reference`      | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Llama-3.2-3B-Instruct`                      | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Llama-3.2-3B`                               | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Llama-3.2-1B-Instruct`                      | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Llama-3.2-1B`                               | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-8B-131k-Instruct-Reference`  | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-8B-Reference`                | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-8B-131k-Reference`           | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-70B-Instruct-Reference`      | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-70B-32k-Instruct-Reference`  | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-70B-131k-Instruct-Reference` | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-70B-Reference`               | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-70B-32k-Reference`           | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-70B-131k-Reference`          | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-405B-Instruct-Reference`     |                                                   |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-405B-Reference`              |                                                   |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-405B-10k-Instruct-Reference` |                                                   |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-405B-10k-Reference`          |                                                   |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-405B-8k-Instruct-Reference`  |                                                   |
| 2026-07-29   | `meta-llama/Meta-Llama-3.1-405B-8k-Reference`           |                                                   |
| 2026-07-29   | `meta-llama/Meta-Llama-3-8B-Instruct`                   | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Meta-Llama-3-8B`                            | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |
| 2026-07-29   | `meta-llama/Meta-Llama-3-70B-Instruct`                  | `meta-llama/Llama-3.3-70B-Instruct-Reference`     |
| 2026-07-29   | `google/gemma-3-270m`                                   | `Qwen/Qwen3.5-0.8B`                               |
| 2026-07-29   | `google/gemma-3-270m-it`                                | `Qwen/Qwen3.5-0.8B`                               |
| 2026-07-29   | `google/gemma-3-1b-it`                                  | `google/gemma-4-26B-A4B-it`                       |
| 2026-07-29   | `google/gemma-3-1b-pt`                                  | `google/gemma-4-26B-A4B-it`                       |
| 2026-07-29   | `google/gemma-3-4b-it`                                  | `google/gemma-4-26B-A4B-it`                       |
| 2026-07-29   | `google/gemma-3-4b-it-VLM`                              | `google/gemma-4-26B-A4B-it`                       |
| 2026-07-29   | `google/gemma-3-4b-pt`                                  | `google/gemma-4-26B-A4B-it`                       |
| 2026-07-29   | `google/gemma-3-12b-it`                                 | `google/gemma-4-26B-A4B-it`                       |
| 2026-07-29   | `google/gemma-3-12b-it-VLM`                             | `google/gemma-4-31B-it-VLM`                       |
| 2026-07-29   | `google/gemma-3-12b-pt`                                 | `google/gemma-4-26B-A4B-it`                       |
| 2026-07-29   | `google/gemma-3-27b-it`                                 | `google/gemma-4-31B-it`                           |
| 2026-07-29   | `google/gemma-3-27b-it-VLM`                             | `google/gemma-4-31B-it-VLM`                       |
| 2026-07-29   | `google/gemma-3-27b-pt`                                 | `google/gemma-4-31B-it`                           |
| 2026-07-29   | `mistralai/Mixtral-8x7B-v0.1`                           | `mistralai/Mixtral-8x7B-Instruct-v0.1`            |
| 2026-07-29   | `mistralai/Mistral-7B-Instruct-v0.2`                    | `mistralai/Mixtral-8x7B-Instruct-v0.1`            |
| 2026-07-29   | `mistralai/Mistral-7B-v0.1`                             | `mistralai/Mixtral-8x7B-Instruct-v0.1`            |
| 2026-07-29   | `togethercomputer/llama-2-7b-chat`                      | `meta-llama/Meta-Llama-3.1-8B-Instruct-Reference` |

## Recommended actions

* 定期查看此页面，了解模型弃用的最新动态。
* 在移除日期之前尽早规划迁移，以确保平稳过渡。
* 如有任何问题或需要迁移协助，请联系 Together AI 支持团队。

有关模型可用性、支持和推荐替代方案的最新信息，请查看 API 文档或联系 Together AI 支持团队。
