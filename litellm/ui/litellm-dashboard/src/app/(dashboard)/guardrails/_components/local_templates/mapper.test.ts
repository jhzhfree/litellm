import { describe, expect, it } from "vitest";

import { LOCAL_GUARDRAIL_TEMPLATES, type LocalTemplateId } from "./catalog";
import { buildLocalTemplatePayload, localTemplateToFormValues } from "./mapper";

const template = (id: LocalTemplateId) => {
  const found = LOCAL_GUARDRAIL_TEMPLATES.find((item) => item.id === id);
  if (!found) throw new Error(`missing template ${id}`);
  return found;
};

describe("local guardrail templates", () => {
  it("loads every template with its class and default parameters", () => {
    for (const item of LOCAL_GUARDRAIL_TEMPLATES) {
      const values = localTemplateToFormValues(item);
      expect(values.guardrailClass).toBe(item.guardrailClass);
      expect(values.mode).toBe("pre_call");
      expect(values.defaultOn).toBe(true);
      expect(values.params).toEqual(item.params);
    }
  });

  it("builds a database payload with edited name and route model", () => {
    const values = localTemplateToFormValues(template("sensitive-topic-guard"));
    const payload = buildLocalTemplatePayload({
      ...values,
      guardrailName: "custom-sensitive-guard",
      params: { ...values.params, sensitive_data_route_to_model: "custom-local-model" },
    });

    expect(payload).toEqual({
      guardrail_name: "custom-sensitive-guard",
      litellm_params: {
        guardrail: "custom.litellm_custom.sensitive_topic_guardrail.SensitiveTopicGuardrail",
        mode: "pre_call",
        default_on: true,
        on_sensitive_data: "route",
        sensitive_data_route_to_model: "custom-local-model",
        sticky_session_routing: true,
        block_salary_questions: true,
        salary_block_message: "薪资相关问题涉及人事敏感信息，已被网关拦截，不允许询问。",
      },
      guardrail_info: {},
    });
  });

  it("omits empty string parameters while keeping false booleans", () => {
    const values = localTemplateToFormValues(template("financial-data-guard"));
    const payload = buildLocalTemplatePayload({
      ...values,
      params: { action: "", detect_bank_cards: false, detect_financial_amounts: true },
    });

    const expectedParams = {
      guardrail: "custom.litellm_custom.financial_guardrail.FinancialDataGuardrail",
      mode: "pre_call",
      default_on: true,
      detect_bank_cards: false,
      detect_financial_amounts: true,
    };
    expect(payload.litellm_params).toEqual(expectedParams);
  });
});
