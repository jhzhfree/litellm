import type { ParseKeys } from "i18next";

export type LocalTemplateId =
  | "financial-data-guard"
  | "sensitive-topic-guard"
  | "external-access-guard"
  | "file-upload-guard";

export interface LocalTemplateField {
  key: string;
  labelKey: ParseKeys;
  type: "string" | "boolean";
}

export interface LocalGuardrailTemplate {
  id: LocalTemplateId;
  nameKey: ParseKeys;
  descriptionKey: ParseKeys;
  guardrailName: string;
  guardrailClass: string;
  mode: string;
  defaultOn: boolean;
  params: Readonly<Record<string, string | boolean>>;
  fields: readonly LocalTemplateField[];
}

export const LOCAL_GUARDRAIL_TEMPLATES: readonly LocalGuardrailTemplate[] = [
  {
    id: "financial-data-guard",
    nameKey: "guardrails.localTemplates.templates.financial.name",
    descriptionKey: "guardrails.localTemplates.templates.financial.description",
    guardrailName: "financial-data-guard",
    guardrailClass: "custom.litellm_custom.financial_guardrail.FinancialDataGuardrail",
    mode: "pre_call",
    defaultOn: true,
    params: {
      action: "block",
      detect_bank_cards: true,
      detect_financial_amounts: true,
      detect_financial_keywords_with_numbers: true,
    },
    fields: [
      { key: "action", labelKey: "guardrails.localTemplates.params.action", type: "string" },
      { key: "detect_bank_cards", labelKey: "guardrails.localTemplates.params.detectBankCards", type: "boolean" },
      {
        key: "detect_financial_amounts",
        labelKey: "guardrails.localTemplates.params.detectFinancialAmounts",
        type: "boolean",
      },
      {
        key: "detect_financial_keywords_with_numbers",
        labelKey: "guardrails.localTemplates.params.detectFinancialKeywords",
        type: "boolean",
      },
    ],
  },
  {
    id: "sensitive-topic-guard",
    nameKey: "guardrails.localTemplates.templates.sensitive.name",
    descriptionKey: "guardrails.localTemplates.templates.sensitive.description",
    guardrailName: "sensitive-topic-guard",
    guardrailClass: "custom.litellm_custom.sensitive_topic_guardrail.SensitiveTopicGuardrail",
    mode: "pre_call",
    defaultOn: true,
    params: {
      on_sensitive_data: "route",
      sensitive_data_route_to_model: "deepseek/deepseek-v4-pro",
      sticky_session_routing: true,
      block_salary_questions: true,
      salary_block_message: "薪资相关问题涉及人事敏感信息，已被网关拦截，不允许询问。",
    },
    fields: [
      { key: "on_sensitive_data", labelKey: "guardrails.localTemplates.params.onSensitiveData", type: "string" },
      { key: "sensitive_data_route_to_model", labelKey: "guardrails.localTemplates.params.routeModel", type: "string" },
      {
        key: "sticky_session_routing",
        labelKey: "guardrails.localTemplates.params.stickySessionRouting",
        type: "boolean",
      },
      {
        key: "block_salary_questions",
        labelKey: "guardrails.localTemplates.params.blockSalaryQuestions",
        type: "boolean",
      },
      { key: "salary_block_message", labelKey: "guardrails.localTemplates.params.blockMessage", type: "string" },
    ],
  },
  {
    id: "external-access-guard",
    nameKey: "guardrails.localTemplates.templates.external.name",
    descriptionKey: "guardrails.localTemplates.templates.external.description",
    guardrailName: "external-access-guard",
    guardrailClass: "custom.litellm_custom.external_access_guardrail.ExternalAccessGuardrail",
    mode: "pre_call",
    defaultOn: true,
    params: { block_message: "该请求使用了联网工具，已被网关拦截，禁止访问外网。" },
    fields: [{ key: "block_message", labelKey: "guardrails.localTemplates.params.blockMessage", type: "string" }],
  },
  {
    id: "file-upload-guard",
    nameKey: "guardrails.localTemplates.templates.file.name",
    descriptionKey: "guardrails.localTemplates.templates.file.description",
    guardrailName: "file-upload-guard",
    guardrailClass: "custom.litellm_custom.file_upload_guardrail.FileUploadGuardrail",
    mode: "pre_call",
    defaultOn: true,
    params: { block_message: "该请求包含文件内容或文件上传，已被网关拦截，禁止上传文件。" },
    fields: [{ key: "block_message", labelKey: "guardrails.localTemplates.params.blockMessage", type: "string" }],
  },
];

export const LOCAL_GUARDRAIL_TEMPLATE_ITEMS = LOCAL_GUARDRAIL_TEMPLATES.map((template) => ({
  value: template.id,
  labelKey: template.nameKey,
}));
