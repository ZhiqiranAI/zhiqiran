import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type SharedProps = {
  readonly children: ReactNode;
  readonly tone?: "primary" | "secondary";
};

type ButtonProps = SharedProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    readonly href?: never;
  };

type LinkProps = SharedProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    readonly href: string;
  };

function getClassName(tone: "primary" | "secondary" = "primary") {
  return tone === "primary" ? "action-button action-button-primary" : "action-button action-button-secondary";
}

export function ActionButton(props: ButtonProps | LinkProps) {
  const tone = props.tone ?? "primary";
  if ("href" in props && props.href) {
    const { children, href, tone: _tone, className, ...rest } = props as LinkProps;
    return (
      <a className={`${getClassName(tone)} ${className ?? ""}`.trim()} href={href} {...rest}>
        {children}
      </a>
    );
  }

  const { children, tone: _tone, className, ...rest } = props as ButtonProps;
  return (
    <button className={`${getClassName(tone)} ${className ?? ""}`.trim()} {...rest}>
      {children}
    </button>
  );
}
