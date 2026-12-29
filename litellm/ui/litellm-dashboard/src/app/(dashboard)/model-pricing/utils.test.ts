import { describe, expect, it } from "vitest";

import type { PricingFormValues } from "./types";
import {
  emptyFormValues,
  formatRate,
  modelSuggestions,
  providerOptions,
  toFormValues,
  toPayload,
} from "./utils";

const FORM: PricingFormValues = {
  provider: " OpenAI ",
  model: " gpt-4o ",
  input_per_million: "2.5",
  output_per_million: "10",
  cache_read_per_million: "1.25",
  cache_write_per_million: "",
};

const EXPECTED_PAYLOAD = {
  provider: "openai",
  model: "gpt-4o",
  input_cost_per_million: 2.5,
  output_cost_per_million: 10,
  cache_read_cost_per_million: 1.25,
};

const EXPECTED_FORM: PricingFormValues = {
  provider: "openai",
  model: "gpt-4o",
  input_per_million: "2.5",
  output_per_million: "10",
  cache_read_per_million: "1.25",
  cache_write_per_million: "",
};

const BLANK_FORM: PricingFormValues = {
  ...emptyFormValues(),
  provider: "openai",
  model: "custom-model",
};

const EXPECTED_BLANK_PAYLOAD = {
  provider: "openai",
  model: "custom-model",
  input_cost_per_million: 0,
  output_cost_per_million: 0,
};

describe("model pricing form conversion", () => {
  it("converts form inputs into a per-million payload and reads them back", () => {
    const payload = toPayload(FORM);
    expect(payload).toEqual(EXPECTED_PAYLOAD);
    expect(toFormValues(payload)).toEqual(EXPECTED_FORM);
  });

  it("treats blank required prices as zero and rejects invalid values", () => {
    expect(toPayload(BLANK_FORM)).toEqual(EXPECTED_BLANK_PAYLOAD);

    const badPath = { ...BLANK_FORM, model: "/bad" };
    const negativeInput = { ...BLANK_FORM, input_per_million: "-1" };
    const nonNumericOutput = { ...BLANK_FORM, output_per_million: "abc" };
    expect(() => toPayload(badPath)).toThrow();
    expect(() => toPayload(negativeInput)).toThrow();
    expect(() => toPayload(nonNumericOutput)).toThrow();
  });

  it("formats per-million rates for display", () => {
    expect(formatRate(2.5)).toBe("2.5");
    expect(formatRate(null)).toBe("");
    expect(formatRate(undefined)).toBe("");
  });
});

describe("catalog suggestions", () => {
  const catalog = {
    "gpt-4o": { litellm_provider: "openai" },
    "openai/gpt-4o-mini": {},
    "claude-3": { litellm_provider: "anthropic" },
  };

  it("lists unique providers from the catalog", () => {
    expect(providerOptions(catalog)).toEqual(["anthropic", "openai"]);
  });

  it("suggests models owned by the selected provider", () => {
    expect(modelSuggestions(catalog, "openai")).toEqual(["gpt-4o", "gpt-4o-mini"]);
    expect(modelSuggestions(catalog, "anthropic")).toEqual(["claude-3"]);
    expect(modelSuggestions(catalog, "")).toEqual([]);
  });
});
