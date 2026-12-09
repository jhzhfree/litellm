import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createGuardrailCall } from "@/components/networking";
import LocalTemplateModal from "./LocalTemplateModal";

vi.mock("@/components/networking", () => ({
  createGuardrailCall: vi.fn(),
}));

const mockCreate = vi.mocked(createGuardrailCall);

describe("LocalTemplateModal", () => {
  const onClose = vi.fn();
  const onSuccess = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate.mockResolvedValue({} as never);
  });

  it("loads the selected template, lets the user edit it, and saves a database guardrail", async () => {
    const user = userEvent.setup();
    render(<LocalTemplateModal visible onClose={onClose} onSuccess={onSuccess} accessToken="test-token" />);

    const nameInput = await screen.findByLabelText("Guardrail Name");
    expect(nameInput).toHaveValue("financial-data-guard");

    await user.click(screen.getByLabelText("Template"));
    const options = await screen.findAllByText("Sensitive Topic Guard");
    const sensitiveOption = options.at(-1);
    if (!sensitiveOption) throw new Error("sensitive template option not rendered");
    await user.click(sensitiveOption);

    await waitFor(() => expect(nameInput).toHaveValue("sensitive-topic-guard"));

    fireEvent.change(nameInput, { target: { value: "custom-sensitive-guard" } });
    const routeInput = screen.getByLabelText("Route to model");
    fireEvent.change(routeInput, { target: { value: "custom-local-model" } });

    await user.click(screen.getByRole("button", { name: /save guardrail/i }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    const [token, payload] = mockCreate.mock.calls[0] as [string, Record<string, Record<string, unknown>>];
    expect(token).toBe("test-token");
    const expectedParams = {
      guardrail: "custom.litellm_custom.sensitive_topic_guardrail.SensitiveTopicGuardrail",
      mode: "pre_call",
      default_on: true,
      on_sensitive_data: "route",
      sensitive_data_route_to_model: "custom-local-model",
      block_salary_questions: true,
    };
    expect(payload.guardrail_name).toBe("custom-sensitive-guard");
    expect(payload.litellm_params).toMatchObject(expectedParams);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("does not render when hidden", () => {
    render(<LocalTemplateModal visible={false} onClose={onClose} onSuccess={onSuccess} accessToken="test-token" />);

    expect(screen.queryByText("Create Guardrail from Template")).not.toBeInTheDocument();
  });
});
