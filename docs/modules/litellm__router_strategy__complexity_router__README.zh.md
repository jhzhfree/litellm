# 复杂度路由器

一种按复杂度对请求进行分类并将它们路由到合适模型的路由策略。默认基于规则的分类器在本地完成评分。可选分类器和缓存感知路由可能会发起提供商调用

## 概览

与基于嵌入匹配的语义 `auto_router` 不同，`complexity_router` 使用跨多个维度的加权规则评分来分类请求复杂度。这种方法：

- **零外部 API 调用** - 所有评分都在本地完成
- **亚毫秒级延迟** - 每次分类通常 <1ms
- **行为可预测** - 基于规则的评分是确定性的
- **完全可配置** - 权重、阈值和关键词列表都可以自定义

## 工作原理

默认的 `classifier_type: heuristic` 会在 7 个维度上为每个请求评分。这些权重、关键词列表和分数边界适用于加权启发式评分器。[`heuristic_v2`](#heuristic-v2) 使用独立的成功概率预测器

| 维度 | 描述 | 权重 |
|-----------|-------------|--------|
| `tokenCount` | 短提示词 = 简单，长 = 复杂 | 0.10 |
| `codePresence` | 代码关键词（function、class 等） | 0.30 |
| `reasoningMarkers` | “step by step”、“think through” 等 | 0.25 |
| `technicalTerms` | 领域复杂度指标 | 0.25 |
| `simpleIndicators` | “what is”、“define”（负权重） | 0.05 |
| `multiStepPatterns` | “first...then”、编号步骤 | 0.03 |
| `questionComplexity` | 多个问号 | 0.02 |

加权和通过可配置的边界映射到层级：

| 层级 | 分数范围 | 下方边界键 | 典型用途 |
|------|-------------|-----------------------|-------------|
| SIMPLE | < 0.15 | - | 基础问题、问候 |
| MEDIUM | 0.15 - 0.35 | `simple_medium` | 标准查询 |
| COMPLEX | 0.35 - 0.60 | `medium_complex` | 技术类、多部分请求 |
| REASONING | > 0.60 | `complex_reasoning` | 思维链、分析 |

层级名称是默认值，你可以通过 [`tier_labels`](#renaming-the-tiers) 重命名。三个 `tier_boundaries` 键以这些默认名称命名，但它们是评分器旋钮，而不是层级：每个键都表示两个梯级之间的间隔，并按名称持久化到每条路由决策中，因此无论你怎么称呼层级，它们都保持 `simple_medium` / `medium_complex` / `complex_reasoning`。上表会告诉已重命名的部署它正在调整哪个旋钮。

## 配置

### 基本配置

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        tiers:
          SIMPLE: gpt-4o-mini
          MEDIUM: gpt-4o
          COMPLEX: claude-sonnet-4
          REASONING: o1-preview
```

每个层级也可以使用带有请求参数覆盖的模型条目。层级值可以是模型字符串、单个对象，也可以是混合了字符串和对象的列表。对象条目必须包含模型名称，并且可以包含任意 LiteLLM 请求参数。模型名称仍然必须解析为 `model_list` 中的一个部署；此配置不会创建一个部署

```yaml
        tiers:
          COMPLEX: opus
          REASONING:
            - model_name: opus
              litellm_params:
                reasoning_effort: xhigh
            - abc
```

### 选择启用提示词缓存成本

设置 `cache_aware_routing: true` 后，会在分类时考虑观察到的提示词缓存节省。该选项默认关闭。当同一层级或更高层级中的模型已“预热”，并且其预估输入和输出成本严格更低时，它可以替换分类出的模型。缓存节省永远不会降低所要求的层级

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        cache_aware_routing: true
        cache_aware_routing_output_tokens: 1024
        cache_aware_routing_timeout_ms: 2000
        context_compaction: false
        tiers:
          SIMPLE: haiku
          COMPLEX: sonnet
  - model_name: haiku
    litellm_params:
      model: anthropic/claude-haiku-4-5
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: sonnet
    litellm_params:
      model: anthropic/claude-sonnet-5
      api_key: os.environ/ANTHROPIC_API_KEY
```

此首个版本支持代理原生的 `POST /v1/messages` 端点与 Anthropic、文本和客户端工具配合使用，并支持一个显式的消息内容 `cache_control` 断点。每个层级必须只命名一个含有一个部署的模型组。默认的 v3 限流器必须启用。它使用与 `/cost/predict-cache` 相同的观察结果和词元计数；它不会预热缓存，也不会代表应用启用提供商缓存

代理必须观察到：在同一调用方密钥、部署、提供商密钥和模型下，针对候选模型匹配前缀发生过一次成功的缓存读取或写入。新的观察结果允许缓存折扣；缺失或过期的证据则不允许。提供商驱逐仍可能让预期的命中变成未命中

比较内容包括未缓存输入、按请求 TTL 计算的缓存写入、缓存读取和预期输出词元。将 `cache_aware_routing_output_tokens` 设置为你的工作负载预期响应长度；默认值为 1024，并且会分别受每个模型有效输出上限的限制。当 `max_tokens_from_tier_model: true`（默认）时，这是模型已知的输出上限；当该选项关闭或未知时，则使用调用方的 `max_tokens`。完整的有效输出限制连同计数后的输入，必须适合候选模型的已知限制。自定义部署价格会被遵守

预测对每个被比较的模型最多发起两次词元计数请求。这些请求会消耗限流和并发容量并增加延迟。默认总超时为两秒；超时、缺失的计数或价格以及预测失败都会保留分类出的路由。当没有符合条件的“预热”备选模型时，不会发起任何提供商计数请求

会话亲和性、用户轮次分类、自适应路由、路由插件、自定义层级阶梯、层级池和按层级的参数覆盖都会保持原有行为，不做缓存调整。不支持的提供商或提示词形状、beta 请求头、自定义提供商端点、请求转换以及待处理的上下文压缩也是如此。按示例禁用上下文压缩，以免它重写预测出的提示词。别名标记应只包含路由配置以及限流、超时或标签设置

当缓存成本改变了模型时，路由决策会报告 `cause: prompt_cache_cost`。其信号包括原始模型、分类原因和两项预估成本

### 输出词元限制

在 `complexity_router_config` 下设置 `max_tokens_from_tier_model`，以选择如何确定路由请求的输出上限：

| 设置 | 有效输出上限 |
| --- | --- |
| `true`（默认） | 用所选模型组的上限替换调用方的限制 |
| `"clamp"` | 使用调用方正数限制与所选模型组上限中较小者 |
| `false` | 保留调用方的限制 |

Clamp 会读取 `max_tokens`、`max_completion_tokens` 和 `max_output_tokens`。如果提供了多个，则使用最小的正值。如果没有正数调用方限制，则使用模型上限。例如，调用方请求 100 个词元时，在上限为 32,768 的模型上保留该限制；请求 100,000 个词元时会被限制为 32,768。重新路由使用原始调用方预算，缓存感知成本估算使用相同的有效上限

所有模式都会保留层级自身 `litellm_params` 中的显式输出限制。未知上限会让调用方的值保持不变。在仪表板中，选择 **Advanced settings > Compatibility > Output token limit** 下的 **Respect caller budget** 即可启用 clamp。

### 能力预测

设置 `classifier_type: capability` 以使用 [NVIDIA NeMo Switchyard 打包的能力分类器](https://github.com/NVIDIA-NeMo/Switchyard/blob/main/crates/libsy/src/prompts/capability-classifier/prompt.md)。该分类器会预测高效模型完成整个任务的概率，识别适用的能力卡边界，并将路由选择交给确定性的阈值策略

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        classifier_type: capability
        classifier_llm_config:
          model: classifier-model
        capability_classifier_config:
          efficient_tier: SIMPLE
          capable_tier: REASONING
          base_threshold: 0.5
          threshold_step: 0.1
        tiers:
          SIMPLE:
            - efficient-model-a
            - efficient-model-b
          REASONING: capable-model
```

结构化分类器判定包含 `crux`、`primary_rule`、`capability_boundary` 和 `p_solve`。策略按如下方式计算所需的求解概率

- `supported`：`base_threshold`
- `uncertain` 或 `unmatched`：`base_threshold + threshold_step`
- `unsupported`：`base_threshold + 2 * threshold_step`

当 `p_solve` 大于或等于调整后的阈值时，选择高效层级。否则选择能力层级。格式错误、不一致、为空或不可用的判定始终失效保护到能力层级。`base_threshold` 是必填项，`threshold_step` 默认为 `0`，二者调整后的最大阈值不得超过 `1`

分类器接收打包的 Switchyard 系统提示词、开头的用户任务以及最新的用户追问（如果存在）。不发送调用方系统消息、助手轮次和中间工具结果。分类器调用使用严格的 JSON Schema 输出，并沿用现有的分类器超时、熔断器、归因、脱敏、推理强度和可选视觉设置

`efficient_tier` 和 `capable_tier` 命名带有已配置模型池的内置复杂度层级。预测仍然只做一次二元质量决策，而普通层级池可以包含多个等价部署。会话亲和性、关键词覆盖、计划模式下限、模态检查以及其他分类后的复杂度路由器控制仍然适用

路由决策会记录调整后的阈值和完整有效的预测结果：`classifier_p_solve`、`classifier_capability_boundary`、`classifier_primary_rule` 和 `classifier_crux`。提示词脱敏会移除 `classifier_crux`，但保留审计决策所需的派生字段

#### 校准求解概率

在 `capability_classifier_config` 下提供拟合好的单调 logit 校准，以在应用阈值之前转换预测结果。校准是选择启用项；未启用时路由器使用原始概率。请在单独的训练仓库中基于基准结果拟合系数，在验证集上选择阈值，并在未触碰过的评估集上报告质量和成本

```yaml
capability_classifier_config:
  efficient_tier: SIMPLE
  capable_tier: REASONING
  base_threshold: 0.66
  threshold_step: 0
  max_output_tokens: 512
  response_format: json_object
  calibration:
    version: your-benchmark-artifact-v1
    slope: 1.0
    intercept: 0.0
```

示例系数是恒等映射，并非训练得到的校准。映射为 `sigmoid(slope * logit(clip(p_solve, 1e-6, 1-1e-6)) + intercept)`。slope 必须非负，因此校准不会改善排序。它可以让概率更准确、阈值更易于解释。版本会被记录用于审计；路由器不会检查某个产物是否与裁判、能力卡、高效求解器或代理运行框架匹配。运维人员必须保持这些要素一致，并在它们发生变化时重新拟合

日志保留 `classifier_p_solve` 并新增 `classifier_calibrated_p_solve` 和 `classifier_calibration_version`。`classifier_threshold` 会与校准后的概率比较。无效判定仍然路由到能力层级

`response_format` 默认为 `json_schema`。对于支持 JSON 对象但不支持严格 schema 的端点，`json_object` 会将相同的 schema 追加到未改动的能力提示词中，并保留本地严格校验。设置 `classifier_llm_config.timeout_ms` 以覆盖实测的裁判延迟；本地裁判可能需要比默认 3000 ms 更长的时间。`max_output_tokens` 仍然默认为 4096；512 是针对简短、非推理裁判的显式基准设置

对于受控的整任务基准测试，请使用 `adaptive: false`、`session_affinity: true`，并为每个任务和策略分支使用唯一的会话 ID。只衡量能力策略时，请禁用关键词、计划模式、日常维护和其他可选覆盖。启用自适应选择时，它不能选择低于能力决策的层级，包括能力层级回退

可以通过 YAML 或模型管理 API 配置能力预测。仪表板在未触碰的保存操作中会保留其分类器和校准；它不提供能力卡编辑器

### Heuristic v2

设置 `classifier_type: heuristic_v2`，使用捆绑的已校准成功概率模型进行分类，而不是使用手写的加权评分器

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        classifier_type: heuristic_v2
        heuristic_v2_success_threshold: 0.9
        tiers:
          SIMPLE: luna
          MEDIUM: terra
          COMPLEX: sol
          REASONING: sol-ultra
```

不需要分类器模型调用，也不需要按模型训练数据。分类器使用来自捆绑 UltraFeedback 产物的全局层级质量、请求类型质量和相似请求群组。群组按请求类型、长度、代码和数学标记、选择题格式以及非 ASCII 字符占比对提示词进行分组。每个层级的全局估计为 `(successes + 1) / (observations + 2)`。请求类型和群组的估计会将它们的成功数和观察数与更宽泛的估计作为先验结合起来，因此稀疏或缺失的统计会回退到更宽泛的数据。预测器会估计每个层级的成功率，强制概率单调，并返回第一个满足成功阈值的层级；如果没有层级满足，则返回 REASONING。现有的复杂度路由器层级池随后从该层级中选择并派发模型

`heuristic_v2` 不读取 `reasoning_keywords`，也不应用 `reasoning_override_min_score`，即使下限为 `0`。加权评分器的关键词列表、`dimension_weights`、`token_thresholds` 和 `tier_boundaries` 都不会影响 v2 的概率或层级选择。当某个链选择 `local_heuristic: heuristic_v2` 时也是如此。请使用 `classifier_type: heuristic` 来启用[推理标记覆盖](#reasoning-override)。独立的 `keyword_tier_rules` 路由覆盖仍然会在分类之前运行

将 `heuristic_v2_success_threshold` 设置为 0 到 1 之间的值，以覆盖产物中的阈值。例如，`0.9` 要求预测成功概率至少为 90%。更高的阈值偏向能力更强的层级。省略该设置或将其设为 `null` 时使用产物的 `routing_threshold`，捆绑产物中为 `0.75`。覆盖不会改变预测概率

在仪表板中，选择 Advanced: Classification Method 下的 Heuristic v2，并设置 Success threshold。清空该字段可恢复产物默认值

支出日志会记录 `routing_decision.cause: heuristic_v2`、检测到的请求类型和全部四项预测概率。现有的 `classifier_type: heuristic` 配置保持原始加权评分器不变

### 重命名层级

`tier_labels` 让你用自己的术语称呼四个层级：

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        tier_labels:
          SIMPLE: Cheap
          MEDIUM: Standard
          COMPLEX: Premium
          REASONING: Deep
        tiers:
          SIMPLE: gpt-5-nano
          MEDIUM: gpt-5-mini
          COMPLEX: gpt-5
          REASONING: o3
```

标签仅用于显示。每个配置键都保持规范形式，因此 `tiers`、`keyword_tier_rules[].tier` 和 `tier_boundaries` 都按原样书写，不带标签。部分映射是允许的，未列出的任何层级都会保留默认名称。两个层级不能共用同一个标签，标签也不能是另一个层级的规范名称，因为这两种情况都会让日志行产生歧义。

名称显示在哪里取决于你的分类器。在默认启发式评分器下，它们只是装饰：评分器将加权分数映射到某个梯级，从不读取层级名称，因此重命名只会改变你在仪表板和支出日志中看到的内容，别无其他影响。在 `classifier_type: llm` 下，标签同时也是分类器推理所用评分标准中的名称以及它必须返回的值，因此更清晰的名称可以让它的选择更准确。无论哪种情况，这些名称都是面向运维人员的，API 调用方永远看不到它们。

支出日志保持 `routing_decision.tier` 为规范名称，以便重命名前后的行保持可比，并在你重命名的层级上新增 `routing_decision.tier_label`。

### 完整配置

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        # Display names for the tiers (optional, config keys stay canonical)
        tier_labels:
          SIMPLE: Cheap
          MEDIUM: Standard
          COMPLEX: Premium
          REASONING: Deep

        # Tier to model mapping
        tiers:
          SIMPLE: gpt-4o-mini
          MEDIUM: gpt-4o
          COMPLEX: claude-sonnet-4
          REASONING: o1-preview

        # Tier boundaries (normalized scores)
        tier_boundaries:
          simple_medium: 0.15
          medium_complex: 0.35
          complex_reasoning: 0.60

        # Token count thresholds
        token_thresholds:
          simple: 15    # Below this = "short" (default: 15)
          complex: 400  # Above this = "long" (default: 400)

        # Dimension weights (must sum to ~1.0)
        dimension_weights:
          tokenCount: 0.10
          codePresence: 0.30
          reasoningMarkers: 0.25
          technicalTerms: 0.25
          simpleIndicators: 0.05
          multiStepPatterns: 0.03
          questionComplexity: 0.02

        # Override default keyword lists
        code_keywords:
          - function
          - class
          - def
          - async
          - database

        reasoning_keywords:
          - step by step
          - think through
          - analyze

        # Fallback model if tier cannot be determined
        default_model: gpt-4o

        # Replace a routed model that cannot take image input (default: false)
        modality_routing: true

        # Let that replacement also override a kept session pin, for image turns only (default: false)
        modality_pin_override: true

        # Refreshes on every pin reuse, so this is idle time rather than total session length (default: 3600)
        session_affinity_ttl_seconds: 300
```

## 自定义维度

在 `complexity_router_config` 下添加 `custom_dimensions`，让领域关键词或正则模式拥有自己的加权信号

```yaml
custom_dimensions:
  - name: internalFrameworks
    weight: 0.9
    keywords: [orbitmesh, fluxgate]
  - name: sqlMigration
    weight: 0.7
    patterns: ['\b(create|alter|drop)\s{1,4}table\b']
  - name: dataPipeline
    weight: 0.4
    scoring_mode: match_count
    keywords: [airflow, dbt, snowflake]
```

当任一匹配器命中当前提问时，每个维度贡献一次其权重。重复匹配不会增加权重。内置分数和层级边界不变，总分不会重新归一化。关键词使用现有的不区分大小写的词边界和 CJK 规则。正则在前 2048 个字符中不区分大小写地搜索，并在配置校验和路由器初始化时编译，而不会按请求编译

`scoring_mode` 是可选的，默认为 `binary`，即上述行为。`match_count` 根据命中的不同匹配器数量为该维度评分：没有命中得 0 且不发出信号，命中一个得权重的一半，命中两个或更多得完整权重。同一个匹配器重复出现不会提高计数；关键词在忽略大小写时视为不同，模式按源字符串区分，关键词和模式始终彼此不同。一旦达到所选模式的最大值就停止匹配，因此 binary 维度仍然会在第一次命中时停止。没有该字段的现有配置保持 binary 评分和相同的调参指纹，因此只有当该字段设置为 `match_count` 时才算作一次调参变更

### API 与仪表板中的权重

API 和 YAML 按写入的值原样存储。 `dimension_weights` 映射和内联自定义权重会按字面读取，缺失的已知内置名称得分为零，并且不会对向量做任何重新归一化，因此总和不是 1 也是合法的，并会相应地评分。仪表板的启发式评分编辑器是唯一会重新平衡的地方：在那里编辑一个权重会保持该权重，并将剩余部分重新分配给草稿中的其他活动维度，然后 Save 会发送得到的显式值，后端按写入的值存储和评分。打开路由器、应用预设、编辑匹配器、更改 `scoring_mode` 或保存无关字段都不会对现有权重做归一化

只有使用启发式 v1 的 `heuristic`、`heuristic_first` 和 `hybrid` 接受自定义维度。每个名称必须是唯一的 ASCII 标识符，以字母开头，最多 64 个字符，并且不能复用内置维度名称或 `dimension_weights` 中的键。内联设置其权重，必须大于零且至多为 1

模式会在配置时按照一种语法检查，该语法在最坏情况下对 2048 个字符也只需几毫秒。每个量词都需要一个不超过 64 的显式上界，并且必须重复单个字符或字符类，因此 `\s{1,4}` 可以接受，而 `\s+`、`(a|aa){0,12}` 和 `(?:ab){0,64}` 会被拒绝。反向引用、环视、原子组和占有量词也会被拒绝。随后会为每个模式计算成本：分支和重复长度会成倍增加引擎重试的方式，模式中后面的每一部分都会按能够到达它的每条路径计费一次，因此 `a?a?a?a?a?a?a?a?` 后跟一个很长的固定尾部会被拒绝，即使每个量词都很小。预算是每个模式 2048 个工作单元，整个路由器 8192 个。无效或超预算的模式会导致写入失败，并给出指出该模式和所违反规则的消息

限制为 16 个维度、每个维度 32 个关键词/模式合计、每个匹配器 256 个字符、每个维度 4096 个匹配器字符。匹配在请求路径上内联执行，没有超时，也没有工作线程，因为语法本身就是成本的边界。这些是路由提示，不是安全强制规则

现有的启发式 v1 调参配额涵盖自定义维度、它们的权重和评分模式：没有 auto-router 许可证时只能修改一个路由器，拥有权益时则不限制。省略 `custom_dimensions` 会保留现有评分。路由决策和支出日志会包含类似 `custom (sqlMigration)` 的信号，但不会记录配置的模式或匹配到的文本。该字段可通过 YAML、模型 API 或仪表板的启发式评分编辑器配置

## 用法

配置完成后，像使用其他模型一样使用模型名称：

```python
import litellm

response = litellm.completion(
    model="smart-router",  # Your complexity_router model name
    messages=[{"role": "user", "content": "What is 2+2?"}]
)
# Routes to SIMPLE tier (gpt-4o-mini)

response = litellm.completion(
    model="smart-router",
    messages=[{"role": "user", "content": "Think step by step: analyze the performance implications of implementing a distributed consensus algorithm for our microservices architecture."}]
)
# Routes to REASONING tier (o1-preview)
```

## 特殊行为

### 基于模态的能力路由

分类器只读取文本，因此携带图片的请求可能被分类为便宜的层级，并落到纯文本模型上，而该模型会以提供商 400 错误拒绝它，并且没有回退捕获该错误。启用 `modality_routing: true` 后，一个门控会检查每个已决定的放置：当路由到的模型被显式声明为 `supports_vision: false`（先看部署的 `model_info`，否则看模型成本映射；未映射的名称仍可路由，多部署组必须在每个部署上都接受），请求会被重新放置到最近的、更高层级中拥有能力模型的位置，重新选择时仍会应用路由插件，然后是 `default_model`（绝不用于插件路由器，也绝不用于有计划模式下限的决策），否则以清晰的 400 拒绝并指出路由器名称。该遍历只会向上，因此不会破坏计划模式下限；如果某个路由器唯一的视觉模型位于已决定层级之下，它会收到 400 和一条可操作的消息

同层级重新选择会保留决策原因，并在 `signals` 中添加 `modality:image`；层级变化或默认模型接管会记录 `cause: modality_escalation` 以及被替换的放置（`modality_escalated_from:<TIER>` 或 `modality_displaced_default_model`）。升级永远不会被会话亲和性固定；默认情况下，一个被保留的会话固定会绕过该门控：固定在纯文本模型上的会话即使收到图片也会保留该模型。

上下文窗口和模态恢复优先于默认模型。如果兼容层级无法服务，路由器会在使用 `default_model` 之前检查其余兼容的恢复层级。没有这些约束的容量失败会先尝试所选层级的同级模型，然后是默认模型

默认值必须适合上下文并接受请求的模态。它不能绕过路由插件或计划模式下限。即使路由器级别的调用前检查关闭，上下文适配仍使用自动路由器现有的缓冲区。缺失的上下文元数据保留现有的未知窗口行为

健康回退会在 `signals` 中记录 `cause: health_default_fallback` 和 `health_displaced:<MODEL>`。它不会替换会话的层级固定。自适应反馈保留实际服务的模型，但自适应候选池之外的默认模型不会成为普通候选

添加 `modality_pin_override: true` 可以解除最后一项豁免。图片轮次随后会像其他决策一样被重新放置，并记录 `cause: modality_pin_override`，无论层级是否变化，因为模型都离开了固定项。固定本身不会被改动：会话亲和性写入发生在门控上游，并存储会话自身的模型，因此下一个文本轮次会重放原始固定项，覆盖不会被固定下来。除非同时启用 `modality_routing`，否则它不起作用。

### 会话固定保留

在 `classification_mode: user_turn` 下，携带 `x-parent-session-id` 的子请求会对自己的新提问进行分类，并将层级存储在其自己的会话 ID 下。它的后续请求会复用该层级，而不会替换父请求的层级。现有的追踪分组、按层级模型亲和性和部署亲和性都会保留其会话身份。没有独立可用会话 ID 的子请求会在不存储层级固定的情况下进行分类。`session_affinity: true` 保持优先级和现有的共享固定行为

`session_affinity_ttl_seconds` 是会话亲和性选择的模型固定和部署固定的空闲窗口。每次复用固定的请求都会刷新其 TTL，因此持续发送请求的会话会保持固定。当窗口在无固定复用的情况下过去后，下一个请求会再次分类并创建新的固定。省略该设置时跟踪默认值 3600 秒。

### 任务中途停滞升级

一个较弱的模型在执行代理任务时可能卡住：它不断用相同参数调用同一个工具，或者同一个调用持续报错，而更强的模型本会打破循环。`stall_escalation_enabled: true` 会捕获这种情况，并将请求提升一个层级，这是用户输入升级关键词的自动对应机制：

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        stall_escalation_enabled: true
        stall_escalation_window: 6
        stall_escalation_repeat_threshold: 3
        tiers:
          SIMPLE: gpt-4o-mini
          MEDIUM: gpt-4o
          COMPLEX: claude-sonnet-4
          REASONING: o1-preview
```

检测查看的是助手自己的工具调用，而不是人类的消息。当最新的工具调用仍然属于某种卡住模式时，任务才算停滞：在最近的 `stall_escalation_window` 次调用中，它重复或报错至少 `stall_escalation_repeat_threshold` 次。随后层级会通过 `escalation_keywords` 使用的同一条 `_escalate_tier` 阶梯提升一步，并以已配置的最高层级为上限。它会读取两种工具调用形态：Anthropic Messages 的 `tool_use`/`tool_result` 块（包括 `is_error`）以及 chat-completions 的 `tool_calls`/`tool` 消息（它们没有标准错误标记，因此只按重复判断）。

以最新调用为锚点，可以避免已经恢复的任务因陈旧证据而被升级。一个模型三次尝试同一命令然后继续前进，这三次调用仍会在窗口中存在几轮；如果按窗口中某种模式出现次数最多来计数，就会把一个已经在取得进展的请求再次升级。锚点仍然在匹配之间留有空间，因此被一次无关查询打断的重试循环也算数。

没有会过期或泄漏的状态：检测会在每个被分类的轮次上根据该请求自己的消息列表重新运行，因此提升只会持续到最近的工具调用不再看起来卡住，并会在那时自动解除。这也意味着它读取整个对话，而不仅仅是从最新人类提问开始的轮次，因此像“再试一次”这样的普通追问不会丢弃之前的证据。升级会在 `routing_decision.signals` 中记录 `stall_escalation`；与 `escalation_keywords` 不同，它不会设置 `escalated`/`escalation_keyword` 这一对，因为那一对专用于关键词机制。

`stall_escalation_enabled` 不能与 `session_affinity` 或 `classification_mode: user_turn` 组合：两者都会在大多数轮次重放已有的路由决策而不是重新分类，因此检测永远看不到它需要查看的工具调用。它也不能与 `tier_definitions` 一起用，原因与 `escalation_keywords` 相同：二者都依赖内置层级的严重度顺序，而自定义层级集合没有定义该顺序。默认关闭。

### 启发式优先链式调用

`classifier_type: heuristic_first` 会在每个请求上运行本地评分器，并且只为评分器无法廉价放置的请求调用 LLM 分类器。它采用与 `classifier_type: llm` 相同的分类器设置，另加 `heuristic_first_max_tier`：

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        classifier_type: heuristic_first
        heuristic_first_max_tier: SIMPLE
        classifier_llm_config:
          model: gpt-5-mini
          reasoning_effort: low
        tiers:
          SIMPLE: gpt-4o-mini
          MEDIUM: gpt-4o
          COMPLEX: claude-sonnet-4
          REASONING: o1-preview
```

`classifier_llm_config.reasoning_effort` 只作用于内部分类器调用。省略它以保留分类器部署或提供商默认值，或设置为受支持的值（如 `none` 或 `low`）来覆盖该调用

当当前提问是包含 `encrypted_content` 的 Responses API `agent_message` 时，LLM 分类会保留加密任务并使用原生 Responses。这也会绕过 `heuristic_first` 和 `hybrid` 模式中的本地评分捷径。配置的分类器必须使用原生 OpenAI 或 Azure OpenAI Responses 部署，并且能够访问加密内容。提供商处理加密任务，分类器仍会动态选择层级

兼容性检查在常规部署选择之后进行。分类器组中已暂停的不兼容成员不会阻止符合条件的兼容部署对任务进行分类

不支持的分类器部署和提供商解密错误会使用现有的 `classifier_fallback` 策略。不会为加密任务引入固定层级。纯文本提问和只携带历史加密推理的请求会保留现有分类器路径

分类器调用有一次尝试的硬性截止时间。超时后，路由器会为该分类器打开一个进程内电路，并在 `classifier_llm_config.circuit_breaker_cooldown_seconds`（默认 30 秒）内让所有会话走 `classifier_fallback`。冷却结束后，一个请求会探测分类器，同时并发请求继续走回退。成功的探测会闭合电路；失败的探测会重新开始冷却。熔断器默认开启；设置 `classifier_llm_config.circuit_breaker_enabled: false` 可禁用它。默认回退是本地启发式评分器，因此分类器故障不会在路由器进程处理的每一轮或每个会话中重复其超时

使用默认的启发式 v1 时，当两个条件同时成立，请求会短路，即直接按评分器自己的层级路由而不调用分类器：评分器落在 `heuristic_first_max_tier` 或更低层级，并且它产生了至少一个信号。其余请求都会交给分类器，由分类器按通常方式决定。

信号要求正是防止它悄悄把所有请求路由到最便宜模型的关键。没有任何维度命中的提示词得分恰好为 0.0，低于 `simple_medium`，因此分数到层级的映射默认称其为 SIMPLE，而不是基于证据。大约一半的通用流量都是这样评分的。这些请求会转交给分类器，这正是配置分类器的意义。反过来也要注意：分数不是置信度，一个只触发了单个弱信号且仍低于边界的提示词确实会短路，因此更低的阈值换来准确性，更高的阈值换来节省。

`heuristic_first_max_tier` 命名一个内置层级，并且不能命名最高层级，因为那样会短路所有请求，使分类器不可达。不支持运维人员定义的层级集合（`tier_definitions`），因为评分器只产生内置层级。分类器调用失败时，回退方式与 `classifier_type: llm` 下完全相同，只是启发式结果是已经计算好的那个，而不是第二次评分

支出日志会在跳过分类器时把 `routing_decision.cause` 记录为 `heuristic_first_short_circuit`，在分类器运行时记录为 `llm_classifier`，从而按请求区分两者

设置 `local_heuristic: heuristic_v2` 可以改为链式调用训练好的预测器。其选中的层级必须满足 `heuristic_v2_success_threshold`，并且保持在 `heuristic_first_max_tier` 或更低层级，才能跳过裁判

省略 `local_heuristic` 会保留 v1。两种选择都会保留配置的分类器失败回退；启发式回退使用所选的本地评分器。V2 的短路和回退也会记录 `heuristic_v2_forecast`，其中包含用于决策的概率和成功阈值

### 混合模式

`classifier_type: hybrid` 也会先在本地评分，但它问的问题与 `heuristic_first` 不同。启发式优先问的是评分器的层级有多便宜，并对高于上限的一切付费调用分类器；混合模式问的是分数有多确定，只在分数接近层级边界时才付费调用分类器。一个确定的分数会在所有层级保留其层级，包括最昂贵的层级：

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        classifier_type: hybrid
        hybrid_boundary_margin: 0.03
        classifier_llm_config:
          model: gpt-4o-mini
        tiers:
          SIMPLE: gpt-4o-mini
          MEDIUM: gpt-4o
          COMPLEX: claude-sonnet-4
          REASONING: o1-preview
```

使用默认的启发式 v1 时，当分数距离每个活动边界都大于 `hybrid_boundary_margin` 时，请求会按评分器自己的层级路由。其余请求都会转交分类器：落在带状区域内的分数（毫厘之差就会命名相邻层级及其模型池），以及根本没有维度命中的提示词（它没有可确信的意见）。`hybrid_boundary_margin` 对此类型是必填的，在其他类型上会被拒绝，就像 `heuristic_first_max_tier` 对启发式优先是必填的一样，因此两种模式通过各自所需的旋钮来区分，而不是通过一个在不同类型下含义不同的共享字段。

请根据分数分布来选择边距，而不是凭直觉。评分器组合了一小组离散加权的维度，因此可达分数会聚集在参差的网格上，而不是平滑分布；扩大边距会一次性纳入整簇分数，而不只是多纳入几个请求。支出日志会在跳过分类器时把 `routing_decision.cause` 记录为 `hybrid_short_circuit`，在分类器运行时记录为 `llm_classifier`。

不支持运维人员定义的层级集合（`tier_definitions`），原因与启发式优先模式下相同：评分器只产生内置层级。分类器失败的行为与 `classifier_type: llm` 下完全相同。

对于 `local_heuristic: heuristic_v2`，所选层级必须满足 `heuristic_v2_success_threshold`。当所选层级或更低层级的任一概率与该阈值的距离在 `hybrid_boundary_margin` 之内，或没有层级满足阈值时，裁判就会介入。零边距仍会推迟恰好处于阈值的预测

### 推理覆盖

当用户消息匹配 `reasoning_keywords` 中 2 个或更多条目，并且加权分数达到 `reasoning_override_min_score` 时，加权启发式评分器会将其结果提升为 REASONING。下限默认跟随 `tier_boundaries.simple_medium`，除非另行设置。显式的 `0` 会将下限降为零，因此负加权分数仍然不符合条件。`heuristic_v2` 绕过此评分器，不应用覆盖

要基于这些推理关键词进行路由，请在现有 `complexity_router_config` 下设置以下内容，并保留你的层级映射

```yaml
classifier_type: heuristic
reasoning_override_min_score: 0
```

省略 `reasoning_keywords` 会使用内置列表，或者提供一个非空列表来替换它。这些评分关键词与 `keyword_tier_rules` 是分开的，后者可以在任一分类器运行之前选择层级

### 系统提示词处理

系统提示词中的推理标记**不会**触发推理覆盖。这可以防止像“Think step by step before answering”这样的系统提示词强制所有请求进入推理层级。

对于由 `claude-cli/` 或 `claude-code/` 用户代理标识的请求，LLM 分类器会省略调用方系统文本，以避免对环境、代理和技能目录进行分类。当前提问、配置的先前轮次上下文和轨迹信号保持不变。路由后的 completion 仍然接收原始系统文本。这也会排除只在 Claude Code 系统消息中提供的真实任务约束。其他客户端保留现有的系统上下文行为。浏览器路由预览没有客户端身份字段，因此保留该通用行为；检查 Claude Code 路由时请使用真实客户端。

### 运行框架提醒块

代理运行框架会以普通消息文本的形式将自身上下文注入对话。这些文本是管道设施，不是人类主动要求的内容，因此路由器会在分类和选择层级之前剥离完整的提醒块。一个只包含提醒块的轮次会被剥离为空并跳过，路由器会回退到最近一次真实提问

默认情况下，路由器会剥离完整的 `<system-reminder>` 块。对于带有 Codex 用户代理的请求，它还会剥离完整的 `<environment_context>`、`<recommended_plugins>`、`<user_instructions>` 和 `<environments_instructions>` 块，以及从固定标题前缀 `# AGENTS.md instructions for ` 到 `</INSTRUCTIONS>` 的仓库指令，无论仓库路径是什么。其他客户端会保留这些标签及其内容

代理会在请求元数据中记录传入的用户代理。SDK 调用方可以提供 `metadata.user_agent`（或在 Responses 请求上提供 `litellm_metadata.user_agent`），或者在客户端身份不可用时显式配置 `reminder_markers`

Codex 的 `Message Type: NEW_TASK` 包装及其委派任务负载仍可用于分类。清理适用于当前提问和被引用的先前轮次；路由后的请求保留其原始内容

在 `classification_mode: user_turn` 中，完整的纯文本提醒尾部会让前面的新提问仍然可用于分类。助手轮次和工具结果仍然标记后续轮次，包括与提醒文本一起携带的工具结果

`reminder_markers` 会用你的运行框架自己的分隔符替换这些默认值。许多运行框架会为每种代理类型使用不同的封装，因此请列出你发出的每一对：

```yaml
model_list:
  - model_name: smart-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        reminder_markers:
          - open: "<<<BEGIN_CONTEXT>>>"
            close: "<<<END_CONTEXT>>>"
          - open: "[[SUBAGENT_CONTEXT_BEGIN]]"
            close: "[[SUBAGENT_CONTEXT_END]]"
```

设置 `reminder_markers` 会替换所有内置配对，包括 Codex 标题配对，因此请包含你的运行框架仍需要的每一个默认配对。匹配不区分大小写。跨配对嵌套或重叠的块会被整体剥离。未闭合的分隔符不算块，会保留在原处，这样仅仅提到某个分隔符的散文不会被吃掉

### 代码检测

技术代码关键词不区分大小写地检测，包括：
- 语言关键字：`function`、`class`、`def`、`const`、`let`、`var`
- 操作：`import`、`export`、`return`、`async`、`await`
- 基础设施：`database`、`api`、`endpoint`、`docker`、`kubernetes`
- 动作：`debug`、`implement`、`refactor`、`optimize`

## 性能

- **分类时间**：通常 <1ms
- **内存占用**：极小（编译后的正则模式 + 关键词集合）
- **无外部依赖**：离线工作，无需 API 调用

## 与 auto_router 的比较

| 特性 | complexity_router | auto_router |
|---------|-------------------|-------------|
| 分类 | 基于规则的评分 | 语义嵌入 |
| 延迟 | <1ms | ~100-500ms（嵌入 API） |
| API 调用 | 无 | 需要嵌入模型 |
| 训练 | 无 | 需要语句示例 |
| 自定义 | 权重、关键词、阈值 | 语句示例 |
| 最适合 | 成本优化 | 意图路由 |

当你希望通过把简单查询路由到更便宜的模型来优化成本时，使用 `complexity_router`。当你需要语义意图匹配时（例如把“customer support”查询路由到专用模型），使用 `auto_router`。

## 实验性 LLM V2 分类器

LLM V2 将任务需求、可用验证和模型能力合并到一次裁判调用中。它会预测高效求解器和能力求解器的整任务成功率。路由器将它们的概率与显式配置的质量余量比较，并在分类失败时选择能力求解器

该分类器用于评估。除非提供匹配的按模型校准，否则其概率是原始预测，而估算的质量余量不是实测的质量保证。它需要两个模型组、两个求解器的画像，以及对其运行框架和预算的描述。此模式禁用自适应选择，使其无法覆盖预测。现有的用户轮次分类可以复用一个决策，直到用户改变任务

V2 会读取所有人类任务消息和追问，而不像复杂度分类器那样截断先前轮次或做助手摘要。因此较长的任务历史可能增加裁判成本或超出其上下文窗口，此时会回退到能力求解器。画像必须描述其模型组背后的每个部署，并且校准必须与正在评估的提示词、求解器设置和运行框架匹配
