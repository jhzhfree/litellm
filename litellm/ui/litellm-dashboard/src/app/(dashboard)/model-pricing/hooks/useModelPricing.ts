import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { apiClient, modelCostMap } from "@/components/networking";
import { toast } from "@/lib/toast";

import type { CatalogEntry, ModelPricingListResponse, ModelPricingOverride } from "../types";

export const modelPricingKeys = {
  all: ["model-pricing"] as const,
  catalog: ["model-pricing", "catalog"] as const,
};

const deletePath = (provider: string, model: string): string =>
  `/model/pricing/${encodeURIComponent(provider)}/${model.split("/").map(encodeURIComponent).join("/")}`;

export const useModelPricing = (accessToken: string | null) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const token = accessToken ?? "";

  const list = useQuery({
    queryKey: modelPricingKeys.all,
    queryFn: () => apiClient.get<ModelPricingListResponse>("/model/pricing", { accessToken: token }),
    enabled: Boolean(accessToken),
  });

  const save = useMutation({
    mutationFn: (entry: ModelPricingOverride) =>
      apiClient.put<ModelPricingListResponse>("/model/pricing", { accessToken: token, body: entry }),
    onSuccess: (data) => {
      queryClient.setQueryData(modelPricingKeys.all, data);
      toast.success(t("modelPricing.toasts.saved"));
    },
    onError: () => toast.fromError(t("modelPricing.toasts.saveFailed")),
  });

  const remove = useMutation({
    mutationFn: ({ provider, model }: { provider: string; model: string }) =>
      apiClient.delete<ModelPricingListResponse>(deletePath(provider, model), { accessToken: token }),
    onSuccess: (data) => {
      queryClient.setQueryData(modelPricingKeys.all, data);
      toast.success(t("modelPricing.toasts.deleted"));
    },
    onError: () => toast.fromError(t("modelPricing.toasts.deleteFailed")),
  });

  return {
    overrides: list.data?.overrides ?? [],
    revision: list.data?.revision ?? 0,
    isLoading: list.isLoading,
    save,
    remove,
  };
};

export const usePricingCatalog = (enabled: boolean) => {
  const options = {
    queryKey: modelPricingKeys.catalog,
    queryFn: () => modelCostMap(true) as Promise<Record<string, CatalogEntry>>,
    enabled,
    staleTime: Infinity,
    retry: false,
  };
  return useQuery(options);
};
