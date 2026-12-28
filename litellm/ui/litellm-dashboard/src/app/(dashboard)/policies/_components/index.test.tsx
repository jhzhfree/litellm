import React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/../tests/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PoliciesPanel from "./index";

const networkingMocks = vi.hoisted(() => ({
  getPoliciesList: vi.fn().mockResolvedValue({ policies: [] }),
  getGuardrailsList: vi.fn().mockResolvedValue({ guardrails: [] }),
  getPolicyInfo: vi.fn().mockResolvedValue({}),
  deletePolicyCall: vi.fn().mockResolvedValue(undefined),
  createPolicyCall: vi.fn(),
  updatePolicyCall: vi.fn(),
  createGuardrailCall: vi.fn(),
  enrichPolicyTemplate: vi.fn(),
}));

vi.mock("@/components/networking", () => ({
  ...networkingMocks,
}));

vi.mock("./policy_templates", () => ({
  __esModule: true,
  default: () => <div data-testid="policy-templates-stub" />,
}));

vi.mock("./pipeline_flow_builder", () => ({
  FlowBuilderPage: ({ onBack }: { onBack: () => void }) => (
    <button type="button" onClick={onBack}>
      Back to policies
    </button>
  ),
}));

vi.mock("./policy_info", () => ({
  __esModule: true,
  default: () => null,
}));

vi.mock("./add_policy_form", () => ({
  __esModule: true,
  default: () => null,
}));

vi.mock("./guardrail_selection_modal", () => ({
  __esModule: true,
  default: () => null,
}));

vi.mock("./template_parameter_modal", () => ({
  __esModule: true,
  default: () => null,
}));

vi.mock("./ai_suggestion_modal", () => ({
  __esModule: true,
  default: () => null,
}));

vi.mock("./policy_test_panel", () => ({
  __esModule: true,
  default: () => null,
}));

describe("PoliciesPanel flow builder", () => {
  const POLICY_ID = "pol-11111111-2222-3333-4444-555555555555";

  beforeEach(() => {
    vi.clearAllMocks();
    networkingMocks.getPoliciesList.mockResolvedValue({
      policies: [
        {
          policy_id: POLICY_ID,
          policy_name: "pii-policy",
          inherit: null,
          description: null,
          guardrails_add: [],
          guardrails_remove: [],
          condition: null,
          definition_location: "db",
        },
      ],
    });
  });

  afterEach(() => {
    networkingMocks.getPoliciesList.mockResolvedValue({ policies: [] });
  });

  it("replaces the tabs and policy table with the flow builder while editing, then restores them on back", async () => {
    const user = userEvent.setup();
    renderWithProviders(<PoliciesPanel accessToken="test-token" userRole="Admin" />);

    await user.click(screen.getByRole("tab", { name: /^policies$/i }));
    await user.click(await screen.findByTestId(`policy-actions-${POLICY_ID}`));
    await user.click(await screen.findByTestId("policy-action-edit"));

    expect(await screen.findByRole("button", { name: "Back to policies" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /^policies$/i })).not.toBeInTheDocument();
    expect(screen.queryByText("pii-policy")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Back to policies" }));

    expect(await screen.findByText("pii-policy")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /^policies$/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("button", { name: "Back to policies" })).not.toBeInTheDocument();
  });
});
