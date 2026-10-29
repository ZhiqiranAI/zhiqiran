// Text-only Markdown subset. No HTML, MDX, image, URL or attribute is executable.
// Every source fragment is a React text child; never use innerHTML with this data.
export function cleanMarkdown(source: string): string {
  const normalized = source
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();
  let fence = false;
  for (const line of normalized.split("\n")) {
    if (/^\s*```/.test(line)) {
      fence = !fence;
      continue;
    }
    // Raw HTML/MDX is rejected rather than passed to a browser parser. Code
    // examples may contain any text because fenced code is always escaped.
    if (!fence && /<\/?[a-zA-Z!]|<\s*>|\{\s*(?:import|export)\b/.test(line))
      throw new Error("RAW_HTML_OR_MDX_NOT_ALLOWED");
  }
  if (fence) throw new Error("UNCLOSED_CODE_FENCE");
  return normalized;
}
export function SafeMarkdown({ source }: { source: string }) {
  const lines = cleanMarkdown(source).split("\n");
  const output = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      const code = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i]))
        code.push(lines[i]);
      output.push(
        <pre key={i}>
          <code>{code.join("\n")}</code>
        </pre>,
      );
    } else if (/^#{1,6}\s/.test(line)) {
      output.push(<h3 key={i}>{line.replace(/^#{1,6}\s+/, "")}</h3>);
    } else if (line.trim()) {
      output.push(
        <p key={i} style={{ whiteSpace: "pre-wrap" }}>
          {line}
        </p>,
      );
    }
  }
  return <div>{output}</div>;
}
