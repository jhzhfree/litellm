import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminPanel from "./AdminPanel";

vi.mock("@/components/Settings/AdminSettings/SSOSettings/SSOSettings", () => ({
  default: () => <div>SSO Settings</div>,
}));

vi.mock("@/components/SCIM", () => ({
  default: () => <div>SCIM Config</div>,
}));

const mockUseAuthorized = vi.fn();
vi.mock("@/app/(dashboard)/hooks/useAuthorized", () => ({
  default: () => mockUseAuthorized(),
}));

describe("AdminPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuthorized.mockReturnValue({
      accessToken: "test-token",
      userId: "user-1",
      userRole: "Admin",
      isViewOnly: false,
    });
  });

  it("should render the admin panel", () => {
    render(<AdminPanel />);
    expect(screen.getByRole("heading", { name: "Admin Settings", level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/go to 'internal users' page to add other admins/i)).toBeInTheDocument();
  });

  describe("Tabs", () => {
    it("renders the remaining tabs without Security Settings, UI Settings or secret managers", () => {
      render(<AdminPanel />);
      expect(screen.getByRole("tab", { name: /sso settings/i })).toBeInTheDocument();
      expect(screen.queryByRole("tab", { name: /security settings/i })).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /scim/i })).toBeInTheDocument();
      expect(screen.queryByRole("tab", { name: /ui settings/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("tab", { name: /hashicorp vault/i })).not.toBeInTheDocument();
      expect(screen.queryByRole("tab", { name: /cyberark conjur/i })).not.toBeInTheDocument();
    });

    it("should display SCIM content when SCIM tab is clicked", async () => {
      const user = userEvent.setup();
      render(<AdminPanel />);
      await user.click(screen.getByRole("tab", { name: /scim/i }));
      expect(screen.getByText("SCIM Config")).toBeInTheDocument();
    });
  });
});
