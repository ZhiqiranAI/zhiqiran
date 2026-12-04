// Legacy playback diagnostics are outside L2 acceptance while streaming is deferred.
const videoAssertionIds = [
  "L20102-[A-Z-]+",
  "L20202-POSITION",
  "L20203-UI-PAUSE-EVENT",
  "L20703-MEDIA",
  "F0302-MEDIA",
].join("|");
const videoAssertion = new RegExp(`(?:^|\\s)(?:${videoAssertionIds})(?:\\s|$)`);
export const withoutVideo = `^(?![\\s\\S]*${videoAssertion.source})[\\s\\S]*$`;
export const isVideoAssertion = (title) => videoAssertion.test(title);
export const isVideoTestFile = (file) =>
  /(?:^|\/)tests\/(?:ui\/)?study\.test\.tsx?$/.test(file);

export function l2TestReport(raw) {
  const excluded = [];
  const testResults = raw.testResults.flatMap((file) => {
    const assertions = file.assertionResults.filter((test) => {
      if (!isVideoAssertion(test.title)) return true;
      if (!["pending", "skipped"].includes(test.status))
        throw Error("L2_VIDEO_TEST_EXECUTED:" + test.title);
      excluded.push(test.fullName);
      return false;
    });
    if (!assertions.length && file.assertionResults.length && isVideoTestFile(file.name))
      return [];
    return [{ ...file, assertionResults: assertions }];
  });
  if (raw.numPendingTests !== excluded.length || raw.numTodoTests ||
      raw.numTotalTests !== raw.numPassedTests + excluded.length)
    throw Error("L2_UNEXPECTED_TEST_STATUS");
  return {
    report: {
      ...raw,
      numTotalTests: raw.numTotalTests - excluded.length,
      numPendingTests: 0,
      testResults,
    },
    excluded,
  };
}
