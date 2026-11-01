import "@testing-library/jest-dom/vitest";
import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { SelfCourses } from "../../src/self-courses";
const offering = {
  id: "online",
  subjectId: "s1",
  title: "自学样课",
  available: true,
  claimMode: "login_claim" as const,
  durationDays: 30,
  policyRevision: 1,
  enrollments: [],
};
const initial = {
  offerings: [offering],
  manage: false,
  csrfToken: "csrf",
  userId: "u1",
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("L20101-UI-CLAIM expiry rule is shown before claim and only confirmed server enrollment opens a self-paced course", async () => {
  let granted = false;
  const fetch = vi.fn(async (_url, opts) => {
    if (opts.method === "POST") {
      granted = true;
      return Response.json({ data: { enrollmentId: "e1" } });
    }
    return Response.json({
      data: {
        ...initial,
        offerings: [
          {
            ...offering,
            enrollments: granted
              ? [
                  {
                    id: "e1",
                    userId: null,
                    revision: 1,
                    active: true,
                    validFrom: "2026-11-01T00:00:00Z",
                    validUntil: "2026-12-01T00:00:00Z",
                    status: "active",
                  },
                ]
              : [],
          },
        ],
      },
    });
  });
  vi.stubGlobal("fetch", fetch);
  render(<SelfCourses initial={initial} />);
  expect(screen.getByText(/首次领取起有效 30 天/)).toBeInTheDocument();
  expect(screen.queryByText("进入当前获准课程")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "领取 自学样课" }));
  await screen.findByText("进入当前获准课程");
  expect(fetch.mock.calls[0][0]).toBe("/api/self/claim");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    offeringId: "online",
    expectedPolicyRevision: 1,
  });
  expect(
    screen.getByRole("link", { name: "进入当前获准课程" }).getAttribute("href"),
  ).toContain(
    encodeURIComponent(
      JSON.stringify({ kind: "self_paced", enrollmentId: "e1" }),
    ),
  );
});
it("L20101-UI-UNKNOWN ambiguous management grant keeps exact original request key for explicit confirmation", async () => {
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(Error("lost"))
    .mockResolvedValueOnce(Response.json({ data: { replayed: true } }))
    .mockResolvedValueOnce(
      Response.json({ data: { ...initial, manage: true } }),
    );
  vi.stubGlobal("fetch", fetch);
  render(<SelfCourses initial={{ ...initial, manage: true }} />);
  fireEvent.change(screen.getByLabelText("目标账号"), {
    target: { value: "u2" },
  });
  fireEvent.change(screen.getByLabelText("生效时间（ISO，含时区）"), {
    target: { value: "2026-11-01T00:00:00Z" },
  });
  fireEvent.change(screen.getByLabelText("到期时间（ISO，含时区）"), {
    target: { value: "2026-12-01T00:00:00Z" },
  });
  fireEvent.click(screen.getByText("授予或恢复 自学样课"));
  await screen.findByText(/结果未确认/);
  fireEvent.click(screen.getByText("确认原操作"));
  await screen.findByText(/已确认原操作/);
  expect(fetch.mock.calls[0][1].body).toBe(fetch.mock.calls[1][1].body);
});
it("L20101-UI-EXPIRED expired or revoked grants retain dates and original-record explanation without an enter or reclaim link", () => {
  render(
    <SelfCourses
      initial={{
        ...initial,
        offerings: [
          {
            ...offering,
            enrollments: [
              {
                id: "e1",
                userId: null,
                revision: 1,
                active: true,
                validFrom: "2020-01-01T00:00:00Z",
                validUntil: "2021-01-01T00:00:00Z",
                status: "expired",
              },
            ],
          },
        ],
      }}
    />,
  );
  expect(screen.getByText(/本人权益 · 已到期/)).toBeInTheDocument();
  expect(screen.queryByText("进入当前获准课程")).toBeNull();
  expect(screen.queryByRole("button", { name: "领取 自学样课" })).toBeNull();
  expect(
    screen.getByText(/已有个人记录不会因到期或撤销被删除/),
  ).toBeInTheDocument();
});
it("L20101-UI-DENY permission failure clears private grants and cannot be replaced by a stale save response", async () => {
  const fetch = vi.fn(async () =>
    Response.json({ error: { code: "ACCESS_DENIED" } }, { status: 403 }),
  );
  vi.stubGlobal("fetch", fetch);
  render(<SelfCourses initial={initial} />);
  fireEvent.click(screen.getByRole("button", { name: "领取 自学样课" }));
  await screen.findByText("请重新确认自学访问权限");
  await waitFor(() => expect(screen.queryByText("自学样课")).toBeNull());
});
