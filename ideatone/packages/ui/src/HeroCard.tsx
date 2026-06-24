import type { ReactNode } from "react"

export interface HeroCardProps {
  eyebrow?: string
  title: string
  description: string
  children?: ReactNode
}

export function HeroCard({ eyebrow, title, description, children }: HeroCardProps) {
  return (
    <section
      style={{
        padding: "32px",
        borderRadius: "24px",
        border: "1px solid rgba(148, 163, 184, 0.22)",
        background: "linear-gradient(135deg, rgba(30, 41, 59, 0.95), rgba(15, 23, 42, 0.9))",
        boxShadow: "0 24px 80px rgba(2, 6, 23, 0.35)",
      }}
    >
      {eyebrow ? (
        <p
          style={{
            margin: 0,
            color: "#7dd3fc",
            fontSize: "0.85rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          {eyebrow}
        </p>
      ) : null}
      <h1 style={{ margin: "12px 0 8px", fontSize: "clamp(2rem, 6vw, 3.5rem)" }}>{title}</h1>
      <p style={{ margin: 0, color: "#cbd5e1", fontSize: "1.05rem", maxWidth: "40rem" }}>{description}</p>
      {children ? <div style={{ marginTop: "20px" }}>{children}</div> : null}
    </section>
  )
}
