import { Link } from '@tanstack/react-router';

const footerNav = [
  { label: '产品', to: '/product' },
  { label: '学科', to: '/subjects' },
  { label: '定价', to: '/pricing' },
  { label: '关于我们', to: '/about' },
  { label: '合作', to: '/contact' },
] as const;

const marqueeItems = ['知其然', '见其所以然', '让理解过程被看见', 'Teaching, not telling'];

export default function Footer() {
  return (
    <footer className="relative w-full bg-brand-dark grain overflow-hidden">
      {/* Slogan 跑马灯 */}
      <div className="border-y border-white/10 py-5 overflow-hidden">
        <div className="animate-marquee flex whitespace-nowrap w-max">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center">
              {marqueeItems.map((item, i) => (
                <span key={`${dup}-${i}`} className="flex items-center">
                  <span
                    className={`mx-8 text-lg md:text-xl tracking-widest ${
                      i % 2 === 0
                        ? 'font-display text-white/70'
                        : 'font-accent italic text-white/40'
                    }`}
                  >
                    {item}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-blue/60" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto section-padding pt-16 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-8 mb-16">
          {/* Logo 区 */}
          <div className="md:col-span-5">
            <Link to="/" className="flex items-center gap-2.5 mb-5 w-fit">
              <div className="w-9 h-9 bg-gradient-to-br from-brand-blue to-brand-teal flex items-center justify-center text-white font-display font-bold text-base">
                知
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-white font-display text-xl font-semibold tracking-wide">知其然</span>
                <span className="text-white/40 text-xs font-body tracking-widest">ZhiqiranAI</span>
              </div>
            </Link>
            <p className="text-sm text-white/50 font-body leading-[1.9] max-w-xs">
              面向初高中的多模态 AI 教育助手。
              让理解的过程，被每一个人看见。
            </p>
          </div>

          {/* 导航 */}
          <div className="md:col-span-3">
            <p className="label-mono text-white/35 mb-6">导航</p>
            <nav className="flex flex-col gap-3.5">
              {footerNav.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="group w-fit text-[15px] text-white/65 hover:text-white transition-colors font-body"
                >
                  {item.label}
                  <span className="block h-px w-0 bg-brand-blue transition-all duration-300 group-hover:w-full" />
                </Link>
              ))}
            </nav>
          </div>

          {/* 联系 */}
          <div className="md:col-span-4">
            <p className="label-mono text-white/35 mb-6">联系</p>
            <div className="flex flex-col gap-3.5 text-[15px] font-body">
              <a href="mailto:contact@zhiqiran.ai" className="w-fit text-white/65 hover:text-white transition-colors">
                contact@zhiqiran.ai
              </a>
              <p className="text-white/40">商务合作 · 校园合作 · 媒体垂询</p>
            </div>
          </div>
        </div>

        {/* 底部行 */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 pt-8 border-t border-white/10">
          <p className="text-xs text-white/35 font-body tracking-wide">
            © 2026 ZhiqiranAI · 知其然
          </p>
          <p className="font-accent italic text-sm text-white/40">知其然 · 见其所以然</p>
        </div>
      </div>

      {/* 底部水印大字 */}
      <div className="overflow-hidden pointer-events-none select-none -mb-6 md:-mb-10">
        <p className="text-outline whitespace-nowrap text-center font-display font-bold text-[100px] md:text-[180px] leading-none">
          知其然
        </p>
      </div>
    </footer>
  );
}
