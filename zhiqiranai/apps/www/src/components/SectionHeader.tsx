'use client';

import { motion } from 'framer-motion';
import { cn } from '../lib/utils';

interface SectionHeaderProps {
  index: string;
  eyebrow: string;
  title: React.ReactNode;
  description?: string;
  dark?: boolean;
  center?: boolean;
  className?: string;
}

export default function SectionHeader({
  index,
  eyebrow,
  title,
  description,
  dark = false,
  center = false,
  className,
}: SectionHeaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }}
      className={cn('mb-14 md:mb-20', center && 'text-center', className)}
    >
      <div
        className={cn(
          'flex items-center gap-4 mb-6',
          center && 'justify-center'
        )}
      >
        <span className={cn('label-mono', dark ? 'text-brand-blue' : 'text-brand-blue')}>
          {index}
        </span>
        <span className={cn('h-px w-10', dark ? 'bg-white/25' : 'bg-ink/20')} />
        <span className={cn('label-mono', dark ? 'text-white/50' : 'text-text-muted')}>
          {eyebrow}
        </span>
      </div>
      <h2
        className={cn(
          'font-display font-semibold leading-[1.15] text-3xl md:text-[44px] lg:text-[52px]',
          dark ? 'text-white' : 'text-ink'
        )}
      >
        {title}
      </h2>
      {description && (
        <p
          className={cn(
            'mt-5 text-base md:text-lg leading-relaxed font-body max-w-xl',
            center && 'mx-auto',
            dark ? 'text-white/60' : 'text-text-body'
          )}
        >
          {description}
        </p>
      )}
    </motion.div>
  );
}
