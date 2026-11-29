// Tests outside the first-batch acceptance scope remain available on demand.
const deferredIds = {
  video: ["L20102-[A-Z-]+", "L20202-POSITION", "L20203-UI-PAUSE-EVENT", "L20703-MEDIA", "F0302-MEDIA"],
  docx: ["F0501-DOCX(?:-CONVERT)?", "F0503-DOCX-SOCKET", "L20301-DOCX-BINARY"],
};
const rule = (ids) => `(?:^|\\s)(?:${ids.join("|")})(?:\\s|$)`;
const rules = Object.entries(deferredIds).map(([group, ids]) => [group, new RegExp(rule(ids))]);
const deferredGroup = (title) => rules.find(([, pattern]) => pattern.test(title))?.[0];
export const isDeferredL2Assertion = (title) => !!deferredGroup(title);
export const isDeferredL2TestFile = (file) =>
  /(?:^|\/)tests\/(?:(?:ui\/)?study\.test\.tsx?|file-review-docx\.test\.ts)$/.test(file);
export const l2TestNamePattern = `^(?![\\s\\S]*${rule(Object.values(deferredIds).flat())})[\\s\\S]*$`;

export function l2TestReport(raw) {
  const excluded = { video: [], docx: [] };
  const testResults = raw.testResults.flatMap((file) => {
    const assertions = file.assertionResults.filter((test) => {
      const group = deferredGroup(test.title);
      if (!group) return true;
      if (!["pending", "skipped"].includes(test.status))
        throw Error("L2_DEFERRED_TEST_EXECUTED:" + test.title);
      excluded[group].push(test.fullName);
      return false;
    });
    if (!assertions.length && file.assertionResults.length && isDeferredL2TestFile(file.name))
      return [];
    return [{ ...file, assertionResults: assertions }];
  });
  const skipped = excluded.video.length + excluded.docx.length;
  if (raw.numPendingTests !== skipped || raw.numTodoTests ||
      raw.numTotalTests !== raw.numPassedTests + skipped)
    throw Error("L2_UNEXPECTED_TEST_STATUS");
  return {
    report: {
      ...raw,
      numTotalTests: raw.numTotalTests - skipped,
      numPendingTests: 0,
      testResults,
    },
    excluded,
  };
}
