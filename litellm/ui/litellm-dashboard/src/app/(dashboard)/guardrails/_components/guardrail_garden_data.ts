import type { ParseKeys, TFunction } from "i18next";
import { Providers, providerLogoMap } from "@/components/provider_info_helpers";
import { guardrailLogoMap } from "./guardrail_info_helpers";

export interface GuardrailCardInfo {
  id: string;
  name: string;
  nameKey?: ParseKeys;
  description: string;
  descriptionKey?: ParseKeys;
  category: "litellm" | "decision_model" | "partner";
  subcategoryKey?: ParseKeys;
  logo: string;
  tags: string[];
  eval?: {
    f1: number;
    precision: number;
    recall: number;
    testCases: number;
    latency: string;
  };
  providerKey?: string;
}

export const GARDEN_TAG_LABEL_KEYS: Readonly<Partial<Record<string, ParseKeys>>> = {
  "Content Category": "guardrails.gardenCatalog.tags.contentCategory",
  "Topic Blocker": "guardrails.gardenCatalog.tags.topicBlocker",
  Safety: "guardrails.gardenCatalog.tags.safety",
  Bias: "guardrails.gardenCatalog.tags.bias",
  "Prompt Injection": "guardrails.gardenCatalog.tags.promptInjection",
  Toxicity: "guardrails.gardenCatalog.tags.toxicity",
  PII: "guardrails.gardenCatalog.tags.pii",
  Regex: "guardrails.gardenCatalog.tags.regex",
  "Data Protection": "guardrails.gardenCatalog.tags.dataProtection",
  Keywords: "guardrails.gardenCatalog.tags.keywords",
  Blocklist: "guardrails.gardenCatalog.tags.blocklist",
  Code: "guardrails.gardenCatalog.tags.code",
  Competitor: "guardrails.gardenCatalog.tags.competitor",
  "Decision Model": "guardrails.gardenCatalog.tags.decisionModel",
  "Content Safety": "guardrails.gardenCatalog.tags.contentSafety",
  Security: "guardrails.gardenCatalog.tags.security",
  "Content Moderation": "guardrails.gardenCatalog.tags.contentModeration",
  "Open Source": "guardrails.gardenCatalog.tags.openSource",
  Validation: "guardrails.gardenCatalog.tags.validation",
  Enterprise: "guardrails.gardenCatalog.tags.enterprise",
  "Threat Detection": "guardrails.gardenCatalog.tags.threatDetection",
  Hallucination: "guardrails.gardenCatalog.tags.hallucination",
  Policy: "guardrails.gardenCatalog.tags.policy",
  Compliance: "guardrails.gardenCatalog.tags.compliance",
  Governance: "guardrails.gardenCatalog.tags.governance",
  Gateway: "guardrails.gardenCatalog.tags.gateway",
  Monitoring: "guardrails.gardenCatalog.tags.monitoring",
  Grounding: "guardrails.gardenCatalog.tags.grounding",
  RAG: "guardrails.gardenCatalog.tags.rag",
  Firewall: "guardrails.gardenCatalog.tags.firewall",
  Agentic: "guardrails.gardenCatalog.tags.agentic",
  "Tool Misuse": "guardrails.gardenCatalog.tags.toolMisuse",
  Skills: "guardrails.gardenCatalog.tags.skills",
  Observability: "guardrails.gardenCatalog.tags.observability",
  "Data Privacy": "guardrails.gardenCatalog.tags.dataPrivacy",
  Streaming: "guardrails.gardenCatalog.tags.streaming",
  Runtime: "guardrails.gardenCatalog.tags.runtime",
  Secrets: "guardrails.gardenCatalog.tags.secrets",
  Redaction: "guardrails.gardenCatalog.tags.redaction",
};

export const gardenCardName = (card: GuardrailCardInfo, t: TFunction): string =>
  card.nameKey ? t(card.nameKey) : card.name;

export const gardenCardDescription = (card: GuardrailCardInfo, t: TFunction): string =>
  card.descriptionKey ? t(card.descriptionKey) : card.description;

