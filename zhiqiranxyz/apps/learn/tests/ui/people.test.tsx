import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import {
  PeopleManager,
  InvitationView,
  MyClassList,
} from "../../src/people-manager";
import { CourseAccessBoundary } from "../../src/course-access-boundary";
import type { PeopleIndex } from "@zhiqiranxyz/core/courses/people";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const data: PeopleIndex & { csrfToken: string } = {
  csrfToken: "csrf",
  subjects: [
    {
      id: "s1",
      title: "Course",
      revision: 7,
      classes: [
        {
          id: "c1",
          title: "Class",
          offeringId: "offline",
          state: "active",
          alumniAccess: false,
          accessUntil: "2099-01-01T00:00:00Z",
          members: [
            {
              userId: "student",
              active: true,
              accessUntil: "2098-01-01T00:00:00Z",
            },
          ],
          teachers: [],
        },
      ],
      duties: [],
      invitations: [
        {
          id: "i1",
          recipientId: "student",
          classId: "c1",
          duty: null,
          state: "pending",
          accessUntil: "2098-01-01T00:00:00Z",
          inviteUntil: "2090-01-01T00:00:00Z",
        },
      ],
    },
  ],
};
it("F0401-UI exposes actual invite/class/role/teacher/member/deadline forms and no mail or self-enrollment promise", () => {
  render(<PeopleManager data={data} />);
  for (const title of [
    "新建线下班级",
    "邀请成员或课程职责",
    "调整已登记账号的课程职责",
    "指定授课教师",
    "邀请记录",
  ])
    expect(screen.getByText(title)).toBeTruthy();
  expect(screen.getByText(/不发送邮件/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "保存成员" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "保存结课与期限" })).toBeTruthy();
});
it("F0401-UI sends CAS/CSRF revoke command and clears privileged state if reauthorization fails", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response("", { status: 403 }));
  vi.stubGlobal("fetch", fetcher);
  render(<PeopleManager data={data} />);
  fireEvent.click(screen.getByRole("button", { name: "撤销邀请" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain("权限已变更"),
  );
  expect(screen.queryByText("Course")).toBeNull();
  const call = fetcher.mock.calls[0];
  expect(call[0]).toBe("/api/manage/classes");
  expect(call[1].headers["X-CSRF-Token"]).toBe("csrf");
  expect(JSON.parse(call[1].body)).toMatchObject({
    action: "revoke_invite",
    expectedRevision: 7,
    subjectId: "s1",
    invitationId: "i1",
  });
});
it("F0401-UI accepting requires explicit button, no mount request and no automatic enrollment", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(Response.json({ data: { state: "accepted" } }));
  vi.stubGlobal("fetch", fetcher);
  render(
    <InvitationView
      token={"a".repeat(64)}
      data={{
        csrfToken: "csrf",
        subjectTitle: "Course",
        classTitle: "Class",
        duty: null,
        state: "pending",
        accessUntil: "2098-01-01T00:00:00Z",
        inviteUntil: "2090-01-01T00:00:00Z",
      }}
    />,
  );
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "接受邀请" }));
  await waitFor(() => expect(screen.getByText(/已接受邀请/)).toBeTruthy());
  expect(fetcher.mock.calls[0][1]).toMatchObject({
    method: "POST",
    headers: { "X-CSRF-Token": "csrf" },
  });
});
it("F0401-UI fixed learner projection never displays teacher classes and hides old people data on pagehide", () => {
  const recheck = vi.fn().mockResolvedValue(undefined);
  render(
    <CourseAccessBoundary recheck={recheck}>
      <MyClassList
        surface="learner"
        data={{
          learner: [],
          teacher: [
            {
              id: "secret",
              subjectId: "s1",
              title: "Teacher Class",
              accessUntil: "2099",
            },
          ],
        }}
      />
    </CourseAccessBoundary>,
  );
  expect(screen.queryByText(/Teacher Class/)).toBeNull();
  expect(screen.getByText(/无需加入班级/)).toBeTruthy();
  fireEvent(window, new Event("pagehide"));
  expect(screen.queryByText(/我的学习班级/)).toBeNull();
  expect(screen.getByRole("status")).toBeTruthy();
});
