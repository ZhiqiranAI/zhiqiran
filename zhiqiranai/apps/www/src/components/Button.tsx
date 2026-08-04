import { ArrowRight } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { cn } from '../lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size = 'sm' | 'md' | 'lg';

function buttonClasses({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
}) {
  return cn(
    'group relative inline-flex items-center justify-center gap-2 font-body font-medium transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/50',
    {
      'bg-brand-blue text-white hover:bg-[#1d4fd1] active:scale-[0.98]': variant === 'primary',
      'border border-white/30 text-white hover:border-white/70 hover:bg-white/5':
        variant === 'secondary',
      'bg-transparent text-text-body hover:text-brand-blue': variant === 'ghost',
      'h-9 px-5 text-[13px] tracking-wide': size === 'sm',
      'h-12 px-7 text-[15px] tracking-wide': size === 'md',
      'h-14 px-9 text-base tracking-wide': size === 'lg',
    },
    className
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: React.ReactNode;
  className?: string;
  withArrow?: boolean;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  children,
  className,
  withArrow = false,
  ...props
}: ButtonProps) {
  return (
    <button className={buttonClasses({ variant, size, className })} {...props}>
      {children}
      {withArrow && (
        <ArrowRight
          size={size === 'sm' ? 14 : 16}
          className="transition-transform duration-300 group-hover:translate-x-1"
        />
      )}
    </button>
  );
}

interface ButtonLinkProps {
  to: '/' | '/product' | '/subjects' | '/pricing' | '/about' | '/contact';
  variant?: Variant;
  size?: Size;
  children: React.ReactNode;
  className?: string;
  withArrow?: boolean;
}

export function ButtonLink({
  to,
  variant = 'primary',
  size = 'md',
  children,
  className,
  withArrow = false,
}: ButtonLinkProps) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, className })}>
      {children}
      {withArrow && (
        <ArrowRight
          size={size === 'sm' ? 14 : 16}
          className="transition-transform duration-300 group-hover:translate-x-1"
        />
      )}
    </Link>
  );
}
