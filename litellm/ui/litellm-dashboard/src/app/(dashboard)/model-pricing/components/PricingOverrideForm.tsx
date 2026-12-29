"use client";

import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { PricingFormValues } from "../types";

interface PricingOverrideFormProps {
  values: PricingFormValues;
  providers: string[];
  suggestions: string[];
  isSaving: boolean;
  onChange: (values: PricingFormValues) => void;
  onSubmit: (values: PricingFormValues) => void;
}

const RateField = ({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Input
      id={id}
      type="number"
      min="0"
      step="any"
      inputMode="decimal"
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  </div>
);

export function PricingOverrideForm({
  values,
  providers,
  suggestions,
  isSaving,
  onChange,
  onSubmit,
}: PricingOverrideFormProps) {
  const { t } = useTranslation();
  const update = (field: keyof PricingFormValues, value: string) => onChange({ ...values, [field]: value });
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <datalist id="model-pricing-providers">
        {providers.map((provider) => (
          <option key={provider} value={provider} />
        ))}
      </datalist>
      <datalist id="model-pricing-models">
        {suggestions.map((model) => (
          <option key={model} value={model} />
        ))}
      </datalist>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="model-pricing-provider">{t("modelPricing.form.provider")}</Label>
          <Input
            id="model-pricing-provider"
            list="model-pricing-providers"
            autoComplete="off"
            placeholder={t("modelPricing.form.providerPlaceholder")}
            value={values.provider}
            onChange={(event) => update("provider", event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="model-pricing-model">{t("modelPricing.form.model")}</Label>
          <Input
            id="model-pricing-model"
            list="model-pricing-models"
            autoComplete="off"
            placeholder={t("modelPricing.form.modelPlaceholder")}
            value={values.model}
            onChange={(event) => update("model", event.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <RateField
          id="model-pricing-input"
          label={t("modelPricing.form.inputRate")}
          placeholder={t("modelPricing.form.ratePlaceholder")}
          value={values.input_per_million}
          onChange={(value) => update("input_per_million", value)}
        />
        <RateField
          id="model-pricing-output"
          label={t("modelPricing.form.outputRate")}
          placeholder={t("modelPricing.form.ratePlaceholder")}
          value={values.output_per_million}
          onChange={(value) => update("output_per_million", value)}
        />
        <RateField
          id="model-pricing-cache-read"
          label={t("modelPricing.form.cacheReadRate")}
          placeholder={t("modelPricing.form.optionalRatePlaceholder")}
          value={values.cache_read_per_million}
          onChange={(value) => update("cache_read_per_million", value)}
        />
        <RateField
          id="model-pricing-cache-write"
          label={t("modelPricing.form.cacheWriteRate")}
          placeholder={t("modelPricing.form.optionalRatePlaceholder")}
          value={values.cache_write_per_million}
          onChange={(value) => update("cache_write_per_million", value)}
        />
      </div>

      <p className="text-xs text-muted-foreground">{t("modelPricing.form.rateUnitHint")}</p>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={isSaving}>
          {t("modelPricing.form.save")}
        </Button>
      </div>
    </form>
  );
}
