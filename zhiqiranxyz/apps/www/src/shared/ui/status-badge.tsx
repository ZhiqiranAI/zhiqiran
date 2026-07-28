export function StatusBadge({
  children,
  tone = "neutral",
}: {
  readonly children: string;
  readonly tone?: "neutral" | "info" | "success" | "warning";
}) {
  return (
    <span className={`status-badge status-badge-${tone}`}>
      {children}
    </span>
  );
}
