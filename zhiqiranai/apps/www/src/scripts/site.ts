/* 全站基础交互：导航状态、移动端菜单、滚动入场、卡片光斑 */

const header = document.getElementById("site-header");
const toggle = document.getElementById("nav-toggle");

const onScroll = () => {
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 12);
};

onScroll();
window.addEventListener("scroll", onScroll, { passive: true });

if (header && toggle) {
  toggle.addEventListener("click", () => {
    const open = header.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "关闭菜单" : "打开菜单");
  });
}

/* 滚动入场 */
const revealTargets = document.querySelectorAll<HTMLElement>("[data-reveal]");
const reduceMotion =
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.dataset.motion === "off";

if (revealTargets.length) {
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealTargets.forEach((el) => el.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -8% 0px" },
    );
    revealTargets.forEach((el) => io.observe(el));
  }
}

/* 卡片光斑跟随 */
document.querySelectorAll<HTMLElement>("[data-spotlight]").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    card.style.setProperty("--my", `${event.clientY - rect.top}px`);
  });
});

/* 卡片轻微 3D 倾斜（仅指针精度高的设备） */
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reduceMotion) {
  document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((card) => {
    const strength = Number(card.dataset.tilt) || 5;

    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(1200px) rotateX(${-py * strength}deg) rotateY(${px * strength}deg) translateY(-4px)`;
    });

    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}

/* 课程卡 3D 翻面：点击查看课程详情与本机进度 */
const COMPLETED_KEY = "zqr:completed";
const flipCards = Array.from(document.querySelectorAll<HTMLElement>("[data-flip-card]"));

if (flipCards.length) {
  const readCompleted = (): string[] => {
    try {
      const raw = localStorage.getItem(COMPLETED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  };

  const paint = (card: HTMLElement) => {
    const completed = readCompleted();
    const slug = card.dataset.slug ?? "";
    const isDone = completed.includes(slug);
    const doneOnPage = flipCards.filter((item) =>
      completed.includes(item.dataset.slug ?? ""),
    ).length;

    card.classList.toggle("is-done", isDone);

    const badge = card.querySelector<HTMLElement>("[data-flip-badge]");
    const bar = card.querySelector<HTMLElement>("[data-flip-bar]");
    const percent = card.querySelector<HTMLElement>("[data-flip-percent]");
    const summary = card.querySelector<HTMLElement>("[data-flip-summary]");
    const trigger = card.querySelector<HTMLElement>("[data-flip-trigger]");

    if (badge) badge.textContent = isDone ? "已完成" : "未开始";
    if (bar) bar.style.width = isDone ? "100%" : "0%";
    if (percent) percent.textContent = isDone ? "100%" : "0%";
    if (summary) {
      summary.textContent = isDone
        ? "这门课已完成 · 记录只在本机"
        : `本机已完成 ${doneOnPage} / ${flipCards.length} 门课程`;
    }
    if (trigger) {
      trigger.setAttribute("aria-expanded", String(card.classList.contains("is-flipped")));
    }
  };

  flipCards.forEach((card) => {
    const trigger = card.querySelector<HTMLElement>("[data-flip-trigger]");
    const back = card.querySelector<HTMLElement>("[data-flip-back]");

    const setFlipped = (next: boolean, moveFocus = false) => {
      card.classList.toggle("is-flipped", next);
      paint(card);
      if (!moveFocus) return;
      if (next) {
        card.querySelector<HTMLElement>(".flip-back__open")?.focus({ preventScroll: true });
      } else {
        trigger?.focus({ preventScroll: true });
      }
    };

    trigger?.addEventListener("click", (event) => {
      setFlipped(!card.classList.contains("is-flipped"), (event as MouseEvent).detail === 0);
    });

    back?.addEventListener("click", (event) => {
      setFlipped(false, (event as MouseEvent).detail === 0);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && card.classList.contains("is-flipped")) {
        setFlipped(false, true);
      }
    });

    paint(card);
  });

  window.addEventListener("pageshow", () => flipCards.forEach(paint));
}

export {};
