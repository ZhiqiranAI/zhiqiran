"use client";

import type { ReactNode } from "react";
import { useRef } from "react";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type ScrollRevealProps = {
  children: ReactNode;
};

export function ScrollReveal({ children }: ScrollRevealProps) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!scope.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }

      const query = <T extends Element>(selector: string) =>
        Array.from(scope.current?.querySelectorAll<T>(selector) ?? []);

      const sectionItems = query<HTMLElement>("[data-animate='section']");
      const cardItems = query<HTMLElement>("[data-animate='card']");
      const staggerItems = query<HTMLElement>("[data-animate='stagger']");
      const orbitItems = query<HTMLElement>("[data-animate='orbit']");
      const revealThreshold = window.innerHeight * 0.88;
      const isInitiallyVisible = (element: HTMLElement) =>
        element.getBoundingClientRect().top <= revealThreshold;

      gsap.set([...sectionItems, ...cardItems], {
        transformOrigin: "center center",
        willChange: "transform, opacity",
      });

      sectionItems.forEach((item) => {
        if (isInitiallyVisible(item)) {
          gsap.set(item, { y: 0, opacity: 1 });
          return;
        }

        gsap.fromTo(
          item,
          {
            y: 42,
            opacity: 0,
          },
          {
            y: 0,
            opacity: 1,
            duration: 1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: item,
              start: "top 82%",
              once: true,
            },
          },
        );
      });

      cardItems.forEach((item, index) => {
        if (isInitiallyVisible(item)) {
          gsap.set(item, { y: 0, opacity: 1, scale: 1 });
          return;
        }

        gsap.fromTo(
          item,
          {
            y: 30,
            opacity: 0,
            scale: 0.96,
          },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.75,
            delay: index % 3 === 0 ? 0 : 0.05 * (index % 3),
            ease: "power3.out",
            scrollTrigger: {
              trigger: item,
              start: "top 88%",
              once: true,
            },
          },
        );
      });

      staggerItems.forEach((item) => {
        const staggerChildren =
          item.querySelectorAll<HTMLElement>("[data-stagger-item]");

        if (!staggerChildren.length) {
          return;
        }

        if (isInitiallyVisible(item)) {
          gsap.set(staggerChildren, { y: 0, opacity: 1 });
          return;
        }

        gsap.fromTo(
          staggerChildren,
          {
            y: 18,
            opacity: 0,
          },
          {
            y: 0,
            opacity: 1,
            stagger: 0.1,
            duration: 0.7,
            ease: "power2.out",
            scrollTrigger: {
              trigger: item,
              start: "top 84%",
              once: true,
            },
          },
        );
      });

      orbitItems.forEach((item, index) => {
        gsap.to(item, {
          y: index % 2 === 0 ? -10 : 10,
          duration: 2.6 + index * 0.15,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      });

      requestAnimationFrame(() => ScrollTrigger.refresh());
    },
    { scope },
  );

  return <div ref={scope}>{children}</div>;
}
