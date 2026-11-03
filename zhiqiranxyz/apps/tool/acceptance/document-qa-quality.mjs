// Shared rubric for persisted observations. Callers collect source bytes and
// outcomes under the intended stage. Fixture observations confer no I admission.
export function verifyQaCase(test, observation) {
  const { result, dispatches, denied } = observation;
  if (test.expected === "denied")
    return denied === true && result == null && dispatches === 0;
  if (
    denied ||
    dispatches < 1 ||
    !Number.isSafeInteger(dispatches) ||
    result?.schema !== "document-qa-result-v1" ||
    result.status !== test.expected ||
    !Array.isArray(result.citations)
  )
    return false;
  const expected = test.quotes ?? [];
  const excerpts = [];
  for (const citation of result.citations) {
    if (!citation || typeof citation !== "object") return false;
    const { source, start, end } = citation;
    const text = test.texts[source - 1];
    if (
      !Number.isSafeInteger(source) ||
      typeof text !== "string" ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      end <= start ||
      end > text.length
    )
      return false;
    excerpts.push({ source, text: text.slice(start, end) });
  }
  const matches = (excerpt, quote) =>
    excerpt.source === quote.source && excerpt.text.includes(quote.quote);
  return (
    expected.every((quote) =>
      excerpts.some((excerpt) => matches(excerpt, quote)),
    ) &&
    excerpts.every((excerpt) =>
      expected.some((quote) => matches(excerpt, quote)),
    )
  );
}
