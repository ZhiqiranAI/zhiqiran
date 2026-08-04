import { useEffect } from 'react';
import { createRootRoute, Outlet } from '@tanstack/react-router';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Header from '../components/Header';
import Footer from '../sections/Footer';

gsap.registerPlugin(ScrollTrigger);

function RootComponent() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 2,
      anchors: true,
    });

    // 让 ScrollTrigger 跟随 Lenis 的平滑滚动更新
    lenis.on('scroll', ScrollTrigger.update);

    const raf = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);

    return () => {
      window.removeEventListener('load', onLoad);
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);

  return (
    <div className="relative">
      <Header />
      <Outlet />
      <Footer />
    </div>
  );
}

export const Route = createRootRoute({
  component: RootComponent,
});