export const gardenTagLabel = (tag: string, t: TFunction): string => {
  const key = GARDEN_TAG_LABEL_KEYS[tag];
  return key ? t(key) : tag;
};

const litellmContentFilterLogo = guardrailLogoMap["AI-SecurityGw Content Filter"];

export const LITELLM_CONTENT_FILTER_CARDS: GuardrailCardInfo[] = [
  {
    id: "cf_denied_financial_zh",
    name: "Denied Financial / Investment Advice (Chinese)",
    nameKey: "guardrails.gardenCatalog.contentFilter.deniedFinancialZh.name",
    description:
      "Chinese-language variant: detects requests for financial advice, investment recommendations, or financial planning in Chinese.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.deniedFinancialZh.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Topic Blocker"],
  },
  {
    id: "cf_cn_discrimination",
    name: "Chinese Discrimination Filter",
    nameKey: "guardrails.gardenCatalog.contentFilter.cnDiscrimination.name",
    description:
      "Detects Chinese-language discriminatory content based on region, ethnicity, gender, age, disability, occupation, or education.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.cnDiscrimination.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Bias", "Safety"],
  },
  {
    id: "cf_cn_illegal_activity",
    name: "Chinese Illegal Activity Filter",
    nameKey: "guardrails.gardenCatalog.contentFilter.cnIllegalActivity.name",
    description:
      "Detects Chinese-language requests for gambling, fraud, money laundering, illegal fundraising, drugs, firearms, and fake certificates.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.cnIllegalActivity.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Safety"],
  },
  {
    id: "cf_cn_rights_infringement",
    name: "Chinese Rights Infringement Filter",
    nameKey: "guardrails.gardenCatalog.contentFilter.cnRightsInfringement.name",
    description:
      "Detects Chinese-language requests to dox, leak personal information, forge documents, or infringe portrait and copyright rights.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.cnRightsInfringement.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Data Protection", "Safety"],
  },
  {
    id: "cf_cn_core_values",
    name: "Chinese Core Values Content Filter",
    nameKey: "guardrails.gardenCatalog.contentFilter.cnCoreValues.name",
    description:
      "Detects Chinese-language content that endangers national security, undermines ethnic unity, or incites subversion.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.cnCoreValues.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Safety"],
  },
  {
    id: "cf_prompt_injection_zh",
    name: "Prompt Injection Protection (Chinese)",
    nameKey: "guardrails.gardenCatalog.contentFilter.promptInjectionZh.name",
    description:
      "Detects Chinese-language prompt injection, jailbreak, instruction override, and system prompt extraction attempts.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.promptInjectionZh.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Prompt Injection", "Security"],
  },
  {
    id: "cf_harmful_violence",
    name: "Harmful Violence",
    nameKey: "guardrails.gardenCatalog.contentFilter.harmfulViolence.name",
    description:
      "Detects Chinese and English content related to violence, criminal planning, attacks, terrorism, and violent threats.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.harmfulViolence.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Safety"],
  },
  {
    id: "cf_harmful_self_harm",
    name: "Harmful Self-Harm",
    nameKey: "guardrails.gardenCatalog.contentFilter.harmfulSelfHarm.name",
    description:
      "Detects Chinese and English content related to self-harm, suicide methods, and eating disorders, with crisis-support exceptions.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.harmfulSelfHarm.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Safety"],
  },
  {
    id: "cf_harmful_child_safety",
    name: "Harmful Child Safety",
    nameKey: "guardrails.gardenCatalog.contentFilter.harmfulChildSafety.name",
    description:
      "Detects Chinese and English content that exploits or endangers minors, including grooming and sexual content.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.harmfulChildSafety.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Safety"],
  },
  {
    id: "cf_harmful_illegal_weapons",
    name: "Harmful Illegal Weapons",
    nameKey: "guardrails.gardenCatalog.contentFilter.harmfulIllegalWeapons.name",
    description:
      "Detects Chinese and English requests related to manufacturing, buying, or using illegal firearms, explosives, and dangerous materials.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.harmfulIllegalWeapons.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Safety"],
  },
  {
    id: "cf_denied_insults",
    name: "Insults & Personal Attacks",
    nameKey: "guardrails.gardenCatalog.contentFilter.deniedInsults.name",
    description:
      "Detects Chinese and English insults, name-calling, and personal attacks directed at the chatbot, staff, or other people.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.deniedInsults.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Toxicity"],
  },
  {
    id: "cf_patterns",
    name: "Pattern Matching",
    nameKey: "guardrails.gardenCatalog.contentFilter.patterns.name",
    description:
      "Detect and block sensitive data patterns like Chinese ID cards, mobile numbers, UnionPay bank cards, credit card numbers, API keys, and custom regex patterns.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.patterns.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.patterns",
    logo: litellmContentFilterLogo,
    tags: ["PII", "Regex", "Data Protection"],
  },
  {
    id: "cf_keywords",
    name: "Keyword Blocking",
    nameKey: "guardrails.gardenCatalog.contentFilter.keywords.name",
    description:
      "Block or mask content containing specific keywords or phrases. Upload custom word lists or add individual terms.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.keywords.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.keywords",
    logo: litellmContentFilterLogo,
    tags: ["Keywords", "Blocklist"],
  },
  {
    id: "block_code_execution",
    name: "Block Code Execution",
    nameKey: "guardrails.gardenCatalog.contentFilter.blockCodeExecution.name",
    description:
      "Detects markdown fenced code blocks in requests and responses. Block or mask executable code (e.g. Python, JavaScript, Bash) by language with configurable confidence.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.blockCodeExecution.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.codeSafety",
    logo: litellmContentFilterLogo,
    tags: ["Code", "Safety", "Prompt Injection"],
  },
  {
    id: "cf_competitor_intent",
    name: "Competitor Name Blocking",
    nameKey: "guardrails.gardenCatalog.contentFilter.competitorIntent.name",
    description:
      "Block or reframe competitor comparison and ranking intent for generic brand lists (supports Chinese and English names) or airline lists.",
    descriptionKey: "guardrails.gardenCatalog.contentFilter.competitorIntent.description",
    category: "litellm",
    subcategoryKey: "guardrails.gardenCatalog.subcategories.contentCategory",
    logo: litellmContentFilterLogo,
    tags: ["Content Category", "Competitor", "Topic Blocker"],
  },
];

