import { describe, expect, it } from 'vitest';

import { cn } from './utils';

describe('cn', () => {
  it('合并多个类名', () => {
    expect(cn('px-4', 'text-white')).toBe('px-4 text-white');
  });

  it('忽略 falsy 值', () => {
    expect(cn('px-4', false, undefined, null, 'py-2')).toBe('px-4 py-2');
  });

  it('合并冲突的 Tailwind 类，保留后者', () => {
    expect(cn('px-4', 'px-8')).toBe('px-8');
  });
});
