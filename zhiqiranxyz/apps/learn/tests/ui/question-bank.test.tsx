import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { QuestionBankManager } from "../../src/question-bank-manager";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("L21202-UI submits pasted table preview and displays safe row issues", async () => {
  const mock = vi.fn(async (_url: string, request?: RequestInit) => {
    expect(request?.headers).toMatchObject({ "X-CSRF-Token": "fixture" });
    const cmd = JSON.parse(String(request?.body));
    expect(cmd).toMatchObject({
      action: "preview", rows: [{ id: "q.test", options: [], answer: ["a"], source: null }],
    });
    return Response.json({ data: { issues: [{ row: 1, field: "source", code: "INVALID_FIELD" }], saved: [] } });
  });
  vi.stubGlobal("fetch", mock);
  render(<QuestionBankManager subjectId="adp-fde" csrf="fixture" />);
  expect(mock).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("批量表格或 JSON 数组"), { target: { value: [
    "id\ttype\tstem\toptions\tanswer\texplanation\tpointId\tpool\tdifficulty\tcognition\tsource",
    'q.test\tsingle\t合成题\t[]\t["a"]\t解释\tkp.model-basics\tpractice\tbasic\tapply\tinvalid',
  ].join("\n") } });
  fireEvent.click(screen.getByRole("button", { name: "校验批次" }));
  expect(await screen.findByText("第 1 行 · source · INVALID_FIELD")).toBeTruthy();
  expect(mock).toHaveBeenCalledTimes(1);
});
