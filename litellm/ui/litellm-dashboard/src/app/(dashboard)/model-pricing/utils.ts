import type { CatalogEntry, ModelPricingOverride, PricingFormValues } from "./types";

const MAX_SUGGESTIONS = 500;

export const emptyFormValues = (): PricingFormValues => ({
  provider: "",
  model: "",
  input_per_million: "",
  output_per_million: "",
  cache_read_per_million: "",
  cache_write_per_million: "",
});

export const formatRate = (rate: number | null | undefined): string => {
  if (rate == null) return "";
  return String(Number(rate.toFixed(8)));
};

export const toFormValues = (override?: ModelPricingOverride): PricingFormValues => ({
  provider: override?.provider ?? "",
  model: override?.model ?? "",
  input_per_million: override ? formatRate(override.input_cost_per_million) : "",
  output_per_million: override ? formatRate(override.output_cost_per_million) : "",
  cache_read_per_million:
    override?.cache_read_cost_per_million == null ? "" : formatRate(override.cache_read_cost_per_million),
  cache_write_per_million:
    override?.cache_creation_cost_per_million == null ? "" : formatRate(override.cache_creation_cost_per_million),
});

const parseRate = (raw: string, field: string): number => {
  const trimmed = raw.trim();
  const value = trimmed === "" ? 0 : Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid ${field}`);
  }
  return value;
};

export const toPayload = (values: PricingFormValues): ModelPricingOverride => {
  const provider = values.provider.trim().toLowerCase();
  const model = values.model.trim();
  const hasInvalidModel = model.startsWith("/") || model.endsWith("/");
  if (!provider || !model || hasInvalidModel) {
    throw new Error("Invalid provider or model");
  }
  const payload: ModelPricingOverride = {
    provider,
    model,
    input_cost_per_million: parseRate(values.input_per_million, "input"),
    output_cost_per_million: parseRate(values.output_per_million, "output"),
  };
  if (values.cache_read_per_million.trim() !== "") {
    payload.cache_read_cost_per_million = parseRate(values.cache_read_per_million, "cache read");
  }
  if (values.cache_write_per_million.trim() !== "") {
    payload.cache_creation_cost_per_million = parseRate(values.cache_write_per_million, "cache write");
  }
  return payload;
};

export const providerOptions = (catalog: Record<string, CatalogEntry>): string[] =>
  Array.from(
    new Set(
      Object.values(catalog)
        .map((entry) => entry.litellm_provider?.trim().toLowerCase())
        .filter((provider): provider is string => Boolean(provider)),
    ),
  ).sort();

export const modelSuggestions = (catalog: Record<string, CatalogEntry>, provider: string): string[] => {
  const normalized = provider.trim().toLowerCase();
  if (!normalized) return [];
  const prefix = `${normalized}/`;
  return Array.from(
    new Set(
      Object.entries(catalog).flatMap(([key, entry]) => {
        if (key.startsWith(prefix)) return [key.slice(prefix.length)];
        return entry.litellm_provider?.trim().toLowerCase() === normalized ? [key] : [];
      }),
    ),
  )
    .sort()
    .slice(0, MAX_SUGGESTIONS);
};
