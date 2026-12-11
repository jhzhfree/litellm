import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "@/../tests/test-utils";

import BasicSettingsPage from "./page";

describe("BasicSettingsPage", () => {
  it("offers language and currency preferences in one place", () => {
    renderWithProviders(<BasicSettingsPage />);

    expect(screen.getByRole("combobox", { name: /Language/ })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Currency/ })).toBeInTheDocument();
  });
});