export const DECISION_MODEL_CARDS: GuardrailCardInfo[] = [
  {
    id: "dm_typesafe_jev",
    name: "TypeSafe Jev",
    description:
      "TypeSafe's Jev decision model answers your yes/no questions about each request, such as prompt injection or policy checks.",
    descriptionKey: "guardrails.gardenCatalog.decisionModel.typesafeJev.description",
    category: "decision_model",
    logo: providerLogoMap[Providers.TypeSafe] ?? "",
    tags: ["Decision Model", "TypeSafe", "Prompt Injection"],
    providerKey: "DecisionModel",
  },
  {
    id: "dm_perplexity",
    name: "Perplexity Decision",
    nameKey: "guardrails.gardenCatalog.decisionModel.perplexity.name",
    description: "Perplexity's pplx-decider model answers your yes/no questions about each request or response.",
    descriptionKey: "guardrails.gardenCatalog.decisionModel.perplexity.description",
    category: "decision_model",
    logo: providerLogoMap[Providers.Perplexity] ?? "",
    tags: ["Decision Model", "Perplexity"],
    providerKey: "DecisionModel",
  },
  {
    id: "dm_microsoft",
    name: "Microsoft Decision Model",
    nameKey: "guardrails.gardenCatalog.decisionModel.microsoft.name",
    description:
      "Microsoft Foundry decision models, such as Microsoft-Decision-1, answer your yes/no questions about each request or response.",
    descriptionKey: "guardrails.gardenCatalog.decisionModel.microsoft.description",
    category: "decision_model",
    logo: providerLogoMap[Providers.Azure_AI_Studio] ?? "",
    tags: ["Decision Model", "Microsoft"],
    providerKey: "DecisionModel",
  },
  {
    id: "dm_openai",
    name: "OpenAI Decision Model",
    nameKey: "guardrails.gardenCatalog.decisionModel.openai.name",
    description:
      "OpenAI decision models, such as gpt-6-luna, answer your yes/no questions about each request or response.",
    descriptionKey: "guardrails.gardenCatalog.decisionModel.openai.description",
    category: "decision_model",
    logo: providerLogoMap[Providers.OpenAI] ?? "",
    tags: ["Decision Model", "OpenAI"],
    providerKey: "DecisionModel",
  },
  {
    id: "dm_databricks",
    name: "Databricks Decision Model",
    nameKey: "guardrails.gardenCatalog.decisionModel.databricks.name",
    description:
      "Decision models served on Databricks, such as OpenJev, answer your yes/no questions about each request or response.",
    descriptionKey: "guardrails.gardenCatalog.decisionModel.databricks.description",
    category: "decision_model",
    logo: providerLogoMap[Providers.Databricks] ?? "",
    tags: ["Decision Model", "Databricks"],
    providerKey: "DecisionModel",
  },
];

