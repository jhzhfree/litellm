import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DeprecationBanner } from "./DeprecationBanner";

describe("DeprecationBanner", () => {
  it("names the deprecated feature", () => {
    render(<DeprecationBanner featureName="Workflows" />);

    expect(screen.getByRole("alert")).toHaveTextContent("Workflows");
  });

  it("does not render a documentation link", () => {
    render(<DeprecationBanner featureName="Workflows" />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
