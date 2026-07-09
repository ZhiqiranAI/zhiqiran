import type { AnchorHTMLAttributes, ReactNode } from "react";

import { AnimatedArrowButton } from "@/components/ui/animated-arrow-button";

type RippleButtonProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "children" | "className"
> & {
  children: ReactNode;
  className?: string;
  variant?: "primary" | "secondary";
  size?: "default" | "lg";
};

export function RippleButton({
  children,
  className,
  variant = "primary",
  size = "default",
  ...props
}: RippleButtonProps) {
  return (
    <AnimatedArrowButton
      className={className}
      variant={variant}
      size={size}
      {...props}
    >
      {children}
    </AnimatedArrowButton>
  );
}