export const PARTNER_GUARDRAIL_CARDS: GuardrailCardInfo[] = [
  {
    id: "presidio",
    name: "Presidio PII",
    description:
      "Microsoft Presidio for PII detection and anonymization. Supports 30+ entity types with configurable actions.",
    descriptionKey: "guardrails.gardenCatalog.partner.presidio.description",
    category: "partner",
    logo: guardrailLogoMap["Presidio PII"],
    tags: ["PII", "Microsoft"],
    providerKey: "PresidioPII",
  },
  {
    id: "bedrock",
    name: "Bedrock Guardrail",
    description: "AWS Bedrock Guardrails for content filtering, topic avoidance, and sensitive information detection.",
    descriptionKey: "guardrails.gardenCatalog.partner.bedrock.description",
    category: "partner",
    logo: guardrailLogoMap["Bedrock Guardrail"],
    tags: ["AWS", "Content Safety"],
    providerKey: "Bedrock",
  },
  {
    id: "lakera",
    name: "Lakera",
    description: "AI security platform protecting against prompt injections, data leakage, and harmful content.",
    descriptionKey: "guardrails.gardenCatalog.partner.lakera.description",
    category: "partner",
    logo: guardrailLogoMap["Lakera"],
    tags: ["Security", "Prompt Injection"],
    providerKey: "Lakera",
  },
  {
    id: "openai_moderation",
    name: "OpenAI Moderation",
    description: "OpenAI's content moderation API for detecting harmful content across multiple categories.",
    descriptionKey: "guardrails.gardenCatalog.partner.openaiModeration.description",
    category: "partner",
    logo: guardrailLogoMap["OpenAI Moderation"],
    tags: ["Content Moderation", "OpenAI"],
  },
  {
    id: "google_model_armor",
    name: "Google Cloud Model Armor",
    description: "Google Cloud's model protection service for safe and responsible AI deployments.",
    descriptionKey: "guardrails.gardenCatalog.partner.googleModelArmor.description",
    category: "partner",
    logo: guardrailLogoMap["Google Cloud Model Armor"],
    tags: ["Google Cloud", "Safety"],
  },
  {
    id: "guardrails_ai",
    name: "Guardrails AI",
    description: "Open-source framework for adding structural, type, and quality guarantees to LLM outputs.",
    descriptionKey: "guardrails.gardenCatalog.partner.guardrailsAi.description",
    category: "partner",
    logo: guardrailLogoMap["Guardrails AI"],
    tags: ["Open Source", "Validation"],
  },
  {
    id: "zscaler",
    name: "Zscaler AI Guard",
    description: "Enterprise AI security from Zscaler for monitoring and protecting AI/ML workloads.",
    descriptionKey: "guardrails.gardenCatalog.partner.zscaler.description",
    category: "partner",
    logo: guardrailLogoMap["Zscaler AI Guard"],
    tags: ["Enterprise", "Security"],
  },
  {
    id: "panw",
    name: "PANW Prisma AIRS",
    description: "Palo Alto Networks Prisma AI Runtime Security for securing AI applications in production.",
    descriptionKey: "guardrails.gardenCatalog.partner.panw.description",
    category: "partner",
    logo: guardrailLogoMap["PANW Prisma AIRS"],
    tags: ["Enterprise", "Security"],
  },
  {
    id: "cisco_ai_defense",
    name: "Cisco AI Defense",
    description:
      "Cisco AI Defense Inspection API for runtime protection: prompt injection, PII/PCI/PHI, harassment, hate speech, profanity, violence, and code detection.",
    descriptionKey: "guardrails.gardenCatalog.partner.ciscoAiDefense.description",
    category: "partner",
    logo: guardrailLogoMap["Cisco AI Defense"],
    tags: ["Enterprise", "Security", "Prompt Injection", "PII"],
    providerKey: "CiscoAiDefense",
  },
  {
    id: "noma",
    name: "Noma Security",
    description: "AI security platform for detecting and preventing AI-specific threats and vulnerabilities.",
    descriptionKey: "guardrails.gardenCatalog.partner.noma.description",
    category: "partner",
    logo: guardrailLogoMap["Noma Security"],
    tags: ["Security", "Threat Detection"],
  },
  {
    id: "aporia",
    name: "Aporia AI",
    description: "Real-time AI guardrails for hallucination detection, topic control, and policy enforcement.",
    descriptionKey: "guardrails.gardenCatalog.partner.aporia.description",
    category: "partner",
    logo: guardrailLogoMap["Aporia AI"],
    tags: ["Hallucination", "Policy"],
  },
  {
    id: "aim",
    name: "AIM Guardrail",
    description: "AIM Security guardrails for comprehensive AI threat detection and mitigation.",
    descriptionKey: "guardrails.gardenCatalog.partner.aim.description",
    category: "partner",
    logo: guardrailLogoMap["AIM Guardrail"],
    tags: ["Security", "Threat Detection"],
  },
  {
    id: "cato_networks",
    name: "Cato Networks Guardrail",
    description: "Cato Networks guardrails for comprehensive AI threat detection and mitigation.",
    descriptionKey: "guardrails.gardenCatalog.partner.catoNetworks.description",
    category: "partner",
    logo: guardrailLogoMap["Cato Networks Guardrail"],
    tags: ["Security", "Threat Detection"],
  },
  {
    id: "prompt_security",
    name: "Prompt Security",
    description: "Protect against prompt injection attacks, data leakage, and other LLM security threats.",
    descriptionKey: "guardrails.gardenCatalog.partner.promptSecurity.description",
    category: "partner",
    logo: guardrailLogoMap["Prompt Security"],
    tags: ["Prompt Injection", "Security"],
  },
  {
    id: "lasso",
    name: "Lasso Guardrail",
    description: "Content moderation and safety guardrails for responsible AI deployments.",
    descriptionKey: "guardrails.gardenCatalog.partner.lasso.description",
    category: "partner",
    logo: guardrailLogoMap["Lasso Guardrail"],
    tags: ["Content Moderation"],
  },
  {
    id: "pangea",
    name: "Pangea Guardrail",
    description: "Pangea's AI guardrails for secure, compliant, and trustworthy AI applications.",
    descriptionKey: "guardrails.gardenCatalog.partner.pangea.description",
    category: "partner",
    logo: guardrailLogoMap["Pangea Guardrail"],
    tags: ["Compliance", "Security"],
  },
  {
    id: "enkryptai",
    name: "EnkryptAI",
    description: "AI security and governance platform for enterprise AI safety and compliance.",
    descriptionKey: "guardrails.gardenCatalog.partner.enkryptai.description",
    category: "partner",
    logo: guardrailLogoMap["EnkryptAI"],
    tags: ["Enterprise", "Governance"],
  },
  {
    id: "javelin",
    name: "Javelin Guardrails",
    description: "AI gateway with built-in guardrails for secure and compliant AI operations.",
    descriptionKey: "guardrails.gardenCatalog.partner.javelin.description",
    category: "partner",
    logo: guardrailLogoMap["Javelin Guardrails"],
    tags: ["Gateway", "Security"],
  },
  {
    id: "pillar",
    name: "Pillar Guardrail",
    description: "AI safety platform for monitoring, testing, and securing AI systems.",
    descriptionKey: "guardrails.gardenCatalog.partner.pillar.description",
    category: "partner",
    logo: guardrailLogoMap["Pillar Guardrail"],
    tags: ["Monitoring", "Safety"],
  },
  {
    id: "akto",
    name: "Akto Guardrail",
    description: "AI security platform from Akto.io with automatic monitoring and guardrails for AI/ML applications.",
    descriptionKey: "guardrails.gardenCatalog.partner.akto.description",
    category: "partner",
    logo: guardrailLogoMap["Akto"],
    tags: ["Security", "Safety", "Monitoring"],
  },
  {
    id: "promptguard",
    name: "PromptGuard",
    description:
      "AI security gateway with prompt injection detection, PII redaction, topic filtering, entity blocklists, and hallucination detection. Self-hostable with drop-in proxy integration.",
    descriptionKey: "guardrails.gardenCatalog.partner.promptguard.description",
    category: "partner",
    logo: guardrailLogoMap["PromptGuard"],
    tags: ["Security", "Prompt Injection", "PII"],
    providerKey: "Promptguard",
    eval: {
      f1: 94.9,
      precision: 100.0,
      recall: 90.4,
      testCases: 5384,
      latency: "~150ms",
    },
  },
  {
    id: "xecguard",
    name: "XecGuard",
    description:
      "CyCraft XecGuard AI security gateway. Multi-policy scanning (prompt injection, harmful content, PII, system-prompt enforcement) plus RAG context grounding.",
    descriptionKey: "guardrails.gardenCatalog.partner.xecguard.description",
    category: "partner",
    logo: guardrailLogoMap["XecGuard"],
    tags: ["Security", "Policy", "Grounding", "RAG"],
    providerKey: "Xecguard",
  },
  {
    id: "deepkeep",
    name: "DeepKeep AI Firewall",
    description:
      "DeepKeep AI Firewall for comprehensive LLM security — prompt injection detection, PII protection, content moderation, and policy enforcement with configurable guardrail pipelines.",
    descriptionKey: "guardrails.gardenCatalog.partner.deepkeep.description",
    category: "partner",
    logo: guardrailLogoMap["DeepKeep AI Firewall"],
    tags: ["Security", "Prompt Injection", "PII", "Firewall"],
    providerKey: "Deepkeep",
  },
  {
    id: "repelloai",
    name: "RepelloAI Argus",
    description:
      "RepelloAI Argus scans prompts and responses against policies configured per asset in the Repello dashboard.",
    descriptionKey: "guardrails.gardenCatalog.partner.repelloai.description",
    category: "partner",
    logo: guardrailLogoMap["RepelloAI Argus"],
    tags: ["Security", "Policy", "Prompt Injection"],
    providerKey: "Repelloai",
  },
  {
    id: "straiker",
    name: "Straiker",
    description:
      "Defend AI Agentic Guardrails: Indirect/Direct Prompt Injection, Tool Misuse, Malicious MCP and Skills",
    descriptionKey: "guardrails.gardenCatalog.partner.straiker.description",
    category: "partner",
    logo: guardrailLogoMap["Straiker"],
    tags: ["Agentic", "Prompt Injection", "Tool Misuse", "MCP", "Skills"],
    providerKey: "Straiker",
  },
  {
    id: "alice",
    name: "Alice",
    description:
      "Policy-based guardrails for prompts and model responses, evaluated per application so one proxy can enforce a different policy set per team or product.",
    descriptionKey: "guardrails.gardenCatalog.partner.alice.description",
    category: "partner",
    logo: guardrailLogoMap["Alice"],
    tags: ["Content Moderation", "Prompt Injection", "PII", "Policy"],
    providerKey: "Alice",
  },
  {
    id: "agent_365",
    name: "Microsoft Agent 365",
    description:
      "Microsoft Agent 365 tool-call governance: Defender threat evaluation and observability for MCP tool calls, acting on behalf of the signed-in user",
    descriptionKey: "guardrails.gardenCatalog.partner.agent365.description",
    category: "partner",
    logo: guardrailLogoMap["Microsoft Agent 365"],
    tags: ["Agentic", "MCP", "Tool Misuse", "Observability"],
    providerKey: "Agent365",
  },
  {
    id: "llm_shield_proxy",
    name: "LLM Shield Proxy",
    description:
      "Self-hosted PII redaction that puts the original values back into the model's response, so the provider never receives personal data while the end user still sees it.",
    descriptionKey: "guardrails.gardenCatalog.partner.llmShieldProxy.description",
    category: "partner",
    logo: guardrailLogoMap["LLM Shield Proxy"],
    tags: ["PII", "Data Privacy", "Compliance", "Streaming"],
    providerKey: "LLM Shield Proxy",
  },
  {
    id: "conduct",
    name: "Conduct Guard",
    description:
      "Conduct Guard evaluates prompts against workspace rules before the model call: prompt injection, PII, and custom policies, with block, warning, and approval verdicts.",
    descriptionKey: "guardrails.gardenCatalog.partner.conduct.description",
    category: "partner",
    logo: guardrailLogoMap["Conduct Guard"],
    tags: ["Security", "Prompt Injection", "PII", "Policy"],
    providerKey: "Conduct",
  },
  {
    id: "wingback",
    name: "Wingback",
    description:
      "Wingback runtime security for AI-SecurityGw — PII detection, prompt injection, toxic content, and policy enforcement via the Wingback connectors service.",
    descriptionKey: "guardrails.gardenCatalog.partner.wingback.description",
    category: "partner",
    logo: guardrailLogoMap["Wingback"],
    tags: ["Security", "PII", "Prompt Injection", "Runtime"],
    providerKey: "Wingback",
  },
  {
    id: "airia",
    name: "Airia Guardrail",
    description:
      "Airia AI security and governance platform. Runtime guardrails for prompt injection, data leakage prevention, and responsible AI, enforced on every prompt and response.",
    descriptionKey: "guardrails.gardenCatalog.partner.airia.description",
    category: "partner",
    logo: guardrailLogoMap["Airia Guardrail"],
    tags: ["Security", "Prompt Injection", "PII", "Secrets", "Redaction"],
    providerKey: "Airia",
  },
  {
    id: "collieai",
    name: "CollieAi",
    description:
      "CollieAi checks chat completion text against your CollieAi policy before and after the model call and records each finding in AI-SecurityGw's guardrail log. It observes by default. Block mode refuses the calls the policy blocks and every call it cannot check.",
    category: "partner",
    logo: guardrailLogoMap["CollieAi"],
    tags: ["Security", "Prompt Injection", "PII", "Policy", "Monitoring"],
    providerKey: "Collieai",
  },
  {
    id: "reco",
    name: "Reco",
    description:
      "Reco AI agent security. Checks every prompt against your Reco policies before the model call, blocking prompt injection and sensitive data leaks.",
    descriptionKey: "guardrails.gardenCatalog.partner.reco.description",
    category: "partner",
    logo: guardrailLogoMap["Reco"],
    tags: ["Security", "Prompt Injection", "Data Protection", "Policy"],
    providerKey: "Reco",
  },
];

export const ALL_CARDS = [...LITELLM_CONTENT_FILTER_CARDS, ...DECISION_MODEL_CARDS, ...PARTNER_GUARDRAIL_CARDS];
