import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { QuestionBankManager } from "../../src/question-bank-manager";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("L21502-UI shows the exact revision impact before explicit independent correction", async () => {
  vi.stubGlobal("crypto", webcrypto);
  const ref = { id: "mock.case", revision: 2 };
  const counts = { submitted: 2, unsubmitted: 1, practice: 0, plans: 1 };
  const initial = { ref, retired: false, correction: null, counts,
    blueprints: [{ revision: 1, pool: "m1" }], attempts: [], practice: [], plans: [] };
  const commands: object[] = [];
  let corrected: object | null = null;
  vi.stubGlobal("fetch", vi.fn(async (url: string, request?: RequestInit) => {
    if (request?.method === "POST") {
      const body = JSON.parse(String(request.body));
      commands.push(body);
      corrected = { ...initial, retired: true, correction: { id: body.correctionId,
        reviewer: "reviewer", recordedAt: "2026-11-04", reason: body.reason } };
      return Response.json({ data: corrected });
    }
    if (url.includes("&impact=")) {
      expect(url).toContain("&impact=mock.case&revision=2");
      return Response.json({ data: { impact: corrected ?? initial } });
    }
    return Response.json({ data: url.includes("&blueprint=1")
      ? { blueprint: { revision: 1, state: "held" } } : { bank: [] } });
  }));
  render(<QuestionBankManager subjectId="adp-fde" csrf="fixture" />);
  fireEvent.change(screen.getByLabelText("纠错题目修订 JSON"), { target: { value: JSON.stringify(ref) } });
  fireEvent.click(screen.getByRole("button", { name: "查询修订影响" }));
  expect(await screen.findByText(/已交卷 2 · 未交卷 1/)).toBeTruthy();
  expect(screen.getByText(/r1\/m1/)).toBeTruthy();
  const confirm = screen.getByRole("button", { name: "确认纠错并紧急下架" });
  expect(confirm).toHaveProperty("disabled", true);
  expect(commands).toEqual([]);
  fireEvent.change(screen.getByLabelText("独立复核原因"), { target: { value: "受控复核原因" } });
  fireEvent.click(confirm);
  expect(await screen.findByText(/复核 reviewer/)).toBeTruthy();
  expect(commands).toEqual([{ action: "correct_revision", ref, reason: "受控复核原因", correctionId: expect.any(String) }]);
});
