/**
 * 站内锚点平滑滚动。
 *
 * 浏览器原生的 `scroll-behavior: smooth` 时长跟距离成正比：从顶部跳到最后一章要 1.4s，
 * 期间 rail 高亮会扫过十几个分类。这里改成固定时长上限的缓动，长跳也能在 ~650ms 内完成。
 * 跳 `#main`（skip link）保持瞬时，避免键盘用户等动画。
 */

const MAX_DURATION = 650;
const MIN_DURATION = 280;

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** 初始化一次即可；重复调用会重复绑定，调用方注意。 */
export function initAnchorScroll(): void {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;

  const cancel = (): void => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  addEventListener("wheel", cancel, { passive: true });
  addEventListener("touchstart", cancel, { passive: true });
  addEventListener("keydown", cancel);

  /* 后退/前进时 hash 变了但浏览器不会滚动（pushState 不触发原生跳转） */
  addEventListener("popstate", () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    scrollTo(0, Math.max(0, target.getBoundingClientRect().top + scrollY - pad));
  });

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const anchor = (event.target as Element | null)?.closest?.("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (anchor.target && anchor.target !== "_self") return;

    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname !== location.pathname || !url.hash || url.hash === "#main") return;

    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;

    event.preventDefault();
    cancel();
    history.pushState(null, "", url.hash);

    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const top = Math.max(0, target.getBoundingClientRect().top + scrollY - pad);

    if (reduceMotion.matches) {
      scrollTo(0, top);
      return;
    }

    const from = scrollY;
    const distance = Math.abs(top - from);
    if (distance < 2) return;

    const duration = Math.min(MAX_DURATION, Math.max(MIN_DURATION, distance * 0.3));
    const started = performance.now();

    const step = (now: number): void => {
      const progress = Math.min(1, (now - started) / duration);
      scrollTo(0, from + (top - from) * easeOutCubic(progress));
      frame = progress < 1 ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  });
}
