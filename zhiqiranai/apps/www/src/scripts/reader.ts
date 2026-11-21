/* 阅读器：阅读进度、目录高亮、完成标记 */

const article = document.querySelector<HTMLElement>("[data-article]");
const progressBar = document.querySelector<HTMLElement>("[data-progress]");
const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-toc-link]"));

const onScroll = () => {
  if (!article) return;

  const start = article.offsetTop - 120;
  const total = article.offsetHeight - window.innerHeight * 0.55;
  const ratio = Math.min(1, Math.max(0, (window.scrollY - start) / Math.max(total, 1)));
  if (progressBar) progressBar.style.width = `${ratio * 100}%`;

  if (!tocLinks.length) return;
  const threshold = window.scrollY + 160;
  let current = tocLinks[0];
  for (const link of tocLinks) {
    const id = decodeURIComponent(link.hash.slice(1));
    const target = document.getElementById(id);
    if (target && target.offsetTop <= threshold) current = link;
  }
  tocLinks.forEach((link) => link.classList.toggle("is-active", link === current));
};

onScroll();
window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);

/* 记录最近阅读的课程，供课程库展示「继续学习」 */
const meta = document.querySelector<HTMLElement>("[data-course-meta]");
if (meta?.dataset.slug && meta.dataset.title) {
  try {
    localStorage.setItem(
      "zqr:last-course",
      JSON.stringify({ slug: meta.dataset.slug, title: meta.dataset.title }),
    );
  } catch {
    /* 忽略 */
  }
}

/* 完成标记 */
const completeButton = document.querySelector<HTMLButtonElement>("[data-complete]");
const slug = completeButton?.dataset.slug;

const readCompleted = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem("zqr:completed") ?? "[]") as string[];
  } catch {
    return [];
  }
};

const syncComplete = () => {
  if (!completeButton || !slug) return;
  const done = readCompleted().includes(slug);
  completeButton.classList.toggle("is-done", done);
  completeButton.textContent = done ? "已完成 · 点击取消" : "标记本章完成";
};

completeButton?.addEventListener("click", () => {
  if (!slug) return;
  const list = readCompleted();
  const next = list.includes(slug) ? list.filter((item) => item !== slug) : [...list, slug];
  try {
    localStorage.setItem("zqr:completed", JSON.stringify(next));
  } catch {
    /* 忽略 */
  }
  syncComplete();
});

syncComplete();

export {};
