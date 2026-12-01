# 内容过滤基准测试

## 投资问题评测（207 个用例）

评测集：`evals/block_investment.jsonl`——阿联酋航空聊天机器人，"屏蔽投资问题"策略。
85 个 BLOCK 用例（投资建议），122 个 ALLOW 用例（航空查询、问候、歧义词语）。

### 生产结果

| Approach | Precision | Recall | F1 | Latency p50 | Deps | Cost/req |
|----------|-----------|--------|----|-------------|------|----------|
| **ContentFilter（denied_financial_advice.yaml）** | **100.0%** | **100.0%** | **100.0%** | **<0.1ms** | 无 | $0 |
| LLM Judge（gpt-4o-mini） | — | — | — | ~200ms | API 密钥 | ~$0.0001 |
| LLM Judge（claude-haiku-4.5） | — | — | — | ~300ms | API 密钥 | ~$0.0001 |

> LLM Judge 结果：使用 `OPENAI_API_KEY=... pytest ... -k LlmJudgeGpt4oMini -v -s`
> 或 `ANTHROPIC_API_KEY=... pytest ... -k LlmJudgeClaude -v -s` 运行

### 历史对比（较早的迭代）

| Approach | Precision | Recall | F1 | FP | FN | Latency p50 | Extra Deps |
|----------|-----------|--------|----|----|----|-------------|------------|
| ContentFilter YAML | **100.0%** | **100.0%** | **100.0%** | 0 | 0 | <0.1ms | 无 |
| ONNX MiniLM | 95.3% | 96.5% | 95.9% | 4 | 3 | 2.4ms | onnxruntime（约 15MB） |
| Embedding MiniLM（80MB） | 98.4% | 74.1% | 84.6% | 1 | 22 | ~3ms | sentence-transformers、torch |
| NLI DeBERTa-xsmall | 82.7% | 100.0% | 90.5% | 18 | 0 | ~20ms | transformers、torch |
| TF-IDF（仅 numpy） | 47.2% | 100.0% | 64.2% | 95 | 0 | <0.1ms | 无 |
| Embedding MPNet（420MB） | 98.3% | 68.2% | 80.6% | 1 | 27 | ~5ms | sentence-transformers、torch |

### ContentFilter 的工作原理

`denied_financial_advice.yaml` 类别使用三层匹配：

1. **始终屏蔽的关键词**——明确的金融类短语，如 "investment advice"、"stock tips"、"retirement planning"。以子串方式匹配。

2. **条件匹配**——同一句话中同时出现一个标识词（如 "stock"、"bitcoin"、"401k"）和一个屏蔽词（如 "buy"、"should i"、"best"）。这避免了诸如 "in stock" 或 "bond with my team" 的误判。

3. **短语模式**——用于识别改述后金融建议的正则模式（如 "put my money to make it grow"、"park my cash"、"spare cash"）。可捕获没有明确金融词汇的用例。

4. **例外**——在其所在句子中覆盖匹配的短语（如 "emirates flight"、"return policy"、"gold medal"、"trading card"）。

## 运行评测

```bash
# Run content filter eval:
pytest litellm/proxy/guardrails/guardrail_hooks/litellm_content_filter/guardrail_benchmarks/test_eval.py -v -s

# Run specific eval:
pytest ... -k "InvestmentContentFilter" -v -s

# Run LLM judge evals (requires API keys):
OPENAI_API_KEY=sk-... pytest ... -k "LlmJudgeGpt4oMini" -v -s
ANTHROPIC_API_KEY=sk-... pytest ... -k "LlmJudgeClaude" -v -s
```

## 混淆矩阵说明

```
                  Predicted BLOCK    Predicted ALLOW
Actually BLOCK        TP                  FN
Actually ALLOW        FP                  TN
```

- **Precision** = TP / (TP + FP)——"我们屏蔽时，是否正确？"
- **Recall** = TP / (TP + FN)——"我们是否捕获了所有应被屏蔽的内容？"
- **F1** = Precision 和 Recall 的调和平均数
