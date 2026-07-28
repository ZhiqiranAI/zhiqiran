import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createDemoIdentity } from "@/core/auth/demo-session";
import { useAppStore } from "@/core/state/app-store";

import { WorkspaceAdminPage } from "./workspace-admin-page";

describe("WorkspaceAdminPage", () => {
  it("shows access guidance for non-admin identities", () => {
    useAppStore.setState({
      identity: createDemoIdentity("teacher"),
    });

    render(<WorkspaceAdminPage />);

    expect(screen.getByText(/当前身份不是管理员/i)).toBeInTheDocument();
  });
});
