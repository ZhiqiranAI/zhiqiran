import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomePage } from "./home-page";

describe("HomePage", () => {
  it("renders the main station value proposition", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /统一收拢到 zhiqiran\.xyz/i,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText(/当前可编排 Skill/i)).toBeInTheDocument();
    expect(screen.getByText(/模块化目录/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /去认证中心登录/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /手机号注册/i })).toBeInTheDocument();
  });
});
