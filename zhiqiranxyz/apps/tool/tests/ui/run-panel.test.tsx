import { it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  act,
  cleanup,
  fireEvent,
} from "@testing-library/react";
import { RunPanel, type RunRecord } from "../../src/run-panel";
class Stream {
  static instances: Stream[] = [];
  listeners = new Map<string, (e: MessageEvent) => void>();
  onerror: (() => void) | null = null;
  closed = false;
  constructor(readonly url: string) {
    Stream.instances.push(this);
  }
  addEventListener(type: string, listener: (e: MessageEvent) => void) {
    this.listeners.set(type, listener);
  }
  close() {
    this.closed = true;
  }
  emit(type: string, data: unknown) {
    this.listeners.get(type)?.({ data: JSON.stringify(data) } as MessageEvent);
  }
}
const record: RunRecord = {
  id: "run-03",
  toolId: "prompt-optimizer",
  state: "succeeded",
  revision: 1,
  operation: "optimize",
  result: [{ text: "PRIVATE_UI_OUTPUT" }],
  steps: [
    { step: "main", state: "succeeded", output: { text: "PRIVATE_UI_OUTPUT" } },
  ],
  partial: false,
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Stream.instances = [];
});
it("F0903-UI-QUERY completed output survives terminal notification, reconnect only GETs original run and replays no model request", async () => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
    Response.json({ data: record }),
  );
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("EventSource", Stream);
  render(<RunPanel initial={record} csrf="fixture-csrf" />);
  await act(async () => {});
  expect(screen.getByText(/PRIVATE_UI_OUTPUT/)).toBeVisible();
  act(() => Stream.instances[0].emit("complete", { terminal: true }));
  expect(screen.getByText(/PRIVATE_UI_OUTPUT/)).toBeVisible();
  await act(async () => {
    Stream.instances[0].emit("run", { seq: 1, type: "succeeded" });
  });
  fireEvent.click(screen.getByRole("button", { name: "重新连接" }));
  await act(async () => {});
  expect(Stream.instances.at(-1)!.url).toContain("&after=1");
  expect(
    fetch.mock.calls.every((c) => !(c[1] as RequestInit | undefined)?.method),
  ).toBe(true);
});
it("F0903-UI-REVOKE stream access change or failed current query masks previous output and retires the surrounding private view", async () => {
  let resolve!: (r: Response) => void;
  const late = new Promise<Response>((r) => (resolve = r));
  vi.stubGlobal(
    "fetch",
    vi.fn(() => late),
  );
  vi.stubGlobal("EventSource", Stream);
  const retire = vi.fn();
  render(
    <RunPanel initial={record} csrf="fixture-csrf" onAccessChanged={retire} />,
  );
  await act(async () => {});
  act(() =>
    Stream.instances[0].emit("access_changed", { code: "ACCESS_CHANGED" }),
  );
  expect(screen.queryByText(/PRIVATE_UI_OUTPUT/)).not.toBeInTheDocument();
  await act(async () => resolve(Response.json({ data: record })));
  expect(screen.queryByText(/PRIVATE_UI_OUTPUT/)).not.toBeInTheDocument();
  expect(retire).toHaveBeenCalledOnce();
  expect(Stream.instances[0].closed).toBe(true);
});
