import { cn } from '@zhiqiran/utils/cn';

import './hero-card.css';

type HeroCardProps = {
  title: string;
  description: string;
  actionLabel: string;
  className?: string;
};

export function HeroCard({
  title,
  description,
  actionLabel,
  className,
}: HeroCardProps) {
  return (
    <section className={cn('hero-card', className)}>
      <span className="hero-card__eyebrow">Monorepo Starter</span>
      <h1>{title}</h1>
      <p>{description}</p>
      <button type="button">{actionLabel}</button>
    </section>
  );
}
