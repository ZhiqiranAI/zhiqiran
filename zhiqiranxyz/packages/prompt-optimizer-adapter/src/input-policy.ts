// Shared text-only policy; no engine, credentials or Node dependencies in browser.
export const inputLimits = Object.freeze({
  prompt: 20000,
  instruction: 4000,
  test: 8000,
  variables: 20,
  variableValues: 20000,
});
export const codePoints = (s: string) => [...s].length;
export const validUnicode = (s: string) =>
  !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(
    s,
  );
export function textIssue(s: unknown, max: number, required = true) {
  return (
    typeof s !== "string" ||
    !validUnicode(s) ||
    codePoints(s) > max ||
    (required && !s.trim())
  );
}
export type InputDraft = {
  mode: "system" | "user";
  prompt: string;
  instruction: string;
  variables: { name: string; value: string }[];
  testInput: string;
};
export function draftIssue(d: InputDraft, iterate = false) {
  if (textIssue(d.prompt, inputLimits.prompt))
    return "原提示词需为1—20,000个Unicode码点。";
  if (iterate && textIssue(d.instruction, inputLimits.instruction))
    return "迭代要求需为1—4,000个Unicode码点。";
  if (textIssue(d.testInput, inputLimits.test, false))
    return "测试输入最多8,000个Unicode码点。";
  if (d.variables.length > inputLimits.variables) return "最多20项变量。";
  if (
    new Set(d.variables.map((v) => v.name)).size !== d.variables.length ||
    d.variables.some(
      (v) =>
        !v.name.trim() ||
        /[{}\r\n]/.test(v.name) ||
        !validUnicode(v.name) ||
        !validUnicode(v.value),
    )
  )
    return "变量名须唯一且非空，不能含花括号或换行。";
  if (
    d.variables.reduce((n, v) => n + codePoints(v.value), 0) >
    inputLimits.variableValues
  )
    return "变量值合计最多20,000个Unicode码点。";
  return "";
}
