import type {
  CSSProperties,
  ComponentPropsWithoutRef,
  PropsWithChildren,
  ReactNode,
} from "react";

export function AuthPageShell(input: PropsWithChildren<{
  title: string;
  description: string;
  aside?: ReactNode;
}>) {
  return (
    <main style={pageStyle}>
      <section style={heroStyle}>
        <p style={eyebrowStyle}>zhiqiran.xyz 统一认证中心</p>
        <h1 style={titleStyle}>{input.title}</h1>
        <p style={descriptionStyle}>{input.description}</p>
      </section>

      <section style={contentCardStyle}>{input.children}</section>

      {input.aside ? <section style={asideCardStyle}>{input.aside}</section> : null}
    </main>
  );
}

export function AuthSection(input: PropsWithChildren<{ title: string; copy?: string }>) {
  return (
    <section style={sectionStyle}>
      <h2 style={sectionTitleStyle}>{input.title}</h2>
      {input.copy ? <p style={sectionCopyStyle}>{input.copy}</p> : null}
      {input.children}
    </section>
  );
}

export function Field(input: PropsWithChildren<{ label: string }>) {
  return (
    <label style={fieldStyle}>
      <span style={fieldLabelStyle}>{input.label}</span>
      {input.children}
    </label>
  );
}

export function TextInput(props: ComponentPropsWithoutRef<"input">) {
  return <input {...props} style={{ ...inputStyle, ...props.style }} />;
}

export function SubmitButton(props: ComponentPropsWithoutRef<"button">) {
  return (
    <button
      {...props}
      style={{ ...buttonStyle, ...props.style }}
      type={props.type ?? "submit"}
    />
  );
}

export function LinkRow(input: { children: ReactNode }) {
  return <p style={linkRowStyle}>{input.children}</p>;
}

export const mutedTextStyle: CSSProperties = {
  margin: "12px 0 0",
  color: "#94a3b8",
  lineHeight: 1.7,
  fontSize: "14px",
};

const pageStyle: CSSProperties = {
  maxWidth: "720px",
  margin: "0 auto",
  padding: "56px 24px 72px",
};

const heroStyle: CSSProperties = {
  marginBottom: "24px",
};

const eyebrowStyle: CSSProperties = {
  margin: 0,
  color: "#7dd3fc",
  fontSize: "14px",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const titleStyle: CSSProperties = {
  margin: "12px 0 0",
  fontSize: "36px",
  lineHeight: 1.15,
};

const descriptionStyle: CSSProperties = {
  margin: "12px 0 0",
  color: "#cbd5e1",
  lineHeight: 1.8,
  fontSize: "16px",
};

const contentCardStyle: CSSProperties = {
  borderRadius: "24px",
  padding: "28px",
  background: "rgba(15, 23, 42, 0.9)",
  border: "1px solid rgba(148, 163, 184, 0.22)",
  boxShadow: "0 24px 80px rgba(15, 23, 42, 0.32)",
};

const asideCardStyle: CSSProperties = {
  ...contentCardStyle,
  marginTop: "18px",
};

const sectionStyle: CSSProperties = {
  display: "grid",
  gap: "14px",
};

const sectionTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: "20px",
};

const sectionCopyStyle: CSSProperties = {
  margin: 0,
  color: "#cbd5e1",
  lineHeight: 1.7,
};

const fieldStyle: CSSProperties = {
  display: "grid",
  gap: "8px",
};

const fieldLabelStyle: CSSProperties = {
  color: "#e2e8f0",
  fontWeight: 600,
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: "14px",
  border: "1px solid rgba(148, 163, 184, 0.28)",
  background: "rgba(15, 23, 42, 0.72)",
  color: "#f8fafc",
  padding: "12px 14px",
  fontSize: "15px",
};

const buttonStyle: CSSProperties = {
  border: "none",
  borderRadius: "999px",
  padding: "12px 18px",
  background: "#38bdf8",
  color: "#082f49",
  fontWeight: 700,
  cursor: "pointer",
};

const linkRowStyle: CSSProperties = {
  margin: 0,
  color: "#cbd5e1",
  lineHeight: 1.8,
};
