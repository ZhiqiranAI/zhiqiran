import { useState, useEffect } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import { ButtonLink } from './Button';

const navItems = [
  { label: '首页', to: '/' },
  { label: '产品', to: '/product' },
  { label: '学科能力', to: '/subjects' },
  { label: '定价', to: '/pricing' },
  { label: '关于我们', to: '/about' },
  { label: '合作', to: '/contact' },
] as const;

// 顶部为深色 Hero 的页面：页头初始透明，滚动后切换为深色背景；
// 其余页面顶部为浅色背景，页头初始即为深色背景，保证内容可辨。
const darkHeroRoutes: readonly string[] = ['/', '/about'];

export default function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const hasDarkHero = darkHeroRoutes.includes(pathname);
  const solid = scrolled || !hasDarkHero;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 h-20 flex items-center justify-between section-padding border-b transition-colors duration-500 ${
        solid
          ? 'bg-brand-primary/90 backdrop-blur-md border-white/10'
          : 'bg-transparent border-transparent'
      }`}
    >
      <Link to="/" className="flex items-center gap-2 h-10">
        <div className="w-8 h-8 bg-gradient-to-br from-brand-blue to-brand-teal flex items-center justify-center text-white font-display font-bold text-sm">
          知
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-white font-display text-lg font-semibold tracking-wide">知其然</span>
          <span className="text-white/50 text-xs font-body tracking-wider">ZhiqiranAI</span>
        </div>
      </Link>

      <nav className="hidden lg:flex items-center gap-9">
        {navItems.map((item) => {
          const isActive = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`group relative text-[15px] font-body transition-colors duration-300 ${
                isActive ? 'text-white' : 'text-white/65 hover:text-white'
              }`}
            >
              {item.label}
              <span
                className={`absolute -bottom-1 left-0 h-0.5 bg-brand-blue transition-all duration-300 ${
                  isActive ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </Link>
          );
        })}
      </nav>

      <div className="hidden lg:block">
        <ButtonLink to="/contact" variant="primary" size="sm">
          立即体验
        </ButtonLink>
      </div>

      <button
        className="lg:hidden text-white p-2"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle menu"
      >
        {mobileOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="absolute top-20 left-0 right-0 bg-brand-primary border-b border-white/10 p-5 lg:hidden flex flex-col gap-4"
          >
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="text-white/80 hover:text-white text-lg"
              >
                {item.label}
              </Link>
            ))}
            <ButtonLink to="/contact" variant="primary" size="sm" className="w-full">
              立即体验
            </ButtonLink>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
