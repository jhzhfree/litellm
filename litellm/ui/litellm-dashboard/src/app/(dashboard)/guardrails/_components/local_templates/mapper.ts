import type { LocalGuardrailTemplate } from "./catalog";

export interface LocalTemplateFormValues {
  guardrailName: string;
  guardrailClass: string;
  mode: string;
  defaultOn: boolean;
  params: Record<string, string | boolean>;
}

export const localTemplateToFormValues = (template: LocalGuardrailTemplate): LocalTemplateFormValues => ({
  guardrailName: template.guardrailName,
  guardrailClass: template.guardrailClass,
  mode: template.mode,
  defaultOn: template.defaultOn,
  params: { ...template.params },
});

export const buildLocalTemplatePayload = (values: LocalTemplateFormValues) => {
  const params: Record<string, string | boolean> = Object.fromEntries(
    Object.entries(values.params).filter(
      ([, value]) => typeof value === "boolean" || value.trim().length > 0,
    ),
  );

  return {
    guardrail_name: values.guardrailName.trim(),
    litellm_params: {
      guardrail: values.guardrailClass.trim(),
      mode: values.mode,
      default_on: values.defaultOn,
      ...params,
    },
    guardrail_info: {},
  };
};
