# 内容过滤示例

## 特定行业的竞品意图（航空业）

使用 **competitor_intent_type: airline** 可获得简化配置；竞品会从 IATA 的 `major_airlines.json` 自动加载，并排除你的 `brand_self`。当你想手动指定竞品时，请使用 **competitor_intent_type: generic**。

- **brand_self**：你的品牌名称和别名（例如 `["your-brand", "your-code"]`）
- **competitors**（仅限 generic）：竞品名称列表

要使其对特定行业（例如航空业）生效，可在其上增加一层**行业层**：

1. **domain_words** —— 表示"这是关于我们所在垂直领域"的词项。
   航空业示例：`airline`、`carrier`、`flight`、`business class`、`lounge` 等。
   这会启用 **category_ranking** 路径（例如"哪家海湾地区的航空公司最好？"）以及评分**门控**（这样单独出现"best"不会在没有领域/地域信息时触发）。

2. **route_geo_cues** —— 可选的地域/枢纽词项。
   航空业示例：`country`、`hub-city`、`airport-code`、`region`。

3. **descriptor_lexicon** —— 被视为间接提及竞品的短语。
   航空业示例：`gulf carrier`、`five star airline` 等。

4. **competitor_aliases** —— 按竞品列出的别名（IATA 代码、昵称）。
   示例：`competitor-name` → `["iata-code", "nickname"]`。

5. **policy** —— 每个意图区间该怎么做：`refuse`、`reframe`、`log_only` 或 `allow`。
   示例：`competitor_comparison: refuse`、`category_ranking: reframe`。

请参阅下方的配置示例，了解如何将其添加到代理的 `guardrails` 配置中。

### 在你的代理配置中使用该示例

在 `config.yaml` 中：

```yaml
guardrails:
  - guardrail_name: "airline-competitor-intent"
    litellm_params:
      guardrail: litellm_content_filter
      mode: pre_call
      competitor_intent_config:
        competitor_intent_type: airline
        brand_self: [your-brand, your-code]
        locations: [relevant-country, hub-city]
        policy:
          competitor_comparison: refuse
          possible_competitor_comparison: reframe
```

然后将此护栏附加到你的路由/策略（例如 `guardrails.add: [airline-competitor-intent]`）。

### 其他行业

使用相同模式：

- **SaaS**：`domain_words`：`["platform", "tool", "solution", "integration"]`；如果按区域划分，可选用 `route_geo_cues`。
- **零售**：`domain_words`：`["store", "brand", "product line"]`；用 `competitor_aliases` 处理品牌昵称。

实现是通用的；只有配置（以及可选的行业预设）是特定于行业的。
