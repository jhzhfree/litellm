import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient, modelCostMap } from "@/components/networking";
import { toast } from "@/lib/toast";

import type { ModelPricingListResponse } from "../types";
import { ModelPricingPage } from "./ModelPricingPage";

const auth = vi.hoisted(() => ({ accessToken: "sk-test", userRole: "proxy_admin" }));

vi.mock("@/app/(dashboard)/hooks/useAuthorized", () => ({
  default: () => auth,
}));
vi.mock("@/components/networking", () => ({
  apiClient: { get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  modelCostMap: vi.fn(),
}));
vi.mock("@/lib/toast", () => ({
  toast: { success: vi.fn(), fromError: vi.fn() },
}));

const mockGet = vi.mocked(apiClient.get);
const mockPut = vi.mocked(apiClient.put);
const mockDelete = vi.mocked(apiClient.delete);
const mockCatalog = vi.mocked(modelCostMap);

const EMPTY: ModelPricingListResponse = { revision: 0, overrides: [] };
const SAVED: ModelPricingListResponse = {
  revision: 1,
  overrides: [
    {
      provider: "openai",
      model: "gpt-4o",
      input_cost_per_million: 2.5,
      output_cost_per_million: 10,
    },
  ],
};

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ModelPricingPage />
    </QueryClientProvider>,
  );

describe("ModelPricingPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.accessToken = "sk-test";
    auth.userRole = "proxy_admin";
    mockGet.mockResolvedValue(EMPTY);
    mockPut.mockResolvedValue(SAVED);
    mockDelete.mockResolvedValue(EMPTY);
    mockCatalog.mockResolvedValue({ "gpt-4o": { litellm_provider: "openai" } });
  });

  it("sends a provider-scoped per-million pricing payload when saving an override", async () => {
    renderPage();
    expect(await screen.findByText("No custom pricing configured")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Add Pricing Override" }));
    fireEvent.change(await screen.findByLabelText("Provider"), { target: { value: "openai" } });
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: "gpt-4o" } });
    fireEvent.change(screen.getByLabelText("Input price / 1M tokens"), { target: { value: "2.5" } });
    fireEvent.change(screen.getByLabelText("Output price / 1M tokens"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(mockPut).toHaveBeenCalledWith("/model/pricing", {
        accessToken: "sk-test",
        body: {
          provider: "openai",
          model: "gpt-4o",
          input_cost_per_million: 2.5,
          output_cost_per_million: 10,
        },
      });
    });
    expect(toast.success).toHaveBeenCalledWith("Pricing override saved");
    expect(await screen.findByText("2.5")).toBeVisible();
  });

  it("shows existing overrides and deletes the selected pair", async () => {
    mockGet.mockResolvedValue(SAVED);
    renderPage();
    expect(await screen.findByText("gpt-4o")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Delete pricing override" }));
    expect(await screen.findByText("Remove the custom price for openai/gpt-4o and restore the catalog rate.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith("/model/pricing/openai/gpt-4o", { accessToken: "sk-test" });
    });
  });

  it("hides editing controls for non-admin users", async () => {
    auth.userRole = "proxy_admin_viewer";
    mockGet.mockResolvedValue(SAVED);
    renderPage();
    expect(await screen.findByText("gpt-4o")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add Pricing Override" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete pricing override" })).not.toBeInTheDocument();
  });
});
