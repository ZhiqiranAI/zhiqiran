import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  cleanup,
} from "@testing-library/react";
import { CourseAccessBoundary } from "../../src/course-access-boundary";
afterEach(cleanup);
const pending = () => {
  let resolve!: (v: unknown) => void, reject!: (e: Error) => void;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
it("F0603-RACE an older successful permission response cannot restore handout or thumbnail after a newer denial", async () => {
  const a = pending(),
    b = pending(),
    recheck = vi
      .fn()
      .mockReturnValueOnce(a.promise)
      .mockReturnValueOnce(b.promise);
  render(
    <CourseAccessBoundary recheck={recheck}>
      <div>
        PRIVATE_HANDOUT
        <img src="/private-page" alt="教师缩略图" />
      </div>
    </CourseAccessBoundary>,
  );
  fireEvent.focus(window);
  fireEvent(
    window,
    new StorageEvent("storage", {
      key: "zhiqiranxyz.auth.frontchannel-logout",
      newValue: "revoked",
    }),
  );
  await act(async () => b.reject(Error("ACCESS_DENIED")));
  await act(async () => a.resolve({ authorized: true }));
  expect(screen.queryByText("PRIVATE_HANDOUT")).toBeNull();
  expect(screen.queryByRole("img")).toBeNull();
  expect(recheck).toHaveBeenCalledTimes(2);
});
it("F0603-PAGEHIDE hiding a page retires in-flight reads; only a fresh current permission check can restore the view", async () => {
  const a = pending(),
    b = pending(),
    recheck = vi
      .fn()
      .mockReturnValueOnce(a.promise)
      .mockReturnValueOnce(b.promise);
  render(
    <CourseAccessBoundary recheck={recheck}>
      <div>PRIVATE_HANDOUT</div>
    </CourseAccessBoundary>,
  );
  fireEvent.focus(window);
  fireEvent(window, new PageTransitionEvent("pagehide"));
  await act(async () => a.resolve({ authorized: true }));
  expect(screen.queryByText("PRIVATE_HANDOUT")).toBeNull();
  fireEvent.focus(window);
  await act(async () => b.resolve({ authorized: true }));
  expect(screen.getByText("PRIVATE_HANDOUT")).toBeDefined();
});
