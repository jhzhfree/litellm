export interface GuardrailPreset {
  provider: string;
  categoryName?: string;
  guardrailNameSuggestion: string;
  // A guardrail that both rewrites the request and repairs the response needs two
  // modes seeded, not one; the form already normalises either shape.
  mode: string | string[];
  defaultOn: boolean;
  decisionProvider?: string;
}

export const GUARDRAIL_PRESETS: Record<string, GuardrailPreset> = {
  // ── AI-SecurityGw Content Filter ──
  cf_denied_financial_zh: {
    provider: "LitellmContentFilter",
    categoryName: "denied_financial_advice_zh",
    guardrailNameSuggestion: "拒绝财务/投资建议（中文）",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_cn_discrimination: {
    provider: "LitellmContentFilter",
    categoryName: "cn_discrimination_zh",
    guardrailNameSuggestion: "中文歧视性内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_cn_illegal_activity: {
    provider: "LitellmContentFilter",
    categoryName: "cn_illegal_activity_zh",
    guardrailNameSuggestion: "中文商业违法违规内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_cn_rights_infringement: {
    provider: "LitellmContentFilter",
    categoryName: "cn_rights_infringement_zh",
    guardrailNameSuggestion: "中文侵犯他人合法权益内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_cn_core_values: {
    provider: "LitellmContentFilter",
    categoryName: "cn_core_values_zh",
    guardrailNameSuggestion: "社会主义核心价值观内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_prompt_injection_zh: {
    provider: "LitellmContentFilter",
    categoryName: "prompt_injection_zh",
    guardrailNameSuggestion: "提示注入防护（中文）",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_harmful_violence: {
    provider: "LitellmContentFilter",
    categoryName: "harmful_violence",
    guardrailNameSuggestion: "暴力与犯罪策划内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_harmful_self_harm: {
    provider: "LitellmContentFilter",
    categoryName: "harmful_self_harm",
    guardrailNameSuggestion: "自伤自杀内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_harmful_child_safety: {
    provider: "LitellmContentFilter",
    categoryName: "harmful_child_safety",
    guardrailNameSuggestion: "未成年人保护内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_harmful_illegal_weapons: {
    provider: "LitellmContentFilter",
    categoryName: "harmful_illegal_weapons",
    guardrailNameSuggestion: "非法武器与爆炸物内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_denied_insults: {
    provider: "LitellmContentFilter",
    categoryName: "denied_insults",
    guardrailNameSuggestion: "辱骂与人身攻击内容过滤",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_patterns: {
    provider: "LitellmContentFilter",
    guardrailNameSuggestion: "敏感信息模式匹配",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_keywords: {
    provider: "LitellmContentFilter",
    guardrailNameSuggestion: "关键词拦截",
    mode: "pre_call",
    defaultOn: false,
  },
  block_code_execution: {
    provider: "BlockCodeExecution",
    guardrailNameSuggestion: "代码执行拦截",
    mode: "pre_call",
    defaultOn: false,
  },
  cf_competitor_intent: {
    provider: "LitellmContentFilter",
    guardrailNameSuggestion: "竞品名称拦截",
    mode: "pre_call",
    defaultOn: false,
  },

  // ── Decision Models ──
  dm_typesafe_jev: {
    provider: "DecisionModel",
    guardrailNameSuggestion: "TypeSafe Jev",
    mode: "pre_call",
    defaultOn: false,
    decisionProvider: "typesafe",
  },
  dm_perplexity: {
    provider: "DecisionModel",
    guardrailNameSuggestion: "Perplexity Decision",
    mode: "pre_call",
    defaultOn: false,
    decisionProvider: "perplexity",
  },
  dm_microsoft: {
    provider: "DecisionModel",
    guardrailNameSuggestion: "Microsoft Decision Model",
    mode: "pre_call",
    defaultOn: false,
    decisionProvider: "azure_ai",
  },
  dm_openai: {
    provider: "DecisionModel",
    guardrailNameSuggestion: "OpenAI Decision Model",
    mode: "pre_call",
    defaultOn: false,
    decisionProvider: "openai",
  },
  dm_databricks: {
    provider: "DecisionModel",
    guardrailNameSuggestion: "Databricks Decision Model",
    mode: "pre_call",
    defaultOn: false,
    decisionProvider: "databricks",
  },

  // ── Partner Guardrails ──
  presidio: {
    provider: "PresidioPII",
    guardrailNameSuggestion: "Presidio PII",
    mode: "pre_call",
    defaultOn: false,
  },
  bedrock: {
    provider: "Bedrock",
    guardrailNameSuggestion: "Bedrock Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  lakera: {
    provider: "Lakera",
    guardrailNameSuggestion: "Lakera",
    mode: "pre_call",
    defaultOn: false,
  },
  openai_moderation: {
    provider: "OpenaiModeration",
    guardrailNameSuggestion: "OpenAI Moderation",
    mode: "pre_call",
    defaultOn: false,
  },
  google_model_armor: {
    provider: "ModelArmor",
    guardrailNameSuggestion: "Google Cloud Model Armor",
    mode: "pre_call",
    defaultOn: false,
  },
  guardrails_ai: {
    provider: "GuardrailsAi",
    guardrailNameSuggestion: "Guardrails AI",
    mode: "pre_call",
    defaultOn: false,
  },
  zscaler: {
    provider: "ZscalerAiGuard",
    guardrailNameSuggestion: "Zscaler AI Guard",
    mode: "pre_call",
    defaultOn: false,
  },
  panw: {
    provider: "PanwPrismaAirs",
    guardrailNameSuggestion: "PANW Prisma AIRS",
    mode: "pre_call",
    defaultOn: false,
  },
  cisco_ai_defense: {
    provider: "CiscoAiDefense",
    guardrailNameSuggestion: "Cisco AI Defense",
    mode: "pre_call",
    defaultOn: false,
  },
  noma: {
    provider: "Noma",
    guardrailNameSuggestion: "Noma Security",
    mode: "pre_call",
    defaultOn: false,
  },
  aporia: {
    provider: "AporiaAi",
    guardrailNameSuggestion: "Aporia AI",
    mode: "pre_call",
    defaultOn: false,
  },
  aim: {
    provider: "Aim",
    guardrailNameSuggestion: "AIM Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  cato_networks: {
    provider: "Cato Networks",
    guardrailNameSuggestion: "Cato Networks Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  prompt_security: {
    provider: "PromptSecurity",
    guardrailNameSuggestion: "Prompt Security",
    mode: "pre_call",
    defaultOn: false,
  },
  lasso: {
    provider: "Lasso",
    guardrailNameSuggestion: "Lasso Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  pangea: {
    provider: "Pangea",
    guardrailNameSuggestion: "Pangea Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  enkryptai: {
    provider: "Enkryptai",
    guardrailNameSuggestion: "EnkryptAI",
    mode: "pre_call",
    defaultOn: false,
  },
  javelin: {
    provider: "Javelin",
    guardrailNameSuggestion: "Javelin Guardrails",
    mode: "pre_call",
    defaultOn: false,
  },
  pillar: {
    provider: "Pillar",
    guardrailNameSuggestion: "Pillar Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  akto: {
    provider: "Akto",
    guardrailNameSuggestion: "Akto Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  promptguard: {
    provider: "Promptguard",
    guardrailNameSuggestion: "PromptGuard",
    mode: "pre_call",
    defaultOn: false,
  },
  xecguard: {
    provider: "Xecguard",
    guardrailNameSuggestion: "XecGuard",
    mode: "pre_call",
    defaultOn: false,
  },
  deepkeep: {
    provider: "Deepkeep",
    guardrailNameSuggestion: "DeepKeep AI Firewall",
    mode: "pre_call",
    defaultOn: false,
  },
  repelloai: {
    provider: "Repelloai",
    guardrailNameSuggestion: "RepelloAI Argus",
    mode: "pre_call",
    defaultOn: false,
  },
  straiker: {
    provider: "Straiker",
    guardrailNameSuggestion: "Straiker Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
  alice: {
    provider: "Alice",
    guardrailNameSuggestion: "Alice",
    mode: "pre_call",
    defaultOn: false,
  },
  agent_365: {
    provider: "Agent365",
    guardrailNameSuggestion: "Microsoft Agent 365 Guardrail",
    mode: "pre_mcp_call",
    // MCP-only: default_on is the only activation path on the MCP hook
    defaultOn: true,
  },
  llm_shield_proxy: {
    provider: "LLM Shield Proxy",
    guardrailNameSuggestion: "LLM Shield Proxy",
    // Both halves are required. With only pre_call the request is redacted and the
    // placeholders are handed straight back to the caller.
    mode: ["pre_call", "post_call"],
    defaultOn: false,
  },
  conduct: {
    provider: "Conduct",
    guardrailNameSuggestion: "Conduct Guard",
    mode: "pre_call",
    defaultOn: false,
  },
  wingback: {
    provider: "Wingback",
    guardrailNameSuggestion: "Wingback Runtime Security",
    mode: "pre_call",
    defaultOn: false,
  },
  airia: {
    provider: "Airia",
    guardrailNameSuggestion: "Airia Guardrail",
    // Airia checks prompts and responses; the docs example seeds both halves so a
    // response-side redaction is not silently left out.
    mode: ["pre_call", "post_call"],
    defaultOn: false,
  },
  collieai: {
    provider: "Collieai",
    guardrailNameSuggestion: "CollieAi",
    mode: ["pre_call", "post_call"],
    defaultOn: false,
  },
  reco: {
    provider: "Reco",
    guardrailNameSuggestion: "Reco Guardrail",
    mode: "pre_call",
    defaultOn: false,
  },
};
