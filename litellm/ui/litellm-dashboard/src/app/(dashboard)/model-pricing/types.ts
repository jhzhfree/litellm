export interface ModelPricingOverride {
  provider: string;
  model: string;
  input_cost_per_million: number;
  output_cost_per_million: number;
  cache_read_cost_per_million?: number | null;
  cache_creation_cost_per_million?: number | null;
}

export interface ModelPricingListResponse {
  revision: number;
  overrides: ModelPricingOverride[];
}

export interface PricingFormValues {
  provider: string;
  model: string;
  input_per_million: string;
  output_per_million: string;
  cache_read_per_million: string;
  cache_write_per_million: string;
}

export interface CatalogEntry {
  litellm_provider?: string | null;
}
